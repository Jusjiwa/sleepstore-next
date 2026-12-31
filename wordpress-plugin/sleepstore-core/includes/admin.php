<?php
/**
 * Het SleepStore scherm: één menuknop met tabs, zoals de instellingen van WooCommerce. Alleen wat bij de losse site hoort
 * (inloggen, punten, koersen, berichten); bestellingen, producten en klantgegevens blijven in WooCommerce.
 * Modules voegen een schakelaar toe met het filter ssc_modules (naam => label) en een blok op een tab met SSC_Module::section.
 */

if (!defined('ABSPATH')) exit;

final class SSC_Admin {
    const CAP = 'manage_woocommerce';
    const PAGE = 'sleepstore-core';
    const TABS = ['overzicht' => 'Overzicht', 'klanten' => 'Klanten', 'punten' => 'Spaarpunten', 'voorraad' => 'Weer op voorraad', 'recensies' => 'Recensies', 'zoeken' => 'Zoekwoorden', 'koersen' => 'Koersen', 'whatsapp' => 'WhatsApp', 'instellingen' => 'Instellingen'];
    const LOG = [
        'staff_link' => 'Nummer gekoppeld, wacht op code', 'staff_unlink' => 'Nummer losgemaakt', 'staff_unlink_oud' => 'Nummer was losgemaakt, nu weer gekoppeld', 'staff_mail' => 'Mailadres aangepast',
        'staff_order' => 'Bestelling verplaatst', 'staff_logout' => 'Overal uitgelogd', 'staff_unblock' => 'Blokkade gewist', 'staff_merge' => 'Accounts samengevoegd', 'account' => 'Account gemaakt',
        'phone_verified' => 'Nummer bevestigd', 'phone_released' => 'Nummer ging naar een ander account', 'orders_linked' => 'Bestellingen gekoppeld', 'orders_left' => 'Bestellingen niet gekoppeld',
        'order_proof' => 'Bestelnummer geprobeerd', 'email_changed' => 'Mailadres gewijzigd', 'wa_ok' => 'Aanbiedingen via WhatsApp', 'mail_ok' => 'Aanbiedingen per mail', 'settings' => 'Instellingen', 'rate' => 'Koers aangepast', 'error' => 'Fout in SleepStore',
    ];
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
        add_action('admin_menu', fn() => add_menu_page('SleepStore', 'SleepStore', self::CAP, self::PAGE, [self::class, 'page'], 'dashicons-store', 56));
        add_action('admin_enqueue_scripts', function ($hook) {
            if ($hook === 'toplevel_page_' . self::PAGE) wp_enqueue_style('sleepstore', plugins_url('assets/admin.css', __DIR__), [], (string) filemtime(dirname(__DIR__) . '/assets/admin.css'));
        });
        add_action('ssc_tab_overzicht', fn() => self::overview());
        add_action('ssc_tab_whatsapp', fn() => self::whatsapp());
        add_action('ssc_tab_instellingen', fn() => self::settings());
        add_action('ssc_tab_instellingen', fn() => self::events(), 99);
        foreach (['settings', 'index'] as $a) add_action("admin_post_ssc_$a", fn() => self::handle($a));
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
        wp_safe_redirect(wp_get_referer() ?: self::url('overzicht'));
        exit;
    }

    private static function do_settings(array $in): string {
        // Elke tab heeft een eigen formulier; sla alleen op wat daarop staat.
        $save = [];
        if (($in['part'] ?? '') === 'messages') {
            $save['send'] = array_values(array_intersect(array_keys(self::MESSAGES), (array) ($in['send'] ?? [])));
            foreach (self::LIMITS as $key => [, $step]) {
                $v = str_replace(',', '.', (string) ($in[$key] ?? ''));
                if (!is_numeric($v) || $v < 0) throw new SSC_Error('ssc_field', 'Vul bij elke limiet een getal in.');
                $save[$key] = $step < 1 ? round((float) $v, 2) : (int) $v;
            }
        } elseif (($in['part'] ?? '') === 'modules') {
            foreach (array_keys(self::modules()) as $m) $save['modules'][$m] = !empty($in['modules'][$m]);
        } else {
            throw new SSC_Error('ssc_field', 'Ververs de pagina en probeer het opnieuw.');
        }
        SSC_Store::save($save);
        SSC_Store::log('settings', '', 0, 'instellingen gewijzigd', get_current_user_id());
        return 'Instellingen opgeslagen.';
    }

    private static function do_index(array $in): string {
        $write = ($in['mode'] ?? '') === 'write';
        $n = SSC_Store::backfill($write);
        $line = fn(string $what, array $c) => "$what: {$c['totaal']} met een nummer, waarvan {$c['mobiel']} mobiel, {$c['vast']} vast en {$c['onduidelijk']} onduidelijk; {$c['gedeeld']} nummers komen vaker voor.";
        return ($write ? 'Nummers ingelezen. ' : 'Proefronde, er is niets gewijzigd. ') . $line('Accounts', $n['user']) . ' ' . $line('Bestellingen', $n['order']);
    }

    private static function modules(): array {
        return ['login' => 'Inloggen met een code via WhatsApp of mail'] + (array) apply_filters('ssc_modules', []);
    }

    // Werkt alles? Hooguit eens per 5 minuten opslaan, want de site vraagt vaak iets op.

    public static function seen(string $who): void {
        if (time() - (int) get_option("ssc_seen_$who") > 5 * MINUTE_IN_SECONDS) update_option("ssc_seen_$who", time(), true);
    }

    /** Onverwachte fout in een verzoek van de site of de kassa. Alleen de plek, nooit gegevens. */
    public static function failed(string $where): void {
        if (get_transient('ssc_err_' . md5($where))) return;
        set_transient('ssc_err_' . md5($where), 1, 5 * MINUTE_IN_SECONDS);
        SSC_Store::log('error', $where);
    }

    /** Problemen eerst, daarna wat de modules melden. Elke regel: [titel, uitleg, knop, adres]. */
    public static function attention(): array {
        global $wpdb;
        $week = time() - WEEK_IN_SECONDS;
        $list = [];
        $site = (int) get_option('ssc_seen_site');
        if ($site && $site < time() - DAY_IN_SECONDS) $list[] = ['De nieuwe site heeft al ' . SSC_Module::ago($site) . ' geen contact gehad', 'Inloggen, punten en bestellen kunnen stilliggen. Kijk of de site bereikbaar is.', 'Gebeurtenissen', self::url('instellingen')];
        $n = (int) $wpdb->get_var($wpdb->prepare('SELECT COUNT(*) FROM ' . SSC_Store::t('log') . " WHERE type='error' AND created>%d", $week));
        if ($n) $list[] = [$n === 1 ? 'Er was 1 onverwachte fout deze week' : "Er waren $n onverwachte fouten deze week", 'Bij een verzoek van de site of de kassa. De plek staat bij de gebeurtenissen.', 'Bekijken', self::url('instellingen')];
        $m = $wpdb->get_row($wpdb->prepare("SELECT SUM(channel='wa') wa, SUM(channel<>'wa') mail FROM " . SSC_Store::t('message') . " WHERE status IN ('error','failed') AND created>%d", $week));
        if ($m->wa) $list[] = [$m->wa == 1 ? '1 WhatsApp bericht kwam niet aan' : "{$m->wa} WhatsApp berichten kwamen niet aan", 'In de afgelopen 7 dagen.', 'Bekijken', self::url('whatsapp')];
        if ($m->mail) $list[] = [$m->mail == 1 ? '1 mail met een inlogcode kon niet weg' : "{$m->mail} mails met een inlogcode konden niet weg", 'In de afgelopen 7 dagen. Kijk de instellingen van de mail na.', 'Bekijken', self::url('whatsapp')];
        if (SSC_WhatsApp::mode() === 'live' && SSC_WhatsApp::month_usd() >= 0.8 * (float) SSC_Store::setting('month_usd')) $list[] = ['De maandlimiet van WhatsApp is bijna bereikt', 'Daarna krijgen klanten hun code per mail.', 'Limiet aanpassen', self::url('whatsapp')];
        // Punten bijwerken en berichten versturen lopen als achtergrondtaak van WooCommerce.
        $daily = (int) get_option('ssc_seen_dagtaak');
        if ($daily && $daily < time() - 2 * DAY_IN_SECONDS) $list[] = ['De dagelijkse controle draait niet', 'Die kijkt elke nacht of alle punten kloppen. WordPress voert dan geen achtergrondtaken uit. Laatste keer: ' . SSC_Module::day($daily) . '.', 'Bekijken', admin_url('admin.php?page=wc-status')];
        $jobs = function_exists('as_get_scheduled_actions') ? count(as_get_scheduled_actions(['group' => 'sleepstore-core', 'status' => 'failed', 'date' => gmdate('Y-m-d H:i:s', $week), 'date_compare' => '>=', 'per_page' => 50], 'ids')) : 0;
        if ($jobs) $list[] = [$jobs === 1 ? '1 achtergrondtaak is mislukt' : "$jobs achtergrondtaken zijn mislukt", 'Bijvoorbeeld punten bijwerken of een bericht versturen.', 'Bekijken', admin_url('admin.php?page=wc-status&tab=action-scheduler&status=failed&s=ssc_')];
        if (SSC_Store::enabled('login') && !get_option('ssc_backfill')) $list[] = ['De nummers van bestaande klanten zijn nog niet ingelezen', 'Tot dan gaat inloggen alleen per mail.', 'Inlezen', self::url('instellingen')];
        return array_merge($list, (array) apply_filters('ssc_todo', []));
    }

    public static function url(string $tab, array $q = []): string {
        return add_query_arg(['page' => self::PAGE, 'tab' => $tab] + $q, admin_url('admin.php'));
    }

    public static function page(): void {
        // Een tab staat er alleen als er iets op staat: een uitgezet onderdeel is ook hier weg.
        $tabs = array_filter(self::TABS, fn($t) => has_action("ssc_tab_$t"), ARRAY_FILTER_USE_KEY);
        $tab = sanitize_key($_GET['tab'] ?? '');
        if (!isset($tabs[$tab])) $tab = 'overzicht';
        echo '<div class="wrap ssc"><header><img src="' . esc_url(plugins_url('assets/logo.png', __DIR__)) . '" alt="SleepStore" width="144" height="36"><nav aria-label="SleepStore">';
        foreach ($tabs as $t => $label) echo '<a href="' . esc_url(self::url($t)) . '"' . ($t === $tab ? ' aria-current="page"' : '') . '>' . esc_html($label) . '</a>';
        // WordPress zet meldingen onder deze lijn.
        echo '</nav></header><main><hr class="wp-header-end">';
        $key = 'ssc_note_' . get_current_user_id();
        if ($note = get_transient($key)) {
            delete_transient($key);
            echo '<div class="notice notice-info"><p>' . esc_html($note) . '</p></div>';
        }
        if ($tab !== 'overzicht') echo '<h1>' . esc_html($tabs[$tab]) . '</h1>';
        do_action("ssc_tab_$tab");
        echo '</main></div>';
    }

    private static function overview(): void {
        global $wpdb;
        $hour = (int) wp_date('G');
        $name = wp_get_current_user()->first_name ?: wp_get_current_user()->display_name;
        echo '<h1>' . ($hour < 12 ? 'Goedemorgen ' : ($hour < 18 ? 'Goedemiddag ' : 'Goedenavond ')) . esc_html($name) . '</h1>';
        if (SSC_Store::enabled('klanten')) SSC_Help::searchbox('');

        echo '<div class="ssc-twee"><div><h2>Dit vraagt je aandacht</h2>';
        $todo = self::attention();
        if (!$todo) echo '<p class="leeg">Alles werkt. Er is nu niets te doen.</p>';
        else {
            echo '<ul class="ssc-todo">';
            foreach ($todo as [$title, $text, $button, $url]) echo '<li><div><strong>' . esc_html($title) . '</strong><p>' . esc_html($text) . '</p></div><a class="button" href="' . esc_url($url) . '">' . esc_html($button) . '</a></li>';
            echo '</ul>';
        }
        echo '<h2>Laatst aangepast door medewerkers</h2>';
        self::log($wpdb->get_results('SELECT * FROM ' . SSC_Store::t('log') . ' WHERE staff_id>0 ORDER BY id DESC LIMIT 8'));
        echo '</div><aside>';

        if (class_exists('SSC_Rates') && SSC_Store::enabled('koersen') && ($r = SSC_Rates::current())) {
            echo '<section><div class="ssc-kop"><h2>Koersen</h2><a href="' . esc_url(self::url('koersen')) . '">Aanpassen</a></div><dl class="ssc-lijst">';
            foreach (['srd' => '1 dollar in SRD', 'eur' => '1 dollar in euro'] as $k => $label) echo '<div><dt>' . $label . '</dt><dd><strong>' . esc_html(str_replace('.', ',', SSC_Rates::decimal($r[$k]))) . '</strong></dd></div>';
            echo '</dl></section>';
        }
        $used = SSC_WhatsApp::month_usd();
        $max = (float) SSC_Store::setting('month_usd');
        echo '<section><h2>WhatsApp deze maand</h2><p><strong>$' . number_format($used, 2, ',', '.') . '</strong> van $' . number_format($max, 2, ',', '.') . ' gebruikt</p><progress max="100" value="' . ($max > 0 ? min(100, (int) round($used / $max * 100)) : 0) . '"></progress></section>';
        $tag = fn(bool $ok, string $text) => '<span class="ssc-tag' . ($ok ? ' ok' : '') . '">' . $text . '</span>';
        echo '<section><h2>Verbindingen</h2><dl class="ssc-lijst">';
        $contact = function (string $who) use ($tag): string {
            $at = (int) get_option("ssc_seen_$who");
            if (!$at) return $tag(false, 'Nog geen contact');
            return $at > time() - HOUR_IN_SECONDS ? $tag(true, 'Werkt') : $tag(false, 'Laatst ' . SSC_Module::ago($at) . ' geleden');
        };
        $ready = defined('SLEEPSTORE_CORE_SECRET') && strlen((string) SLEEPSTORE_CORE_SECRET) >= 32;
        echo '<div><dt>Nieuwe site</dt><dd>' . ($ready ? $contact('site') : $tag(false, 'Niet ingesteld')) . '</dd></div>';
        echo '<div><dt>Kassa</dt><dd>' . (SSC_Store::enabled('kassa') ? $contact('kassa') : $tag(false, 'Uit')) . '</dd></div>';
        $mode = SSC_WhatsApp::mode();
        echo '<div><dt>WhatsApp</dt><dd>' . $tag($mode === 'live', ['live' => 'Aan', 'fake' => 'Alleen proef', 'off' => 'Uit'][$mode]) . '</dd></div></dl></section></aside></div>';
    }

    private static function whatsapp(): void {
        global $wpdb;
        $mode = ['live' => 'Aan. Berichten gaan echt naar klanten.', 'fake' => 'Alleen proef. Er gaat niets naar WhatsApp.', 'off' => 'Uit. Klanten krijgen hun code per mail.'][SSC_WhatsApp::mode()];
        echo '<p>' . esc_html($mode) . '</p><h2>Verstuurd deze maand</h2>';
        $labels = ['code' => 'Inlogcode', 'order_received' => 'Bestelling ontvangen', 'order_paid' => 'Betaling ontvangen', 'order_ready' => 'Klaar of onderweg', 'phone_changed' => 'Nummer gewijzigd', 'back_in_stock' => 'Weer op voorraad', 'review_ask' => 'Vraag om recensie'];
        SSC_Module::table(['Bericht', 'Via', 'Aantal', 'Niet aangekomen', 'Kosten'], array_map(fn($r) => [$labels[$r->kind] ?? $r->kind, $r->channel === 'wa' ? 'WhatsApp' : 'Mail', $r->aantal, $r->mislukt, '$' . number_format($r->kosten / 1e6, 2, ',', '.')], SSC_WhatsApp::month_report()), 'Deze maand is er nog niets verstuurd.');
        echo '<p>Samen $' . number_format(SSC_WhatsApp::month_usd(), 2, ',', '.') . ' van maximaal $' . number_format((float) SSC_Store::setting('month_usd'), 2, ',', '.') . '. Dit is een berekening, de rekening van Meta is leidend.</p>';

        $bad = $wpdb->get_results($wpdb->prepare('SELECT * FROM ' . SSC_Store::t('message') . " WHERE status IN ('error','failed') AND created>%d ORDER BY id DESC LIMIT 20", time() - WEEK_IN_SECONDS));
        if ($bad) {
            echo '<h2>Niet aangekomen, laatste 7 dagen</h2>';
            SSC_Module::table(['Wanneer', 'Bericht', 'Naar', 'Reden'], array_map(fn($r) => [SSC_Module::date((int) $r->created), $labels[$r->kind] ?? $r->kind, $r->channel === 'wa' ? SSC_Phone::display($r->target) : $r->target, $r->error ? "Fout $r->error van Meta" : ($r->channel === 'wa' ? 'Geen antwoord van Meta' : 'De mail kon niet weg')], $bad));
        }

        $html = '<input type="hidden" name="part" value="messages"><h2>Berichten over bestellingen</h2>';
        foreach (self::MESSAGES as $k => $label) $html .= self::box('send[]', $k, $label, in_array($k, (array) SSC_Store::setting('send'), true));
        $html .= '<h2>Limieten</h2>';
        foreach (self::LIMITS as $k => [$label, $step]) $html .= '<label class="naast">' . esc_html($label) . ' <input name="' . $k . '" type="number" min="0" step="' . $step . '" value="' . esc_attr((string) SSC_Store::setting($k)) . '"></label>';
        echo SSC_Module::form('settings', $html, 'Opslaan', true);
    }

    private static function box(string $name, string $value, string $label, bool $on): string {
        return '<label><input type="checkbox" name="' . esc_attr($name) . '" value="' . esc_attr($value) . '"' . checked($on, true, false) . '> ' . esc_html($label) . '</label>';
    }

    private static function settings(): void {
        global $wpdb;
        $html = '<input type="hidden" name="part" value="modules">';
        foreach (self::modules() as $m => $label) $html .= self::box("modules[$m]", '1', $label, SSC_Store::enabled($m));
        echo '<h2>Onderdelen aan of uit</h2>' . SSC_Module::form('settings', $html, 'Opslaan', true);

        $filled = (int) get_option('ssc_backfill');
        echo '<h2>Nummers van bestaande klanten</h2><p>SleepStore zet elk nummer in één schrijfwijze in een eigen lijst. Het nummer bij de klant en de bestelling blijft precies zoals het is.</p><p>'
            . ($filled ? 'Laatst ingelezen op ' . SSC_Module::date($filled) . '.' : 'Nog niet ingelezen. Tot dan gaat inloggen alleen per mail, anders worden bestaande klanten niet herkend.') . '</p>';
        echo SSC_Module::form('index', '<label><input type="radio" name="mode" value="dry" checked> Proefronde: alleen tellen</label><label><input type="radio" name="mode" value="write"> Echt inlezen</label>', 'Uitvoeren');
    }

    private static function events(): void {
        global $wpdb;
        echo '<h2>Laatste gebeurtenissen</h2>';
        self::log($wpdb->get_results('SELECT * FROM ' . SSC_Store::t('log') . ' ORDER BY id DESC LIMIT 30'));
    }

    public static function log(array $rows, bool $customer = true): void {
        $who = fn($id) => $id ? (get_userdata((int) $id)->display_name ?? "medewerker $id") : '';
        SSC_Module::table(['Wanneer', 'Wat', ...($customer ? ['Klant'] : []), 'Details', 'Door'], array_map(fn($r) => [
            SSC_Module::date((int) $r->created), self::LOG[$r->type] ?? $r->type,
            ...($customer ? [$r->user_id ? (SSC_Store::enabled('klanten') ? SSC_Help::customer_link((int) $r->user_id) : (int) $r->user_id) : ''] : []),
            trim("$r->subject $r->note"), $who($r->staff_id),
        ], $rows), 'Nog niets.');
    }
}
