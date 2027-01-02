<?php
/**
 * Onbetaalde bestellingen van de nieuwe site vanzelf laten vervallen, en de klant ze laten terughalen. Besluiten van de eigenaar,
 * 2 januari 2027; afspraken met de site: docs/contracts/betaalbewijs.md.
 *
 *   dag 3    op de lijst "Nog niet betaald", de klant merkt niets
 *   dag 6    herinnering aan de klant, of het bericht dat iets is uitverkocht
 *   dag 7    laatste dag, die telt helemaal mee. Ligt er de volgende ochtend geen bewijs, dan vervalt hij
 *            Daarna kan de klant hem 7 dagen lang één keer terughalen
 *
 * Een bewijs dat niet is afgekeurd stopt de klok. Na afkeuren heeft de klant nog minstens 3 dagen en krijgt hij opnieuw een herinnering.
 * Staat de klant aan de kassa, dan wacht alles een dag (docs/contracts/kassa-bestellingen.md).
 * Wie we niet kunnen bereiken, annuleren we niet: die staat op de lijst om te bellen. Dagen tellen in Surinaamse tijd.
 *
 * Aanzetten gaat in twee stappen: met de module aan kijkt hij alleen mee. Pas met de knop op de tab Betaalbewijzen gaat er echt iets uit.
 * Gaat de module uit, dan begint dat opnieuw, en tellen bestellingen van voor het aanzetten niet mee.
 *
 * Hoort samen met de module onbetaald: staat die uit, dan boekt WooCommerce bij het weer actief maken voorraad af.
 */

if (!defined('ABSPATH')) exit;
require_once __DIR__ . '/../hulp.php';

final class SSC_Expire {
    const LIST = 3;
    const REMIND = 6;
    const CANCEL = 7;
    const RETRY = 3;     // dagen erbij na een afgekeurd bewijs
    const RESTORE = 7;   // dagen na het vervallen
    const SEND = 3;      // dagen om na het terughalen een bewijs te sturen
    const REASON = 'expired';
    const TILL = '_ssc_till_at'; // de kassa is met deze bestelling bezig

    private static bool $quiet = false; // geen mail van WooCommerce bij het weer actief maken

    private static function on(): bool {
        return SSC_Store::enabled('annuleren') && SSC_Store::enabled('betaalbewijs');
    }

    private static function live(): bool {
        return self::on() && SSC_Store::setting('expire_live');
    }

    /** Dagnummer in Suriname (het hele jaar UTC min 3). */
    private static function day(int $ts): int {
        return intdiv($ts - 3 * HOUR_IN_SECONDS, DAY_IN_SECONDS);
    }

    /** Midden op die dag, om te tonen. */
    private static function noon(int $day): int {
        return $day * DAY_IN_SECONDS + 15 * HOUR_IN_SECONDS;
    }

    // De klok

    private static function created(WC_Order $o): int {
        return $o->get_date_created() ? $o->get_date_created()->getTimestamp() : time();
    }

    /** Telt deze bestelling mee? Nooit de kassa, een andere betaalwijze, een pre order of iets van voor de startdatum. */
    private static function counts(WC_Order $o): bool {
        $from = (int) get_option('ssc_expire_from');
        if (!self::on() || !$from || !SSC_Proof::ours($o) || SleepStore_Core::is_kassa($o) || !$o->has_status(['pending', 'on-hold']) || self::created($o) < $from) return false;
        // Op een kopie van de winkel alleen bestellingen van proefnummers, zodat we daar kunnen testen zonder echte klanten te raken.
        if (!SleepStore_Core::is_live() && !SSC_WhatsApp::may_send(SSC_Phone::normalize((string) $o->get_billing_phone())['digits'] ?? '')) return false;
        foreach ($o->get_items() as $i) if (($p = $i->get_product()) && $p->is_on_backorder($i->get_quantity())) return false;
        return true;
    }

    public static function at_till(WC_Order $o): bool {
        return (int) $o->get_meta(self::TILL) > time() - DAY_IN_SECONDS;
    }

    private static function held(WC_Order $o): bool {
        return self::at_till($o) || (bool) $o->get_meta('_ssc_keep') || (bool) $o->get_meta('_ssc_unreachable') || SSC_Proof::live($o->get_id()) || apply_filters('ssc_order_held', false, $o);
    }

    /** Eerste dag waarop hij mag vervallen, los van de herinnering. */
    private static function due(WC_Order $o): int {
        $day = self::day(self::created($o)) + self::CANCEL;
        foreach (SSC_Proof::of($o->get_id()) as $p) if ($p->status === 'rejected') $day = max($day, self::day((int) $p->checked) + self::RETRY);
        return $day;
    }

    /** De klok loopt en er is echt een datum te noemen. */
    public static function will_expire(WC_Order $o): bool {
        return self::live() && self::counts($o) && !self::held($o);
    }

    /** Laatste dag om te betalen, als dagnummer. Nooit de dag van de herinnering zelf. Hij telt helemaal mee: vervallen kan pas de dag erna. */
    private static function last(WC_Order $o): int {
        return max(self::due($o), self::day((int) $o->get_meta('_ssc_reminded_at') ?: time()) + 1);
    }

    /** "9 jan 2027", voor in de herinnering. */
    public static function last_day(WC_Order $o): string {
        return SSC_Module::day(self::noon(self::last($o)));
    }

    // Elk uur overdag

    public static function run(?int $now = null): array {
        $now ??= time();
        $did = ['reminded' => [], 'cancelled' => [], 'would' => []];
        if (!self::on() || SSC_Alerts::daytime($now) !== $now) return $did;
        foreach (self::open($now - (self::REMIND - 1) * DAY_IN_SECONDS) as $id) {
            try {
                $what = self::step($id, $now);
                if ($what) $did[$what][] = $id;
            } catch (Throwable $e) { // één kapotte bestelling houdt de rest niet tegen
                error_log('[sleepstore-core] annuleren: ' . get_class($e));
                SSC_Admin::failed('annuleren:' . $e->getLine());
            }
        }
        if ($did['reminded']) self::tell_shop($did['reminded']);
        return $did;
    }

    /** Onbetaalde bestellingen van de site tot dit moment, oudste eerst. */
    private static function open(int $before): array {
        return array_map('intval', wc_get_orders(['type' => 'shop_order', 'status' => ['pending', 'on-hold'], 'payment_method' => 'bacs', 'date_created' => (int) get_option('ssc_expire_from') . '...' . $before, 'meta_key' => '_ssh_source', 'meta_value' => SSC_Proof::SOURCE, 'limit' => -1, 'orderby' => 'ID', 'order' => 'ASC', 'return' => 'ids']));
    }

    private static function step(int $id, int $now): string {
        $o = wc_get_order($id);
        if (!$o instanceof WC_Order || !self::counts($o) || self::held($o)) return '';
        $today = self::day($now);
        if ($today < self::due($o) - 1) return '';
        if (!self::live()) return 'would';
        if (!$o->get_meta('_ssc_reminded_at')) return self::remind($o, $now);
        return $today > self::last($o) && self::cancel($id) ? 'cancelled' : '';
    }

    private static function remind(WC_Order $o, int $now): string {
        $kind = SSC_Stock::short($o) ? 'order_soldout' : 'payment_reminder';
        $try = (int) $o->get_meta('_ssc_remind_try') ?: $now;
        $ok = SSC_Messages::notify($o, $kind, (string) self::day($now), $now - $try > 3 * HOUR_IN_SECONDS); // geeft WhatsApp te lang geen antwoord, dan per mail
        if ($ok === false) SSC_Messages::unreachable($o, $kind);
        if (!$ok) { // straks nog eens, en tot die tijd vervalt er niets
            $o->update_meta_data('_ssc_remind_try', (string) $try);
            $o->save_meta_data();
            return '';
        }
        $o->delete_meta_data('_ssc_remind_try');
        $o->update_meta_data('_ssc_reminded_at', (string) $now);
        $o->save_meta_data();
        $o->add_order_note($kind === 'order_soldout' ? 'De klant kreeg bericht dat niet alles meer op voorraad is.' : 'De klant kreeg een herinnering. Zonder betaalbewijs vervalt deze bestelling op ' . self::last_day($o) . '.');
        return 'reminded';
    }

    private static function cancel(int $id): bool {
        $done = SSC_Store::lock("proof:$id", function () use ($id) { // zelfde slot als uploaden: een bewijs van dit moment gaat voor
            $o = SSC_Store::fresh_order($id);
            if (!$o || !self::live() || !self::counts($o) || self::held($o) || !$o->get_meta('_ssc_reminded_at')) return false;
            // Een medewerker die hem net op betaald zette, gaat niet door dit slot. Dus kijken we als allerlaatste nog een keer.
            $o = SSC_Store::fresh_order($id);
            if (!$o || !$o->has_status(['pending', 'on-hold'])) return false;
            $o->update_meta_data('_ssh_cancel_reason', self::REASON);
            $o->delete_meta_data('_ssc_reminded_at');
            return (bool) $o->update_status('cancelled', 'Vanzelf vervallen: geen betaalbewijs.');
        });
        if ($done) SSC_Messages::queue($id, 'order_cancelled', (string) self::day(time()));
        return $done;
    }

    private static function tell_shop(array $ids): void {
        $lines = array_map(function ($id) {
            $o = wc_get_order($id);
            return $o->get_order_number() . ', ' . trim($o->get_formatted_billing_full_name()) . ', $' . number_format((float) $o->get_total(), 2, ',', '.') . ', vervalt op ' . self::last_day($o);
        }, $ids);
        SSC_Messages::mail_shop(count($ids) === 1 ? '1 onbetaalde bestelling vervalt binnenkort' : count($ids) . ' onbetaalde bestellingen vervallen binnenkort',
            "Deze klanten kregen vandaag een herinnering. Kijk nog even op de bank of er iets binnen is.\n\n" . implode("\n", $lines) . "\n\nWil je er een laten staan? Kies dan bij de bestelling: Niet laten vervallen.\n\n" . SSC_Admin::url('betaalbewijs'));
    }

    // Terughalen

    public static function expired(WC_Order $o): bool {
        return self::on() && $o->has_status('cancelled') && $o->get_meta('_ssh_cancel_reason') === self::REASON;
    }

    private static function until(WC_Order $o): int {
        return self::day((int) $o->get_meta('_ssc_closed_at')) + self::RESTORE;
    }

    private static function points_ok(WC_Order $o): bool {
        return !SSC_Store::enabled('punten') || SSC_Points::can_restore($o);
    }

    /** De klant drukte op terughalen, maar stuurde nog geen bewijs. Daarvoor heeft hij 3 dagen. */
    public static function restoring(WC_Order $o): bool {
        return self::expired($o) && (int) $o->get_meta('_ssh_restored') > time() - self::SEND * DAY_IN_SECONDS;
    }

    /** Voor het betaalscherm: null als er niets terug te halen valt. */
    private static function offer(WC_Order $o, array $short): ?array {
        if (!self::expired($o) || $o->get_meta('_ssh_restored') || SSC_Proof::live($o->get_id()) || self::day(time()) > self::until($o)) return null;
        return ['can' => !$short && self::points_ok($o), 'until' => gmdate('Y-m-d', self::noon(self::until($o)))];
    }

    public static function restore(WP_REST_Request $req): array {
        [$o, $who] = SSC_Proof::open_link(SSC_Module::body($req));
        if ($who !== 'klant') throw new SSC_Error('ssc_not_found', 'We kunnen deze bestelling niet tonen.', 404);
        return SSC_Store::lock('proof:' . $o->get_id(), function () use ($o) {
            $o = SSC_Store::fresh_order($o->get_id());
            if (!self::restoring($o) && !$o->has_status(['pending', 'on-hold'])) { // nog een keer tikken mag
                $short = self::expired($o) ? SSC_Stock::short($o) : [];
                if (!self::offer($o, $short)) throw new SSC_Error('ssc_restore_late', 'Terughalen kan niet meer. Je kunt wel opnieuw bestellen.', 409);
                if ($short) throw new SSC_Error('ssc_restore_soldout', 'Niet alles is nog op voorraad.', 409, ['soldOut' => $short]);
                if (!self::points_ok($o)) throw new SSC_Error('ssc_restore_points', 'Je hebt de punten van deze bestelling intussen gebruikt. Plaats een nieuwe bestelling.', 409);
                $o->update_meta_data('_ssh_restored', (string) time());
                $o->save_meta_data();
                $o->add_order_note('De klant haalt deze bestelling terug. Hij wordt weer actief zodra er een betaalbewijs is.');
            }
            return SSC_Proof::view($o, 'klant');
        });
    }

    /** Er kwam een bewijs bij. Geeft waar als dat een teruggehaalde bestelling weer actief maakte. Draait binnen het slot. */
    public static function proof_added(bool $done, WC_Order $o): bool {
        $o->delete_meta_data('_ssc_reminded_at'); // valt dit bewijs weg, dan eerst weer een herinnering
        $o->delete_meta_data('_ssc_unreachable');
        $o->save_meta_data();
        if (self::restoring($o) && self::points_ok($o)) {
            return self::activate($o, 'Teruggehaald door de klant, met betaalbewijs.');
        }
        if ($o->has_status(['cancelled', 'failed'])) SSC_Messages::mail_shop('Betaalbewijs bij een geannuleerde bestelling: ' . $o->get_order_number(), "Er kwam een betaalbewijs binnen bij bestelling {$o->get_order_number()}, maar die is al geannuleerd. Kijk op de bank of het geld er staat en of alles er nog is.\n\n" . SSC_Admin::url('betaalbewijs'));
        return $done;
    }

    // Kassa

    /**
     * De kassa zet deze bestelling op de bon of rekent hem af. Zelfde slot als annuleren, dus daarna vervalt hij een dag lang niet.
     * Een vanzelf vervallen bestelling gaat alleen weer open als de medewerker dat kiest. Geeft [bestelling, weer geopend].
     */
    public static function till(int $id, string $staff, bool $reopen): array {
        return SSC_Store::lock("proof:$id", function () use ($id, $staff, $reopen) {
            $o = SSC_Store::fresh_order($id);
            if (!SSC_Proof::ours($o)) throw new SSC_Error('ssc_not_found', 'Deze bestelling bestaat niet.', 404);
            if ($o->is_paid()) throw new SSC_Error('ssc_paid', 'Deze bestelling is al betaald.', 409);
            $open = $o->has_status(['pending', 'on-hold']);
            if (!$open && !self::expired($o)) throw new SSC_Error('ssc_cancelled', 'Deze bestelling is geannuleerd. Maak een nieuwe bon.', 409);
            if (!$open && !$reopen) throw new SSC_Error('ssc_expired', 'Deze bestelling is vervallen. Weer openen?', 409, ['proof' => SSC_Proof::summary($o), 'soldOut' => SSC_Stock::short($o)]);
            if (!$open && !self::points_ok($o)) throw new SSC_Error('ssc_restore_points', 'De klant heeft de punten van deze bestelling intussen gebruikt. Maak een nieuwe bon.', 409);
            $o->update_meta_data(self::TILL, (string) time());
            $o->delete_meta_data('_ssc_reminded_at'); // betaalt hij toch niet, dan begint het met een nieuwe herinnering
            $o->save_meta_data();
            if (!$open && !self::activate($o, "Weer geopend aan de kassa door $staff.")) throw new SSC_Error('ssc_error', 'De bestelling kon niet weer open. Probeer het opnieuw.', 500);
            return [$o, !$open];
        });
    }

    /** Vervallen bestelling weer actief, zonder mail van WooCommerce. De klok begint opnieuw, met eerst een herinnering. */
    private static function activate(WC_Order $o, string $note): bool {
        self::$quiet = true;
        try {
            return (bool) $o->update_status('on-hold', $note);
        } finally {
            self::$quiet = false;
        }
    }

    /** Niet meer geannuleerd, hoe dan ook: dan is hij ook niet meer vervallen. Anders kon de klant een latere annulering terugdraaien. */
    public static function revived($id, string $from, string $to, $o): void {
        if ($from !== 'cancelled' || !$o instanceof WC_Order || $o->get_meta('_ssh_cancel_reason') !== self::REASON) return;
        $o->delete_meta_data('_ssh_cancel_reason');
        if ($o->get_meta('_ssh_restored')) $o->update_meta_data('_ssh_restored', '1'); // gebruikt; een tweede keer kan niet
        $o->save_meta_data();
    }

    // Beheer

    /** Bestelling laten staan, of weer laten meelopen. */
    public static function keep(int $id, bool $keep, int $staff): string {
        $o = wc_get_order($id);
        if (!SSC_Proof::ours($o)) throw new SSC_Error('ssc_order', 'Deze bestelling van de nieuwe site bestaat niet.');
        $keep ? $o->update_meta_data('_ssc_keep', '1') : $o->delete_meta_data('_ssc_keep');
        // Loopt hij weer mee, dan begint het met een nieuwe herinnering.
        $o->delete_meta_data('_ssc_reminded_at');
        if (!$keep) $o->delete_meta_data('_ssc_unreachable');
        $o->save_meta_data();
        $o->add_order_note($keep ? 'Vervalt niet vanzelf.' : 'Vervalt weer vanzelf zonder betaalbewijs.', 0, true);
        SSC_Store::log('expire_keep', '#' . $o->get_order_number(), (int) $o->get_customer_id(), $keep ? 'laten staan' : 'loopt weer mee', $staff);
        return $keep ? 'Deze bestelling blijft staan tot je hem zelf annuleert.' : 'Deze bestelling loopt weer mee.';
    }

    /** Wat er met deze bestelling gebeurt, in één regel. */
    private static function plan(WC_Order $o): string {
        if (!self::counts($o)) return 'Vervalt niet vanzelf';
        if (self::at_till($o)) return 'De klant was vandaag aan de kassa. Vervalt nu niet';
        if ($o->get_meta('_ssc_keep')) return 'Blijft staan, door jullie gekozen';
        if ($o->get_meta('_ssc_unreachable')) return 'Niet te bereiken, bel de klant. Vervalt niet vanzelf';
        if (SSC_Proof::live($o->get_id())) return 'Er is een betaalbewijs, dus hij vervalt niet';
        if (self::held($o)) return 'Er ligt nog een bewijs via WhatsApp dat hierbij kan horen';
        if ($o->get_meta('_ssc_reminded_at')) return 'Herinnerd, vervalt op ' . self::last_day($o);
        return (self::live() ? 'Herinnering op ' : 'Zou een herinnering krijgen op ') . SSC_Module::day(self::noon(max(self::due($o) - 1, self::day(time()))));
    }

    private static function keep_form(WC_Order $o): string {
        $kept = (bool) $o->get_meta('_ssc_keep') || (bool) $o->get_meta('_ssc_unreachable');
        return SSC_Module::form('expire_keep', '<input type="hidden" name="order" value="' . $o->get_id() . '"><input type="hidden" name="keep" value="' . ($kept ? 0 : 1) . '">', $kept ? 'Weer laten vervallen' : 'Niet laten vervallen');
    }

    public static function page(): void {
        $live = self::live();
        $from = (int) get_option('ssc_expire_from');
        echo '<p class="ssc-melding">' . ($live ? 'Staat aan. Zonder betaalbewijs krijgt de klant op dag 6 een herinnering. Is er na dag 7 nog niets, dan vervalt de bestelling.' : 'Kijkt alleen mee sinds ' . esc_html(SSC_Module::day($from ?: time())) . '. Klanten krijgen niets en er vervalt niets. Hieronder zie je wat er zou gebeuren.') . (SleepStore_Core::is_live() ? '' : ' Dit is niet de echte winkel: alleen bestellingen van proefnummers doen mee.') . '</p>';
        $rows = [];
        foreach (self::open(time() - (self::LIST - 1) * DAY_IN_SECONDS) as $id) {
            $o = wc_get_order($id);
            $age = self::day(time()) - self::day(self::created($o));
            if ($age < self::LIST || SSC_Proof::live($id) || !self::counts($o)) continue;
            $short = SSC_Stock::short($o);
            $rows[] = [
                ['html' => '<a href="' . esc_url($o->get_edit_order_url()) . '">' . esc_html((string) $o->get_order_number()) . '</a><p>' . esc_html(trim($o->get_formatted_billing_full_name())) . '</p>'],
                SSC_Proof::amount($o), "$age dagen",
                ['html' => esc_html(self::plan($o)) . ($short ? '<p><strong>' . esc_html('Uitverkocht: ' . implode(', ', $short)) . '</strong></p>' : '')],
                ['html' => self::keep_form($o)],
            ];
        }
        SSC_Module::table(['Bestelling', 'Te betalen', 'Besteld', 'Wat er gebeurt', ''], $rows, 'Geen bestellingen die langer dan 3 dagen wachten.');
        echo '<div style="margin-top:20px">' . ($live ? SSC_Module::form('expire_live', '<input type="hidden" name="live" value="0">', 'Alleen nog meekijken')
            : SSC_Module::popup('Echt aanzetten', 'Onbetaalde bestellingen laten vervallen?', SSC_Module::form('expire_live', '<input type="hidden" name="live" value="1">', 'Ja, aanzetten', true), 'button', 'Klanten krijgen vanaf nu een herinnering op dag 6. Is er na dag 7 nog geen bewijs, dan vervalt de bestelling. Kijk eerst een week of twee mee.')) . '</div>';
    }

    public static function box_line($post): void {
        $o = $post instanceof WC_Order ? $post : wc_get_order($post->ID ?? 0);
        if (!$o instanceof WC_Order || !self::counts($o)) return;
        [$button, $pop] = SSC_Module::popup_parts('Wijzigen', 'Vanzelf vervallen', self::keep_form($o), 'link', self::plan($o) . '.');
        echo '<p>' . esc_html(self::plan($o)) . '. ' . $button . '</p>';
        add_action('admin_footer', fn() => print('<div class="ssc">' . $pop . '</div>'));
    }

    /** Terug naar alleen meekijken. De startdatum komt er weer bij aanzetten, zodat wat er intussen bij kwam niet in één keer vervalt. */
    public static function reset(): void {
        delete_option('ssc_expire_from');
        if (SSC_Store::setting('expire_live')) SSC_Store::save(['expire_live' => false]);
    }

    public static function boot(): void {
        add_filter('ssc_defaults', fn($d) => $d + ['expire_live' => false]);
        if (!SSC_Store::enabled('betaalbewijs')) return; // zonder bewijzen weten we niet wie al betaalde
        add_action('init', function () {
            add_option('ssc_expire_from', time(), '', true); // wat er al stond, raken we nooit aan
            if (!wp_next_scheduled('ssc_expire')) wp_schedule_event(time() + 5 * MINUTE_IN_SECONDS, 'hourly', 'ssc_expire');
        });
        add_action('ssc_expire', function () {
            try {
                SSC_Store::lock('expire', fn() => self::run());
            } catch (SSC_Error $e) {
                if ($e->slug !== 'ssc_busy') throw $e; // de vorige ronde loopt nog
            }
        });
        add_filter('ssc_order_restoring', fn($v, $o) => self::restoring($o), 10, 2);
        add_filter('ssc_order_restore', fn($v, $o, $short) => self::offer($o, $short), 10, 3);
        add_filter('ssc_proof_added', [self::class, 'proof_added'], 10, 2);
        add_action('woocommerce_order_status_changed', [self::class, 'revived'], 10, 4);
        // De klant krijgt ons eigen bericht; dat van WooCommerce zegt niet waarom en heeft geen link.
        add_filter('woocommerce_email_enabled_customer_cancelled_order', fn($on, $o) => $on && !($o instanceof WC_Order && $o->get_meta('_ssh_cancel_reason') === self::REASON), 10, 2);
        add_filter('woocommerce_email_enabled_customer_on_hold_order', fn($on) => $on && !self::$quiet);
        SSC_Module::route('POST', '/payment/restore', [self::class, 'restore']);
        add_action('init', fn() => SSC_Module::section('betaalbewijs', 'Nog niet betaald', [self::class, 'page'])); // onder wat er te controleren valt
        add_action('ssc_proof_box', [self::class, 'box_line']);
        SSC_Module::action('expire_keep', fn($in) => self::keep(absint($in['order'] ?? 0), ($in['keep'] ?? '') === '1', get_current_user_id()));
        SSC_Module::action('expire_live', function ($in) {
            $live = ($in['live'] ?? '') === '1';
            SSC_Store::save(['expire_live' => $live]);
            SSC_Store::log('settings', '', 0, 'Vanzelf vervallen: ' . ($live ? 'aan' : 'alleen meekijken'), get_current_user_id());
            return $live ? 'Staat aan.' : 'Er vervalt niets meer vanzelf.';
        });
        SSC_Module::todo(function () {
            $soon = $call = 0;
            foreach (self::open(time() - (self::REMIND - 1) * DAY_IN_SECONDS) as $id) {
                $o = wc_get_order($id);
                if (!self::counts($o) || SSC_Proof::live($id) || $o->get_meta('_ssc_keep')) continue;
                if ($o->get_meta('_ssc_unreachable')) $call++;
                elseif ($o->get_meta('_ssc_reminded_at')) $soon++;
            }
            $list = [];
            if ($call) $list[] = [$call === 1 ? '1 klant met een onbetaalde bestelling is niet te bereiken' : "$call klanten met een onbetaalde bestelling zijn niet te bereiken", 'WhatsApp en mail lukken niet. Bel ze even.', 'Bekijken', SSC_Admin::url('betaalbewijs')];
            if ($soon) $list[] = [$soon === 1 ? '1 onbetaalde bestelling vervalt binnenkort' : "$soon onbetaalde bestellingen vervallen binnenkort", 'De klant kreeg een herinnering. Kijk nog even op de bank.', 'Bekijken', SSC_Admin::url('betaalbewijs')];
            return $list;
        });
    }
}

SSC_Module::register('annuleren', 'Onbetaalde bestellingen vanzelf laten vervallen', [SSC_Expire::class, 'boot']);
// Ook als de module uit staat: op dat moment moet het terug. Bijwerken van de plugin zet hem niet uit.
add_action('update_option_ssc_settings', function ($old, $new) {
    $on = fn($s) => !empty($s['modules']['annuleren']) && !empty($s['modules']['betaalbewijs']);
    if ($on($old) && !$on($new)) SSC_Expire::reset();
}, 10, 2);
register_deactivation_hook(dirname(__DIR__, 2) . '/sleepstore-core.php', function () {
    wp_clear_scheduled_hook('ssc_expire');
    SSC_Expire::reset();
});
