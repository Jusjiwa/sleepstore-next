<?php
/**
 * Klanten helpen: één scherm voor de klantenservice (WooCommerce, Klanten helpen). Zoeken op nummer, mail, naam, klantnummer of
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
    const PAGE = 'sleepstore-klanten';
    const LOG = [
        'staff_link' => 'Nummer gekoppeld, wacht op code', 'staff_unlink' => 'Nummer losgemaakt', 'staff_mail' => 'Mailadres aangepast', 'staff_order' => 'Bestelling verplaatst',
        'staff_unlink_oud' => 'Nummer was losgemaakt, nu weer gekoppeld', 'staff_logout' => 'Overal uitgelogd', 'staff_unblock' => 'Blokkade gewist', 'staff_merge' => 'Accounts samengevoegd', 'account' => 'Account gemaakt', 'phone_verified' => 'Nummer bevestigd',
        'phone_released' => 'Nummer ging naar een ander account', 'orders_linked' => 'Bestellingen gekoppeld', 'orders_left' => 'Bestellingen niet gekoppeld', 'email_changed' => 'Mailadres gewijzigd',
        'wa_ok' => 'Aanbiedingen via WhatsApp', 'mail_ok' => 'Aanbiedingen per mail',
    ];

    // Zoeken

    /** ['users' => klantnummers, 'orders' => bestellingen zonder account]. */
    public static function search(string $q): array {
        global $wpdb;
        $q = trim($q);
        if (mb_strlen($q) < 2) return ['users' => [], 'orders' => []];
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
        SSC_Store::run('UPDATE ' . SSC_Store::t('log') . " SET note=%s WHERE user_id=%d AND type='staff_link' ORDER BY id DESC LIMIT 1", $note, $id);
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

    // Scherm

    public static function url(array $q = []): string {
        return add_query_arg($q, admin_url('admin.php?page=' . self::PAGE));
    }

    private static function button(string $action, int $id, string $fields, string $label): void {
        echo SSC_Module::form($action, '<input type="hidden" name="customer" value="' . $id . '">' . $fields . '<label>Reden <input type="text" name="note" required minlength="3" maxlength="150"></label>', $label);
    }

    private static function name(WP_User $u): string {
        $c = new WC_Customer($u->ID);
        return trim(($u->first_name ?: $c->get_billing_first_name()) . ' ' . ($u->last_name ?: $c->get_billing_last_name())) ?: 'Zonder naam';
    }

    private static function link(string $url, string $text): array {
        return ['html' => '<a href="' . esc_url($url) . '">' . esc_html($text) . '</a>'];
    }

    private static function order_row(WC_Order $o): array {
        return [self::link($o->get_edit_order_url(), '#' . $o->get_order_number()), $o->get_date_created() ? $o->get_date_created()->date_i18n('j M Y') : '', wc_get_order_status_name($o->get_status()), '$' . $o->get_total(), $o->get_formatted_billing_full_name(), $o->get_billing_phone(), $o->get_billing_email()];
    }

    public static function page(): void {
        $q = SSC_Module::text(wp_unslash($_GET['zoek'] ?? ''), 100);
        $id = absint($_GET['klant'] ?? 0);
        echo '<style>
            .ssc-help .kaarten{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px;max-width:1100px;margin:16px 0}
            .ssc-help .kaart{background:#fff;border:1px solid #c3c4c7;padding:4px 16px 12px}
            .ssc-help .kaart form{border-top:1px solid #f0f0f1;padding-top:8px}
            .ssc-help .kaart label{display:block;margin:0 0 8px}
            .ssc-help .kaart input:is([type=text],[type=tel],[type=email],[type=number]){display:block;width:100%;margin-top:4px}
            .ssc-help table{max-width:1100px!important}
        </style><div class="wrap ssc-help"><h1>Klanten helpen</h1><form method="get"><input type="hidden" name="page" value="' . self::PAGE . '"><label>Telefoonnummer, mailadres, naam, klantnummer of #bestelnummer<br><input type="search" name="zoek" class="regular-text" value="' . esc_attr($q) . '" autofocus></label> <button class="button button-primary">Zoeken</button></form>';
        if ($q !== '') self::results($q);
        elseif ($id) self::detail($id);
        echo '</div>';
    }

    private static function results(string $q): void {
        $r = self::search($q);
        echo '<h2>Accounts</h2>';
        SSC_Module::table(['Klant', 'Naam', 'Bevestigd nummer', 'Mailadres'], array_map(function ($id) {
            $u = get_userdata($id);
            return [self::link(self::url(['klant' => $id]), "Klant $id openen"), self::name($u), SSC_Phone::display((string) SSC_Store::customer($id)->phone), $u->user_email];
        }, $r['users']), 'Geen account gevonden.');
        if (!$r['orders']) return;
        echo '<h2>Bestellingen zonder account</h2><p>Heeft de klant nog geen account? Laat de klant inloggen op de site met een code. Bestellingen met hetzelfde nummer en dezelfde achternaam komen dan vanzelf mee.</p>';
        SSC_Module::table(['Bestelling', 'Datum', 'Status', 'Totaal', 'Naam', 'Telefoon', 'Mail'], array_map([self::class, 'order_row'], $r['orders']));
    }

    private static function detail(int $id): void {
        global $wpdb;
        $u = get_userdata($id);
        if (!$u) {
            echo '<p>Deze klant bestaat niet.</p>';
            return;
        }
        echo '<h2>' . esc_html(self::name($u)) . ', klant ' . $id . '</h2>';
        if (SSC_Login::is_staff($id)) {
            echo '<p>Dit is een account van een medewerker. Dat kun je hier niet wijzigen.</p>';
            return;
        }
        $c = SSC_Store::customer($id);
        $wait = $c->staff_phone && $c->staff_at > time() - 7 * DAY_IN_SECONDS;
        $typed = (string) get_user_meta($id, 'billing_phone', true);
        $points = class_exists('SSC_Points') && SSC_Store::enabled('punten');
        SSC_Module::table(['Gegeven', 'Nu'], array_filter([
            ['Nummer om in te loggen', $c->phone ? SSC_Phone::display($c->phone) . ', bevestigd op ' . SSC_Module::date((int) $c->phone_at) : 'Geen bevestigd nummer'],
            $wait ? ['Wacht op een code van de klant', SSC_Phone::display($c->staff_phone) . ', tot ' . SSC_Module::date((int) $c->staff_at + 7 * DAY_IN_SECONDS)] : null,
            ['Nummer bij de gegevens', $typed ?: 'Niet ingevuld'],
            ['Mailadres', $u->user_email ? $u->user_email . ($c->email_at ? ', bevestigd' : ', nog niet bevestigd') : 'Niet ingevuld'],
            ['Aanbiedingen', 'WhatsApp: ' . ($c->wa_ok ? 'ja' : 'nee') . ', mail: ' . ($c->mail_ok ? 'ja' : 'nee')],
            ['Klant sinds', SSC_Module::date(strtotime($u->user_registered . ' UTC'))],
        ]));
        $check = fn(string $text) => '<label><input type="checkbox" name="sure" value="1" required> ' . $text . '</label>';
        $sure = $check('Ik heb gecontroleerd dat dit echt de klant is');
        $extra = fn(string $text) => '<label><input type="checkbox" name="other" value="1"> ' . $text . '</label>';
        $number = '<label>Bestelnummer <input name="order" type="number" min="1" required></label>';
        $card = fn(string $title, string $text = '') => print('<div class="kaart"><h2>' . $title . '</h2>' . ($text ? "<p>$text</p>" : ''));

        echo '<div class="kaarten">';
        $card('Nummer', 'Controleer eerst wie je spreekt, bijvoorbeeld met een oude bon. Het nummer telt pas als de klant er zelf mee inlogt.');
        self::button('help_phone', $id, '<label>WhatsApp nummer <input name="phone" type="tel" required></label>' . $sure . $extra('Ook als dit nummer al bij een andere klant of naam staat'), 'Koppelen');
        if ($c->phone || $c->staff_phone) self::button('help_unlink', $id, '', 'Nummer losmaken');
        echo '</div>';
        $card('Mailadres', 'De klant logt daarna in met een code op het nieuwe adres.');
        self::button('help_mail', $id, '<label>Nieuw mailadres <input name="email" type="email" required></label>' . $sure, 'Aanpassen');
        echo '</div>';
        $card('Inloggen lukt niet', 'Te vaak een code aangevraagd? Wis de blokkade. Telefoon kwijt? Log de klant overal uit.');
        self::button('help_unblock', $id, '', 'Blokkade wissen');
        self::button('help_logout', $id, '', 'Overal uitloggen');
        echo '</div>';
        if ($points) {
            $s = SSC_Points::sums($id);
            $card('Spaarpunten', esc_html("{$s['total']} punten, waarvan {$s['available']} nu te gebruiken." . ($s['total'] > 0 && $s['expires'] ? ' Ze vervallen op ' . wp_date('j F Y', $s['expires']) . '.' : '')));
            self::button('help_points', $id, '<input type="hidden" name="key" value="' . esc_attr(wp_generate_uuid4()) . '"><label><input type="radio" name="way" value="plus" checked> Punten erbij</label><label><input type="radio" name="way" value="min"> Punten eraf</label><label>Hoeveel <input name="points" type="number" min="1" max="10000" required></label>', 'Boeken');
            echo '</div>';
        }
        $card('Bestelling', 'De punten van de bestelling gaan mee.');
        self::button('help_order', $id, $number . $extra('Ook als de bestelling al bij een andere klant staat'), 'Bij deze klant zetten');
        self::button('help_order_off', $id, $number, 'Losmaken van deze klant');
        echo '</div>';
        $card('Twee accounts samenvoegen', "Alle bestellingen en punten van het andere account komen bij klant $id.");
        self::button('help_merge', $id, '<label>Klantnummer van het andere account <input name="from" type="number" min="1" required></label>' . $check('Ik weet zeker dat dit dezelfde persoon is'), 'Samenvoegen');
        echo '</div></div>';

        $cols = ['Bestelling', 'Datum', 'Status', 'Totaal', 'Naam', 'Telefoon', 'Mail'];
        $maybe = self::maybe($id);
        if ($maybe) {
            echo '<h2>Misschien ook van deze klant</h2><p>Zelfde bevestigde nummer of mailadres, maar nog bij geen account. Kijk of de naam klopt.</p>';
            $add = fn(WC_Order $o) => ['html' => SSC_Module::form('help_order', '<input type="hidden" name="customer" value="' . $id . '"><input type="hidden" name="order" value="' . $o->get_id() . '"><input type="hidden" name="note" value="Zelfde nummer of mailadres">', 'Bij deze klant zetten')];
            SSC_Module::table([...$cols, ''], array_map(fn($o) => [...self::order_row($o), $add($o)], array_values($maybe)));
        }
        echo '<h2>Bestellingen</h2>';
        SSC_Module::table($cols, array_map([self::class, 'order_row'], wc_get_orders(['customer_id' => $id, 'type' => 'shop_order', 'limit' => 50, 'orderby' => 'date', 'order' => 'DESC'])), 'Nog geen bestellingen bij dit account.');
        if ($points) {
            echo '<h2>Punten</h2>';
            SSC_Points::ledger($id);
        }

        echo '<h2>Wat er met dit account gebeurde</h2>';
        $rows = $wpdb->get_results($wpdb->prepare('SELECT * FROM ' . SSC_Store::t('log') . ' WHERE user_id=%d ORDER BY id DESC LIMIT 50', $id));
        SSC_Module::table(['Wanneer', 'Wat', 'Details', 'Medewerker'], array_map(fn($r) => [SSC_Module::date((int) $r->created), self::LOG[$r->type] ?? $r->type, trim("$r->subject $r->note"), $r->staff_id ? (get_userdata((int) $r->staff_id)->display_name ?? '') : ''], $rows));
    }

    public static function boot(): void {
        add_action('admin_menu', fn() => add_submenu_page('woocommerce', 'Klanten helpen', 'Klanten helpen', 'manage_woocommerce', self::PAGE, [self::class, 'page']));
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
            if (!class_exists('SSC_Points') || !SSC_Store::enabled('punten')) throw new SSC_Error('ssc_points', 'Spaarpunten staan uit.');
            if (($p['way'] ?? '') !== 'min') self::proven($id);
            return SSC_Points::manual((string) self::customer($id)->ID, (($p['way'] ?? '') === 'min' ? -1 : 1) * absint($p['points'] ?? 0), $note, $me, SSC_Module::text($p['key'] ?? '', 36));
        });
    }
}

SSC_Module::register('klanten', 'Klanten helpen (scherm voor de klantenservice)', [SSC_Help::class, 'boot']);
