<?php
/**
 * Klanten helpen: één scherm voor de klantenservice (SleepStore, Klanten). Zoeken op nummer, mail, naam, klantnummer of
 * bestelnummer, en dan rechtzetten wat niet klopt.
 *
 * Regels:
 *   Elke wijziging vraagt een reden en komt in het logboek met de medewerker erbij.
 *   Een nummer of mailadres dat de winkel invult telt pas als iemand er een code op ontvangt. Dat vangt een typefout op, maar
 *   geen beller die zich voordoet als een ander: die krijgt de code op zijn eigen nummer. Alleen de controle door de
 *   medewerker houdt dat tegen.
 *   Naar een account dat nog niets heeft bevestigd gaan geen bestellingen of punten: een vreemde kan het hebben gemaakt.
 *   Accounts van medewerkers zijn hier niet te wijzigen.
 */

if (!defined('ABSPATH')) exit;
require_once __DIR__ . '/../hulp.php';

final class SSC_Help {
    // Zoeken

    /** ['users' => klantnummers, 'orders' => bestellingen zonder account]. */
    public static function search(string $q): array {
        global $wpdb;
        $q = trim($q);
        if (mb_strlen($q) < 2 && !ctype_digit($q)) return ['users' => [], 'orders' => []];
        $users = $orders = [];
        $p = SSC_Phone::normalize($q);
        if ($p) {
            $users[] = SSC_Store::owner($p['digits']);
            $users = array_merge($users, $wpdb->get_col($wpdb->prepare('SELECT user_id FROM ' . SSC_Store::t('customer') . ' WHERE staff_phone=%s', $p['digits'])));
            foreach ($wpdb->get_results($wpdb->prepare('SELECT source, ref_id FROM ' . SSC_Store::t('phone') . ' WHERE phone=%s ORDER BY ref_id DESC LIMIT 60', $p['digits'])) as $r) {
                if ($r->source === 'user') $users[] = $r->ref_id;
                else $orders[] = $r->ref_id;
            }
        }
        $n = ltrim($q, '#');
        if (ctype_digit($n) && strlen($n) < 10) {
            if ($q[0] !== '#') $users[] = $n;
            $orders[] = $n;
        }
        if (is_email($q)) {
            $users[] = email_exists($q);
            $orders = array_merge($orders, wc_get_orders(['billing_email' => $q, 'type' => 'shop_order', 'limit' => 60, 'return' => 'ids']));
        } elseif (!$p && !ctype_digit($n)) {
            foreach (explode(' ', $q) as $word) {
                // Elk woord moet in de voor of achternaam staan, zodat "Ana Berg" niet iedereen met Ana geeft.
                $like = '%' . $wpdb->esc_like($word) . '%';
                $hit = $wpdb->get_col($wpdb->prepare("SELECT DISTINCT user_id FROM {$wpdb->usermeta} WHERE meta_key IN ('first_name','last_name','billing_first_name','billing_last_name') AND meta_value LIKE %s LIMIT 500", $like));
                $found = isset($found) ? array_intersect($found, $hit) : $hit;
            }
            $users = array_merge($users, $found ?? []);
            $orders = array_merge($orders, array_slice(wc_order_search($q), 0, 60));
        }
        $guest = [];
        foreach (array_unique(array_map('intval', $orders)) as $id) {
            $o = $id ? wc_get_order($id) : null;
            if (!$o instanceof WC_Order) continue;
            if ($o->get_customer_id()) $users[] = $o->get_customer_id();
            else $guest[] = $o;
        }
        $users = array_values(array_filter(array_unique(array_map('intval', $users)), fn($id) => $id && get_userdata($id)));
        return ['users' => array_slice($users, 0, 20), 'orders' => array_slice($guest, 0, 20)];
    }

    /** Losse bestellingen op wat deze klant heeft bevestigd. Niet op wat is ingetypt: dat kan het nummer of adres van een ander zijn. */
    public static function maybe(int $id): array {
        $c = SSC_Store::customer($id);
        $out = [];
        foreach (array_filter([(string) $c->phone, $c->email_at > 0 ? get_userdata($id)->user_email : '']) as $q) foreach (self::search($q)['orders'] as $o) $out[$o->get_id()] = $o;
        return $out;
    }

    // Wijzigen. Elke functie geeft de melding voor de medewerker terug.

    private static function reason(string $note): string {
        if (mb_strlen(trim($note)) < 3) throw new SSC_Error('ssc_note', 'Schrijf kort op waarom je dit wijzigt.');
        return trim($note);
    }

    private static function customer(int $id): WP_User {
        $u = $id > 0 ? get_userdata($id) : false;
        if (!$u) throw new SSC_Error('ssc_customer', 'Deze klant bestaat niet.');
        SSC_Login::no_staff($id);
        return $u;
    }

    /** Iemand kan zich registreren met andermans mailadres. Zo'n account krijgt niets tot er een code op is ingevuld. */
    private static function proven(int $id): void {
        if (get_user_meta($id, '_ssc_email_unproven', true) && !SSC_Store::customer($id)->phone) throw new SSC_Error('ssc_unproven', "Klant $id heeft nog geen nummer of mailadres bevestigd. Laat de klant eerst inloggen met een code.", 409);
    }

    /** Van wie dit nummer nog meer lijkt te zijn, of ''. */
    private static function number_of_other(int $id, string $phone): string {
        $c = new WC_Customer($id);
        $last = SSC_Login::last_key($c->get_last_name() ?: $c->get_billing_last_name());
        $hit = self::search($phone);
        $who = array_map(fn($u) => "klant $u", array_diff($hit['users'], [$id]));
        foreach ($hit['orders'] as $o) if (SSC_Login::last_key((string) $o->get_billing_last_name()) !== $last) $who[] = 'bestelling ' . $o->get_id() . ' op een andere achternaam';
        return implode(', ', array_slice($who, 0, 3));
    }

    /** Nummers van een account halen. Elk nummer in het slot van het inloggen, zodat niemand het op dat moment terugkrijgt. */
    private static function drop_phones(int $id, string $note, int $staff): array {
        $c = SSC_Store::customer($id);
        $phones = array_values(array_unique(array_filter([$c->phone, $c->staff_phone])));
        foreach ($phones as $p) SSC_Store::lock("phone:$p", function () use ($id, $p, $note, $staff) {
            $c = SSC_Store::customer($id);
            if ($c->phone === $p) SSC_Store::set_customer($id, ['phone' => null, 'phone_at' => 0, 'phone_since' => 0]);
            if ($c->staff_phone === $p) SSC_Store::set_customer($id, ['staff_phone' => null, 'staff_at' => 0]);
            // Het inloggen leest deze regel: een losgemaakt nummer mag dit account niet opnieuw openen (SSC_Login).
            SSC_Store::log('staff_unlink', $p, $id, $note, $staff);
            SleepStore_Core::bump($id);
        });
        return $phones;
    }

    private static function order(int $id): WC_Order {
        $o = $id > 0 ? wc_get_order($id) : null;
        if (!$o instanceof WC_Order || $o->has_status(['checkout-draft', 'auto-draft', 'trash'])) throw new SSC_Error('ssc_order', "Bestelling $id bestaat niet.");
        return $o;
    }

    public static function link_phone(int $id, string $raw, string $note, int $staff, bool $sure = false): string {
        $note = self::reason($note);
        self::customer($id);
        $phone = SSC_Login::whatsapp_number($raw);
        $other = self::number_of_other($id, $phone);
        // Een typefout zet een vreemde in dit account zodra die inlogt, dus eerst vragen.
        if ($other && !$sure) throw new SSC_Error('ssc_other', 'Er is nog niets gewijzigd. ' . SSC_Phone::display($phone) . " staat ook bij $other. Klopt het nummer toch? Zet dan ook het tweede vinkje.", 409);
        SSC_Login::staff_link($id, $raw, $staff);
        // staff_link schrijft de regel zelf; hier komt alleen de reden erbij.
        SSC_Store::run('UPDATE ' . SSC_Store::t('log') . " SET note=%s WHERE user_id=%d AND type='staff_link' ORDER BY id DESC LIMIT 1", SSC_Store::$via . $note, $id);
        $other = SSC_Store::owner($phone);
        return 'Klaar. Laat de klant binnen 7 dagen inloggen met een code op ' . SSC_Phone::display($phone) . '.' . ($other && $other !== $id ? " Let op: dit nummer hoort nu nog bij klant $other. Na het inloggen gaat het over." : '');
    }

    public static function unlink_phone(int $id, string $note, int $staff): string {
        $note = self::reason($note);
        self::customer($id);
        if (!self::drop_phones($id, $note, $staff)) throw new SSC_Error('ssc_phone', 'Deze klant heeft geen gekoppeld nummer.');
        return 'Het nummer is losgemaakt en de klant is overal uitgelogd.';
    }

    public static function set_mail(int $id, string $raw, string $note, int $staff): string {
        $note = self::reason($note);
        $u = self::customer($id);
        $mail = strtolower(sanitize_email(trim($raw)));
        if (!is_email($mail) || strlen($mail) > 100) throw new SSC_Error('ssc_email', 'Vul een geldig e-mailadres in.');
        $other = (int) email_exists($mail);
        if ($other && $other !== $id) throw new SSC_Error('ssc_exists', "Dit adres hoort al bij klant $other. Is het dezelfde persoon, voeg de accounts dan samen.", 409);
        $old = strtolower($u->user_email);
        if ($old === $mail) throw new SSC_Error('ssc_same', 'Dit adres staat er al.');
        add_filter('send_email_change_email', '__return_false');
        $r = wp_update_user(['ID' => $id, 'user_email' => $mail]);
        remove_filter('send_email_change_email', '__return_false');
        if (is_wp_error($r)) throw new SSC_Error('ssc_email', 'Het adres kon niet worden opgeslagen.', 500);
        wp_set_password(wp_generate_password(32), $id); // het oude wachtwoord kan van iemand anders zijn
        update_user_meta($id, 'billing_email', $mail);
        // Nog niet bewezen, en net gewijzigd: het inloggen laat een nieuw adres de eerste dagen geen nummer vervangen.
        SSC_Store::set_customer($id, ['email_at' => 0, 'email_set' => time()]);
        SSC_Store::log('staff_mail', $mail, $id, ($old !== '' ? "was $old. " : '') . $note, $staff);
        SleepStore_Core::bump($id);
        if (is_email($old)) SleepStore_Core::mail($old, 'Je mailadres bij SleepStore is gewijzigd', "Onze klantenservice heeft het mailadres van je account gewijzigd. Dit oude adres werkt niet meer om in te loggen.\n\nHeb je dit niet zelf gevraagd? Neem dan meteen contact met ons op.");
        return "Klaar. De klant kan nu inloggen met een code op $mail.";
    }

    /** $to = 0 maakt de bestelling los van elk account. */
    public static function move_order(int $order_id, int $to, string $note, int $staff, bool $sure = false): string {
        $note = self::reason($note);
        $o = self::order($order_id);
        if ($to) self::customer($to);
        $from = (int) $o->get_customer_id();
        if ($from === $to) throw new SSC_Error('ssc_same', $to ? 'Deze bestelling hoort al bij deze klant.' : 'Deze bestelling hoort bij geen enkel account.');
        if ($to) self::proven($to);
        if ($to && $from && !$sure) throw new SSC_Error('ssc_other', "Er is nog niets gewijzigd. Bestelling $order_id staat bij klant $from. Klopt het nummer toch? Zet dan ook het vinkje.", 409);
        if (class_exists('SSC_Points') && SSC_Store::enabled('punten')) SSC_Points::move($order_id, $to);
        $o->set_customer_id($to);
        $o->update_meta_data('_ssc_linked', 'staff');
        $o->save();
        foreach (array_filter([$from, $to]) as $id) SSC_Store::log('staff_order', "#$order_id", $id, ($to ? ($from ? "van klant $from naar $to. " : "naar klant $to. ") : "los van klant $from. ") . $note, $staff);
        return $to ? "Bestelling $order_id hoort nu bij klant $to." . ($from ? " Eerst bij klant $from." : '') : "Bestelling $order_id is losgemaakt.";
    }

    public static function logout(int $id, string $note, int $staff): string {
        $note = self::reason($note);
        self::customer($id);
        SleepStore_Core::bump($id);
        SSC_Store::log('staff_logout', '', $id, $note, $staff);
        return 'De klant is op alle apparaten uitgelogd.';
    }

    /**
     * Te veel codes geprobeerd: de teller voor het nummer en het mailadres van deze klant begint opnieuw. De grens op
     * bestelnummers blijft staan, want die zijn te raden. Lukt dat bewijs niet, koppel dan het nummer.
     */
    public static function unblock(int $id, string $note, int $staff): string {
        $note = self::reason($note);
        $u = self::customer($id);
        $c = SSC_Store::customer($id);
        $typed = SSC_Phone::normalize((string) get_user_meta($id, 'billing_phone', true));
        foreach (array_unique(array_filter([$c->phone, $c->staff_phone, $typed['digits'] ?? '', strtolower($u->user_email)])) as $t) {
            // De regels blijven staan, want ze tellen mee voor de kosten en het dagplafond.
            SSC_Store::run('UPDATE ' . SSC_Store::t('message') . " SET target='' WHERE kind='code' AND target=%s", $t);
            SSC_Store::run('DELETE FROM ' . SSC_Store::t('challenge') . ' WHERE target=%s', $t);
        }
        SSC_Store::log('staff_unblock', '', $id, $note, $staff);
        return 'Klaar. De klant kan meteen een nieuwe code aanvragen.';
    }

    /** Twee accounts van dezelfde persoon: alles van $from gaat naar $to. Het lege account blijft bestaan, zodat niets verdwijnt. */
    public static function merge(int $from, int $to, string $note, int $staff): string {
        $note = self::reason($note);
        self::customer($from);
        self::customer($to);
        if ($from === $to) throw new SSC_Error('ssc_same', 'Vul het klantnummer van het andere account in.');
        self::proven($to);
        return SSC_Store::lock('merge', function () use ($from, $to, $note, $staff) {
            $ids = wc_get_orders(['customer_id' => $from, 'type' => 'shop_order', 'limit' => -1, 'return' => 'ids', 'status' => array_keys(wc_get_order_statuses())]);
            // Eerst de punten: het opslaan van een bestelling hieronder rekent ze opnieuw uit bij wie ze dan staan.
            if (class_exists('SSC_Points') && SSC_Store::enabled('punten')) SSC_Points::merge($from, $to);
            foreach ($ids as $id) {
                $o = wc_get_order($id);
                $o->set_customer_id($to);
                $o->update_meta_data('_ssc_linked', "merge:$from"); // terug te draaien
                $o->save();
            }
            $n = count($ids);
            foreach ([$from, $to] as $id) SSC_Store::log('staff_merge', "$from naar $to", $id, "$n bestellingen. $note", $staff);
            // Het lege account mag niet meer opengaan met het oude nummer; het nieuwe krijgt dat nummer als het er nog geen heeft.
            $phone = self::drop_phones($from, "samengevoegd met klant $to", $staff)[0] ?? '';
            SleepStore_Core::bump($from);
            $c = SSC_Store::customer($to);
            $moved = $phone && !$c->phone && !$c->staff_phone && !in_array($to, SSC_Store::unlinked($phone), true);
            if ($moved) SSC_Login::staff_link($to, $phone, $staff);
            $new = get_userdata($to)->user_email;
            $old = get_userdata($from)->user_email;
            $how = array_filter([$moved || $c->phone ? 'je telefoonnummer' : '', is_email($new) ? 'het mailadres van je andere account' : '']);
            if (is_email($old)) SleepStore_Core::mail($old, 'Je accounts bij SleepStore zijn samengevoegd', 'Onze klantenservice heeft je twee accounts samengevoegd. Al je bestellingen en punten staan nu bij elkaar.' . ($how ? ' Log voortaan in met ' . implode(' of ', $how) . '.' : '') . "\n\nHeb je dit niet zelf gevraagd? Neem dan meteen contact met ons op.");
            return "$n bestellingen en alle punten van klant $from staan nu bij klant $to."
                . (is_email($new) ? " De klant logt voortaan in met $new, niet meer met het oude mailadres." : '')
                . ($moved ? ' Het nummer ' . SSC_Phone::display($phone) . ' gaat mee zodra de klant er binnen 7 dagen een code op invult.' : '');
        });
    }

    public static function points(int $id, int $points, string $note, int $staff, string $key): string {
        if (!class_exists('SSC_Points') || !SSC_Store::enabled('punten')) throw new SSC_Error('ssc_points', 'Spaarpunten staan uit.');
        self::customer($id);
        if ($points > 0) self::proven($id);
        return SSC_Points::manual((string) $id, $points, $note, $staff, $key);
    }

    // Scherm

    public static function url(array $q = []): string {
        return SSC_Admin::url('klanten', $q);
    }

    /** Knop met een venstertje: velden, reden en bevestigen. */
    private static function button(string $action, int $id, string $label, string $title, string $text = '', string $fields = '', string $class = 'link'): string {
        $form = SSC_Module::form($action, '<input type="hidden" name="customer" value="' . $id . '">' . $fields . '<label>Reden <input type="text" name="note" required minlength="3" maxlength="150"></label>', $title, true);
        return SSC_Module::popup($label, $title, $form, $class, $text);
    }

    public static function customer_link(int $id): array {
        $u = get_userdata($id);
        return $u ? self::link(self::url(['klant' => $id]), self::name($u) === 'Zonder naam' ? "Klant $id" : self::name($u)) : ['html' => "Klant $id"];
    }

    public static function searchbox(string $q): void {
        echo '<form method="get" class="ssc-zoek" role="search"><input type="hidden" name="page" value="' . SSC_Admin::PAGE . '"><input type="hidden" name="tab" value="klanten"><input type="search" name="zoek" aria-label="Zoek een klant" placeholder="Zoek een klant op nummer, mailadres, naam of bestelnummer" value="' . esc_attr($q) . '"><button class="button button-primary">Zoeken</button></form>';
    }

    private static function name(WP_User $u): string {
        $c = new WC_Customer($u->ID);
        return trim(($u->first_name ?: $c->get_billing_first_name()) . ' ' . ($u->last_name ?: $c->get_billing_last_name())) ?: 'Zonder naam';
    }

    private static function link(string $url, string $text): array {
        return ['html' => '<a href="' . esc_url($url) . '">' . esc_html($text) . '</a>'];
    }

    private static function order_row(WC_Order $o): array {
        return [self::link($o->get_edit_order_url(), '#' . $o->get_order_number()), $o->get_date_created() ? SSC_Module::day($o->get_date_created()->getTimestamp()) : '', wc_get_order_status_name($o->get_status()), '$' . $o->get_total(), $o->get_formatted_billing_full_name(), $o->get_billing_phone(), $o->get_billing_email()];
    }

    public static function page(): void {
        $q = SSC_Module::text(wp_unslash($_GET['zoek'] ?? ''), 100);
        $id = absint($_GET['klant'] ?? 0);
        echo '<div class="ssc-los">';
        self::searchbox($q);
        echo '</div>';
        if ($q !== '') self::results($q);
        elseif ($id) self::detail($id);
        else echo '<p class="leeg">Zoek een klant om een nummer te koppelen, punten aan te passen of te helpen met inloggen.</p>';
    }

    private static function results(string $q): void {
        $r = self::search($q);
        SSC_Module::split('Accounts');
        SSC_Module::table(['Naam', 'Klantnummer', 'Bevestigd nummer', 'Mailadres'], array_map(function ($id) {
            $u = get_userdata($id);
            return [self::link(self::url(['klant' => $id]), self::name($u)), "Klant $id", SSC_Phone::display((string) SSC_Store::customer($id)->phone), $u->user_email];
        }, $r['users']), 'Geen account gevonden.');
        if (!$r['orders']) return;
        SSC_Module::split('Bestellingen zonder account', 'Heeft de klant nog geen account? Laat de klant inloggen op de site met een code. Bestellingen met hetzelfde nummer en dezelfde achternaam komen dan vanzelf mee.');
        SSC_Module::table(['Bestelling', 'Datum', 'Status', 'Totaal', 'Naam', 'Telefoon', 'Mail'], array_map([self::class, 'order_row'], $r['orders']));
    }

    private static function detail(int $id): void {
        global $wpdb;
        $u = get_userdata($id);
        if (!$u) {
            echo '<p>Deze klant bestaat niet.</p>';
            return;
        }
        $orders = add_query_arg(['page' => 'wc-orders', '_customer_user' => $id], admin_url('admin.php'));
        $staff = SSC_Login::is_staff($id);
        $check = fn(string $name, string $text, bool $need = true) => '<label><input type="checkbox" name="' . $name . '" value="1"' . ($need ? ' required' : '') . '> ' . $text . '</label>';
        $sure = $check('sure', 'Ik heb gecontroleerd dat dit echt de klant is');
        $number = '<label>Bestelnummer <input name="order" type="number" min="1" required></label>';
        echo '</section><div class="ssc-kop ssc-klant"><div><h2>' . esc_html(self::name($u)) . '</h2><p>Klant ' . $id . ', sinds ' . esc_html(SSC_Module::day(strtotime($u->user_registered . ' UTC'))) . '</p></div><div class="ssc-knoppen"><a class="button" href="' . esc_url($orders) . '">Bestellingen in WooCommerce</a>';
        if ($staff) {
            echo '</div></div><p>Dit is een account van een medewerker. Dat kun je hier niet wijzigen.</p><section>';
            return;
        }
        echo self::button('help_merge', $id, 'Samenvoegen', 'Twee accounts samenvoegen', "Alle bestellingen en punten van het andere account komen bij klant $id.", '<label>Klantnummer van het andere account <input name="from" type="number" min="1" required></label>' . $check('sure', 'Ik weet zeker dat dit dezelfde persoon is'), 'button') . '</div></div>';

        $c = SSC_Store::customer($id);
        $wait = $c->staff_phone && $c->staff_at > time() - 7 * DAY_IN_SECONDS;
        $typed = (string) get_user_meta($id, 'billing_phone', true);
        $points = class_exists('SSC_Points') && SSC_Store::enabled('punten');
        $tag = fn(bool $ok, string $text) => ' <span class="ssc-tag' . ($ok ? ' ok' : '') . '">' . esc_html($text) . '</span>';
        $row = fn(string $label, string $value, string $buttons = '') => print('<div class="ssc-rij"><span>' . $label . '</span><div>' . $value . '</div><div class="ssc-knoppen">' . $buttons . '</div></div>');

        echo '<div class="ssc-twee"><div><section class="ssc-paneel">';
        $row('WhatsApp nummer',
            ($c->phone ? '<strong>' . esc_html(SSC_Phone::display($c->phone)) . '</strong>' . $tag(true, 'Bevestigd') : 'Nog geen bevestigd nummer')
            . ($wait ? '<p>' . esc_html(SSC_Phone::display($c->staff_phone) . ' wacht op een code van de klant, tot ' . SSC_Module::date((int) $c->staff_at + 7 * DAY_IN_SECONDS)) . '</p>' : '')
            . ($typed !== '' && !$c->phone ? '<p>' . esc_html("Zelf ingevuld: $typed") . '</p>' : ''),
            self::button('help_phone', $id, $c->phone ? 'Wijzigen' : 'Koppelen', 'Nummer koppelen', 'Controleer eerst wie je spreekt, bijvoorbeeld met een oude bon. Het nummer telt pas als de klant er zelf mee inlogt.', '<label>WhatsApp nummer <input name="phone" type="tel" required></label>' . $sure . $check('other', 'Ook als dit nummer al bij een andere klant of naam staat', false))
            . ($c->phone || $c->staff_phone ? self::button('help_unlink', $id, 'Losmaken', 'Nummer losmaken', 'De klant kan niet meer inloggen met dit nummer en wordt overal uitgelogd.') : ''));
        $row('Mailadres', $u->user_email ? '<strong>' . esc_html($u->user_email) . '</strong>' . $tag((bool) $c->email_at, $c->email_at ? 'Bevestigd' : 'Nog niet bevestigd') : 'Niet ingevuld',
            self::button('help_mail', $id, 'Wijzigen', 'Mailadres wijzigen', 'De klant logt daarna in met een code op het nieuwe adres. Het oude adres krijgt bericht.', '<label>Nieuw mailadres <input name="email" type="email" required></label>' . $sure));
        $row('Inloggen lukt niet', 'Te vaak een code gevraagd, of telefoon kwijt',
            self::button('help_unblock', $id, 'Blokkade wissen', 'Blokkade wissen', 'De klant kan daarna meteen een nieuwe code aanvragen.')
            . self::button('help_logout', $id, 'Overal uitloggen', 'Overal uitloggen', 'Bijvoorbeeld als de klant zijn telefoon kwijt is.'));
        $row('Bestelling', 'Staat een bestelling bij het verkeerde account?',
            self::button('help_order', $id, 'Koppelen', 'Bestelling bij deze klant zetten', 'De punten van de bestelling gaan mee.', $number . $check('other', 'Ook als de bestelling al bij een andere klant staat', false))
            . self::button('help_order_off', $id, 'Losmaken', 'Bestelling losmaken van deze klant', 'De punten van de bestelling gaan er bij deze klant af.', $number));
        $row('Aanbiedingen', 'WhatsApp: ' . ($c->wa_ok ? 'ja' : 'nee') . ', mail: ' . ($c->mail_ok ? 'ja' : 'nee'));

        foreach (self::maybe($id) as $o) {
            echo '<div class="ssc-tip"><div><strong>Hoort bestelling ' . self::link($o->get_edit_order_url(), '#' . $o->get_order_number())['html'] . ' ook bij deze klant?</strong><p>' . esc_html('Zelfde bevestigde nummer of mailadres, $' . $o->get_total() . ', op naam van ' . $o->get_formatted_billing_full_name() . '.') . '</p></div>'
                . SSC_Module::form('help_order', '<input type="hidden" name="customer" value="' . $id . '"><input type="hidden" name="order" value="' . $o->get_id() . '"><input type="hidden" name="note" value="Zelfde nummer of mailadres">', 'Koppelen') . '</div>';
        }
        if ($points) {
            SSC_Module::split('Boekingen van punten');
            SSC_Points::ledger($id);
        }
        SSC_Module::split('Logboek');
        SSC_Admin::log($wpdb->get_results($wpdb->prepare('SELECT * FROM ' . SSC_Store::t('log') . ' WHERE user_id=%d ORDER BY id DESC LIMIT 50', $id)), false);
        echo '</section></div>';
        if ($points) {
            $s = SSC_Points::sums($id);
            echo '<aside class="ssc-paneel"><h2>Spaarpunten</h2><p class="ssc-groot">' . number_format($s['total'], 0, ',', '.') . '</p><p>' . esc_html($s['available'] . ' nu te gebruiken.' . ($s['total'] > 0 && $s['expires'] ? ' Ze vervallen op ' . SSC_Module::day($s['expires']) . '.' : '')) . '</p>'
                . SSC_Module::form('help_points', '<input type="hidden" name="customer" value="' . $id . '"><input type="hidden" name="key" value="' . esc_attr(wp_generate_uuid4()) . '"><fieldset class="ssc-keuze"><legend class="screen-reader-text">Erbij of eraf</legend><label><input type="radio" name="way" value="plus" checked> Erbij</label><label><input type="radio" name="way" value="min"> Eraf</label></fieldset><label>Aantal punten <input name="points" type="number" min="1" max="10000" required></label><label>Reden <input type="text" name="note" required minlength="3" maxlength="150"></label>', 'Punten boeken', true) . '</aside>';
        }
        echo '</div><section>'; // sluit het blok van SSC_Module::section
    }

    // Winkelaankopen vanzelf bij het account

    private static array $bought = [];

    /**
     * Aan de kassa afgerekend zonder klant aan de bon: hoort het nummer bij een account, dan komt de aankoop daar te staan.
     * Dezelfde eisen als bij inloggen (link_by_phone): het nummer is met een code bevestigd, de achternaam klopt en het mailadres
     * spreekt dat niet tegen. Maakte een medewerker de bestelling los, dan blijft hij los.
     */
    public static function link_shop(int $order_id): bool {
        $o = wc_get_order($order_id);
        if (!$o instanceof WC_Order || !SleepStore_Core::is_kassa($o) || $o->get_meta('_ssh_source') || $o->get_customer_id() || !in_array($o->get_meta('_ssc_linked'), ['', 'auto'], true)) return false;
        $p = SSC_Phone::normalize($o->get_billing_phone());
        $id = $p ? SSC_Store::owner($p['digits']) : 0;
        if (!$id || !get_userdata($id) || SSC_Login::is_staff($id)) return false;
        $c = new WC_Customer($id);
        $last = SSC_Login::last_key($o->get_billing_last_name());
        if ($last === '' || $last !== SSC_Login::last_key($c->get_last_name() ?: $c->get_billing_last_name())) return false;
        $mail = strtolower(trim($o->get_billing_email()));
        if ($mail !== '' && !in_array($mail, array_map('strtolower', [$c->get_email(), $c->get_billing_email()]), true)) return false;
        $o->set_customer_id($id);
        $o->update_meta_data('_ssc_linked', 'auto'); // terug te draaien, en voor de regel over spaarpunten
        $o->save();
        SSC_Store::log('orders_linked', '', $id, "#$order_id uit de winkel");
        return true;
    }

    /**
     * De kassa rekent een bestaande bestelling af zonder klant op de bon en stuurt dan klant 0. De bestelling blijft van wie hem
     * plaatste, anders is hij weg uit het account en spaart hij niet. Een andere klant kiezen mag wel; losmaken doet de winkel hier.
     */
    public static function keep_owner($o, $req, $creating) {
        if ($creating || !$o instanceof WC_Order || !$req->has_param('customer_id') || (int) $req['customer_id'] || (string) $o->get_meta('_sspos_transaction_id') === '' || $o->get_created_via() === 'sleepstore-pos') return $o;
        $owner = (int) ($o->get_base_data()['customer_id'] ?? 0); // zoals hij in de database staat
        if ($owner) $o->set_customer_id($owner);
        return $o;
    }

    /**
     * Vinkje "Stuur mij aanbiedingen per e-mail" bij het afrekenen. Op de bestelling blijft het altijd staan; bij een ingelogde klant
     * geldt het ook voor het account, als het om hetzelfde mailadres gaat. Niet aangevinkt trekt niets in: dat kan in Mijn account.
     */
    public static function offers($o, $req, $creating): void {
        if (!$creating || $o->get_meta('_ssc_offers') !== 'yes' || !$o->get_meta('_ssh_source') || !($u = get_userdata($o->get_customer_id()))) return;
        if (strtolower($u->user_email) === strtolower($o->get_billing_email())) SSC_Login::consent($u->ID, ['mailMarketing' => true]);
    }

    /** Aan het eind van het verzoek, vóór de punten (5): de kassa vult de bestelling in stappen. */
    public static function flush_shop(): void {
        $ids = array_keys(self::$bought);
        self::$bought = [];
        foreach ($ids as $id) {
            try {
                self::link_shop($id);
            } catch (Throwable $e) {
                error_log('[sleepstore-core] winkelaankoop: ' . get_class($e)); // de verkoop zelf gaat altijd door
            }
        }
    }

    public static function boot(): void {
        foreach (['woocommerce_new_order', 'woocommerce_update_order'] as $h) add_action($h, function ($id) { self::$bought[(int) $id] = true; });
        add_action('shutdown', [self::class, 'flush_shop'], 4);
        add_filter('woocommerce_rest_pre_insert_shop_order_object', [self::class, 'keep_owner'], 10, 3);
        add_action('woocommerce_rest_insert_shop_order_object', [self::class, 'offers'], 10, 3);
        SSC_Module::section('klanten', '', [self::class, 'page']);
        SSC_Module::todo(function () {
            global $wpdb;
            // Per klant de laatste keer: heeft de winkel daarna iets gekoppeld, dan is het afgehandeld.
            $t = SSC_Store::t('log');
            $rows = $wpdb->get_results($wpdb->prepare("SELECT l.user_id, MAX(l.id) id FROM $t l WHERE l.type='orders_left' AND l.created>%d AND NOT EXISTS (SELECT 1 FROM $t s WHERE s.user_id=l.user_id AND s.type='staff_order' AND s.id>l.id) GROUP BY l.user_id ORDER BY id DESC LIMIT 3", time() - 30 * DAY_IN_SECONDS));
            return array_map(fn($r) => ['Bestellingen die niet zeker van ' . (($u = get_userdata((int) $r->user_id)) ? self::name($u) : "klant {$r->user_id}") . ' zijn', 'Het nummer klopt, de naam of het mailadres niet.', 'Nakijken', self::url(['klant' => (int) $r->user_id]), 'kort' => "Klant {$r->user_id} heeft bestellingen die niet zeker van die klant zijn"], $rows);
        });
        $on = function (string $name, callable $fn, bool $sure = false) {
            SSC_Module::action($name, function (array $p) use ($fn, $sure) {
                if ($sure && empty($p['sure'])) throw new SSC_Error('ssc_sure', 'Controleer eerst of dit echt de klant is.');
                return $fn(absint($p['customer'] ?? 0), SSC_Module::text($p['note'] ?? '', 150), get_current_user_id(), $p);
            });
        };
        $on('help_phone', fn($id, $note, $me, $p) => self::link_phone($id, SSC_Module::text($p['phone'] ?? '', 40), $note, $me, !empty($p['other'])), true);
        $on('help_unlink', fn($id, $note, $me) => self::unlink_phone($id, $note, $me));
        $on('help_mail', fn($id, $note, $me, $p) => self::set_mail($id, SSC_Module::text($p['email'] ?? '', 100), $note, $me), true);
        $on('help_unblock', fn($id, $note, $me) => self::unblock($id, $note, $me));
        $on('help_logout', fn($id, $note, $me) => self::logout($id, $note, $me));
        $on('help_order', fn($id, $note, $me, $p) => self::move_order(absint($p['order'] ?? 0), self::customer($id)->ID, $note, $me, !empty($p['other'])));
        $on('help_order_off', function ($id, $note, $me, $p) {
            if ((int) self::order(absint($p['order'] ?? 0))->get_customer_id() !== self::customer($id)->ID) throw new SSC_Error('ssc_order', 'Deze bestelling hoort niet bij deze klant.');
            return self::move_order(absint($p['order']), 0, $note, $me);
        });
        $on('help_merge', fn($id, $note, $me, $p) => self::merge(absint($p['from'] ?? 0), $id, $note, $me), true);
        $on('help_points', function ($id, $note, $me, $p) {
            return self::points($id, (($p['way'] ?? '') === 'min' ? -1 : 1) * absint($p['points'] ?? 0), $note, $me, SSC_Module::text($p['key'] ?? '', 36));
        });
    }
}

SSC_Module::register('klanten', 'Klanten helpen (scherm voor de klantenservice)', [SSC_Help::class, 'boot']);
