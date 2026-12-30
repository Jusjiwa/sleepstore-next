<?php
/**
 * Eén beheerpagina onder WooCommerce. Modules voegen een schakelaar toe met het filter ssc_modules (naam => label) en
 * eigen blokken met de actie ssc_admin_sections.
 */

if (!defined('ABSPATH')) exit;

final class SSC_Admin {
    const CAP = 'manage_woocommerce';
    const MESSAGES = ['order_received' => 'Bestelling ontvangen, met betaalinstructies', 'order_paid' => 'Betaling ontvangen', 'order_ready' => 'Klaar of onderweg: een medewerker stuurt hem vanuit de bestelling, bij Bestelling acties'];
    const LIMITS = [
        'month_usd' => ['Maandlimiet voor WhatsApp berichten (dollar)', 0.01],
        'day_cap' => ['Inlogcodes per dag, alles samen', 1],
        'code_hour' => ['Codes per nummer per uur', 1],
        'code_day' => ['Codes per nummer per dag', 1],
        'visitor_day' => ['Verschillende nummers per bezoeker per dag', 1],
        'ip_hour' => ['Verschillende nummers per internetadres per uur', 1],
        'months' => ['Extra bewijs vragen na zoveel maanden stilte', 1],
    ];

    public static function hooks(): void {
        add_action('admin_menu', fn() => add_submenu_page('woocommerce', 'SleepStore', 'SleepStore', self::CAP, 'sleepstore-core', [self::class, 'page']));
        foreach (['settings', 'index', 'link'] as $a) add_action("admin_post_ssc_$a", fn() => self::handle($a));
    }

    private static function handle(string $action): void {
        if (!current_user_can(self::CAP)) wp_die('Geen toegang.', 403);
        check_admin_referer("ssc_$action");
        $in = wp_unslash($_POST);
        try {
            $note = self::{"do_$action"}($in);
        } catch (SSC_Error $e) {
            $note = 'Niet gelukt: ' . $e->getMessage();
        }
        set_transient('ssc_note_' . get_current_user_id(), $note, 60);
        wp_safe_redirect(admin_url('admin.php?page=sleepstore-core'));
        exit;
    }

    private static function do_settings(array $in): string {
        $save = ['send' => array_values(array_intersect(array_keys(self::MESSAGES), (array) ($in['send'] ?? [])))];
        foreach (self::LIMITS as $key => [, $step]) {
            $v = str_replace(',', '.', (string) ($in[$key] ?? ''));
            if (!is_numeric($v) || $v < 0) throw new SSC_Error('ssc_field', 'Vul bij elke limiet een getal in.');
            $save[$key] = $step < 1 ? round((float) $v, 2) : (int) $v;
        }
        foreach (array_keys(self::modules()) as $m) $save['modules'][$m] = !empty($in['modules'][$m]);
        SSC_Store::save($save);
        SSC_Store::log('settings', '', 0, 'instellingen gewijzigd', get_current_user_id());
        return 'Instellingen opgeslagen.';
    }

    private static function do_index(array $in): string {
        $write = ($in['mode'] ?? '') === 'write';
        $n = SSC_Store::backfill($write);
        $line = fn(string $what, array $c) => "$what: {$c['totaal']} met een nummer, waarvan {$c['mobiel']} mobiel, {$c['vast']} vast en {$c['onduidelijk']} onduidelijk; {$c['gedeeld']} nummers komen vaker voor.";
        return ($write ? 'Overzicht gevuld. ' : 'Proefronde, er is niets gewijzigd. ') . $line('Accounts', $n['user']) . ' ' . $line('Bestellingen', $n['order']);
    }

    private static function do_link(array $in): string {
        $who = trim((string) ($in['customer'] ?? ''));
        $u = ctype_digit($who) ? get_userdata((int) $who) : get_user_by('email', $who);
        if (!$u) throw new SSC_Error('ssc_customer', 'Klant niet gevonden. Vul het klantnummer of het mailadres in.');
        // Alleen gewone klanten: een medewerker mag zo geen toegang tot een beheeraccount geven.
        if (SSC_Login::is_staff($u->ID)) throw new SSC_Error('ssc_customer', 'Dit is geen klantaccount.');
        $phone = SSC_Login::staff_link($u->ID, (string) ($in['phone'] ?? ''), get_current_user_id());
        return 'Gekoppeld: klant ' . $u->ID . ' kan 7 dagen lang inloggen met een code op ' . SSC_Phone::display($phone) . '.';
    }

    private static function modules(): array {
        return ['login' => 'Inloggen met een code via WhatsApp of mail'] + (array) apply_filters('ssc_modules', []);
    }

    private static function form(string $action, string $inner, string $button, string $extra = ''): void {
        echo '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '"><input type="hidden" name="action" value="ssc_' . esc_attr($action) . '">';
        wp_nonce_field("ssc_$action");
        echo $inner . $extra . '<p><button class="button button-primary">' . esc_html($button) . '</button></p></form>';
    }

    public static function page(): void {
        global $wpdb;
        echo '<div class="wrap"><h1>SleepStore</h1>';
        $key = 'ssc_note_' . get_current_user_id();
        if ($note = get_transient($key)) {
            delete_transient($key);
            echo '<div class="notice notice-info"><p>' . esc_html($note) . '</p></div>';
        }

        $mode = ['live' => 'Aan. Berichten gaan echt naar klanten.', 'fake' => 'Nepmodus. Er gaat niets naar WhatsApp.', 'off' => 'Uit. Klanten krijgen hun code per mail.'][SSC_WhatsApp::mode()];
        echo '<h2>WhatsApp deze maand</h2><p>' . esc_html($mode) . '</p>';
        $labels = ['code' => 'Inlogcode', 'order_received' => 'Bestelling ontvangen', 'order_paid' => 'Betaling ontvangen', 'order_ready' => 'Klaar of onderweg', 'phone_changed' => 'Nummer gewijzigd'];
        echo '<table class="widefat striped" style="max-width:640px"><thead><tr><th>Bericht</th><th>Via</th><th>Aantal</th><th>Niet aangekomen</th><th>Kosten</th></tr></thead><tbody>';
        foreach (SSC_WhatsApp::month_report() as $r) printf('<tr><td>%s</td><td>%s</td><td>%d</td><td>%d</td><td>$%s</td></tr>', esc_html($labels[$r->kind] ?? $r->kind), $r->channel === 'wa' ? 'WhatsApp' : 'Mail', $r->aantal, $r->mislukt, number_format($r->kosten / 1e6, 2));
        printf('</tbody><tfoot><tr><th colspan="4">Samen, van maximaal $%s</th><th>$%s</th></tr></tfoot></table><p>De kosten zijn berekend met de prijs per bericht die in de plugin staat. De rekening van Meta is leidend.</p>', number_format((float) SSC_Store::setting('month_usd'), 2), number_format(SSC_WhatsApp::month_usd(), 2));

        echo '<h2>Instellingen</h2>';
        $box = fn(string $name, string $value, string $label, bool $on) => '<p><label><input type="checkbox" name="' . esc_attr($name) . '" value="' . esc_attr($value) . '"' . checked($on, true, false) . '> ' . esc_html($label) . '</label></p>';
        $html = '<h3>Onderdelen</h3>';
        foreach (self::modules() as $m => $label) $html .= $box("modules[$m]", '1', $label, SSC_Store::enabled($m));
        $html .= '<h3>Berichten over bestellingen via WhatsApp</h3>';
        foreach (self::MESSAGES as $k => $label) $html .= $box('send[]', $k, $label, in_array($k, (array) SSC_Store::setting('send'), true));
        $html .= '<h3>Limieten</h3><table class="form-table">';
        foreach (self::LIMITS as $k => [$label, $step]) $html .= '<tr><th><label for="ssc_' . $k . '">' . esc_html($label) . '</label></th><td><input id="ssc_' . $k . '" name="' . $k . '" type="number" min="0" step="' . $step . '" value="' . esc_attr((string) SSC_Store::setting($k)) . '" class="small-text"></td></tr>';
        self::form('settings', $html . '</table>', 'Opslaan');

        echo '<h2>Nummers van bestaande klanten</h2><p>De plugin zet elk nummer in één schrijfwijze in een eigen lijst. Het nummer bij de klant en de bestelling blijft precies zoals het is.</p>';
        $filled = (int) get_option('ssc_backfill');
        echo '<p>' . ($filled ? 'Laatst gevuld op ' . esc_html(wp_date('j F Y H:i', $filled)) . '.' : 'Nog niet gevuld. Tot dan gaat inloggen alleen per mail, anders worden bestaande klanten niet herkend.') . '</p>';
        self::form('index', '<p><label><input type="radio" name="mode" value="dry" checked> Proefronde: alleen tellen</label><br><label><input type="radio" name="mode" value="write"> Echt vullen</label></p>', 'Uitvoeren');

        echo '<h2>Nummer koppelen in de winkel</h2><p>Voor een klant die er zelf niet uitkomt. Controleer eerst wie het is, bijvoorbeeld met een oude bon. De koppeling telt pas als de klant zelf inlogt met een code op dat nummer.</p>';
        self::form('link', '<p><label>Klantnummer of mailadres<br><input name="customer" required class="regular-text"></label></p><p><label>WhatsApp nummer<br><input name="phone" type="tel" required class="regular-text"></label></p>', 'Koppelen');

        echo '<h2>Laatste gebeurtenissen</h2><table class="widefat striped"><thead><tr><th>Wanneer</th><th>Wat</th><th>Klant</th><th>Medewerker</th><th>Details</th></tr></thead><tbody>';
        $names = ['order_proof' => 'Bestelnummer geprobeerd', 'account' => 'Account gemaakt', 'phone_verified' => 'Nummer bevestigd', 'phone_released' => 'Nummer losgemaakt', 'orders_linked' => 'Bestellingen gekoppeld', 'orders_left' => 'Bestellingen niet gekoppeld', 'staff_link' => 'Door de winkel gekoppeld', 'email_changed' => 'Mailadres gewijzigd', 'wa_ok' => 'Aanbiedingen via WhatsApp', 'mail_ok' => 'Aanbiedingen per mail', 'settings' => 'Instellingen'];
        foreach ($wpdb->get_results('SELECT * FROM ' . SSC_Store::t('log') . ' ORDER BY id DESC LIMIT 30') as $r) {
            $staff = $r->staff_id ? get_userdata((int) $r->staff_id) : null;
            printf('<tr><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td></tr>', esc_html(wp_date('j M H:i', (int) $r->created)), esc_html($names[$r->type] ?? $r->type), $r->user_id ? '<a href="' . esc_url(get_edit_user_link((int) $r->user_id)) . '">' . (int) $r->user_id . '</a>' : '', esc_html($staff ? $staff->display_name : ''), esc_html(trim("$r->subject $r->note")));
        }
        echo '</tbody></table>';

        do_action('ssc_admin_sections');
        echo '</div>';
    }
}
