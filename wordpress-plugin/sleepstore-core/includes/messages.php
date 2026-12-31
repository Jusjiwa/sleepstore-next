<?php
/**
 * WhatsApp voor de winkel: welke berichten er zijn, wat aan staat, aantallen en kosten (tab WhatsApp), en het blok bij een
 * bestelling in WooCommerce waarmee een medewerker een bericht of de factuur opnieuw stuurt.
 * Versturen zelf doet includes/whatsapp.php; hier komt niets langs de limieten.
 */

if (!defined('ABSPATH')) exit;

final class SSC_Messages {
    /**
     * Soort => [naam, wanneer hij gaat, tekst]. De teksten zijn gelijk aan sjablonen.md; Meta keurt ze goed, dus hier zijn ze
     * alleen te lezen. {1} en {2} vult de plugin in.
     */
    const KINDS = [
        'code' => ['Inlogcode', 'Als een klant inlogt. Altijd aan.', 'Meta bepaalt deze tekst zelf: "123456 is je verificatiecode."'],
        'phone_changed' => ['Nummer gewijzigd', 'Naar het oude nummer, voor de veiligheid. Altijd aan.', 'Het WhatsApp nummer van je account bij SleepStore is gewijzigd. Het nieuwe nummer eindigt op {1}. Heb jij dit niet gedaan? Bel dan meteen 468 000.'],
        'order_received' => ['Bestelling ontvangen', 'Een minuut na een bestelling op de nieuwe site, met hoe je betaalt.', "We hebben je bestelling {1} ontvangen. Hij is nog niet betaald.\n\nTe betalen: {2}. Zet het bestelnummer in de omschrijving van je overboeking.\n\nJe bestelling is definitief zodra je betaling binnen is."],
        'order_paid' => ['Betaling ontvangen', 'Zodra een bestelling van de nieuwe site betaald is.', 'Je betaling voor bestelling {1} is binnen. Dank je wel. We maken je bestelling klaar en sturen je een bericht zodra hij zover is.'],
        'order_ready' => ['Klaar of onderweg', 'Alleen met de hand, vanuit de bestelling.', 'Je bestelling {1} is klaar. {2} Vragen? Bel 468 000.'],
        'invoice' => ['Factuur', 'Alleen met de hand, vanuit de bestelling, met de PDF erbij.', 'Hier is je factuur van bestelling {1}. Vragen? Bel 468 000.'],
        'back_in_stock' => ['Weer op voorraad', 'Eén keer, naar wie zich voor een product aanmeldde.', "Goed nieuws: {1} is weer op voorraad. Je vroeg ons om een bericht zodra het binnen was.\n\nWe houden niets vast tot je bestelt, dus wacht niet te lang als je het graag wilt hebben."],
        'review_ask' => ['Vraag om recensie', 'Hooguit eens per jaar, een paar dagen nadat een bestelling is afgerond.', "Bevalt je aankoop bij SleepStore? Met een korte recensie help je andere mensen in Suriname kiezen. Dat duurt één minuut.\n\nLiever geen berichten? Stuur STOP of bel 468 000."],
    ];
    /** Soorten met een schakelaar. De rest hoort bij inloggen of gaat alleen met de hand. */
    const SWITCH = ['order_received', 'order_paid', 'back_in_stock', 'review_ask'];
    /** Naam, stap en hoogste waarde. Zonder bovengrens zet een typefout de bescherming uit. */
    const LIMITS = [
        'month_usd' => ['Maandlimiet voor WhatsApp berichten (dollar)', 0.01, 500],
        'day_cap' => ['Inlogcodes per dag, alles samen', 1, 3000],
        'code_hour' => ['Codes per nummer per uur', 1, 10],
        'code_day' => ['Codes per nummer per dag', 1, 20],
        'visitor_day' => ['Verschillende nummers per bezoeker per dag', 1, 50],
        'ip_hour' => ['Verschillende nummers per internetadres per uur', 1, 200],
        'months' => ['Extra bewijs vragen na zoveel maanden stilte', 1, 24],
    ];
    const STATUS = ['reserved' => 'Bezig', 'sent' => 'Verstuurd', 'delivered' => 'Aangekomen', 'read' => 'Gelezen', 'failed' => 'Niet aangekomen', 'error' => 'Niet verstuurd'];

    public static function auto(string $kind): bool {
        return match ($kind) {
            'back_in_stock' => (bool) SSC_Store::setting('stock_send'),
            'review_ask' => (bool) SSC_Store::setting('review_ask'),
            default => in_array($kind, (array) SSC_Store::setting('send'), true),
        };
    }

    /** Soorten van modules die uit staan, doen niet mee. */
    public static function kinds(): array {
        $needs = ['back_in_stock' => 'voorraadmelding', 'review_ask' => 'recensies'];
        return array_filter(self::KINDS, fn($k) => !isset($needs[$k]) || SSC_Store::enabled($needs[$k]), ARRAY_FILTER_USE_KEY);
    }

    // Tab WhatsApp

    private static function usd(float $millionths): string {
        return '$' . number_format($millionths / 1e6, 2, ',', '.');
    }

    /** Aantallen per maand en per soort. Niet verstuurd of niet aangekomen kost niets. */
    public static function stats(string $group, int $since): array {
        global $wpdb;
        // Suriname is het hele jaar UTC min 3.
        $by = $group === 'month' ? "DATE_FORMAT(DATE_ADD('1970-01-01', INTERVAL created-10800 SECOND),'%%Y-%%m')" : 'kind';
        return $wpdb->get_results($wpdb->prepare("SELECT $by k, SUM(status NOT IN ('error','reserved')) n, SUM(status IN ('delivered','read')) aan, SUM(status='read') gelezen, SUM(status IN ('error','failed')) mis, SUM(IF(status IN ('error','failed'),0,cost)) kosten
            FROM " . SSC_Store::t('message') . " WHERE channel='wa' AND created>=%d GROUP BY k ORDER BY k DESC", $since), OBJECT_K);
    }

    public static function tab(): void {
        global $wpdb;
        $mode = SSC_WhatsApp::mode();
        $month = self::stats('kind', SSC_WhatsApp::start_of('month'));
        $sum = fn(string $c) => (int) array_sum(array_column($month, $c));
        $n = $sum('n');
        $part = fn(int $x) => $n ? number_format($x, 0, ',', '.') . ' <small>' . (int) round($x / $n * 100) . '%</small>' : '0';
        $used = SSC_WhatsApp::month_usd();
        $max = (float) SSC_Store::setting('month_usd');
        if ($mode !== 'live') echo '<p class="ssc-melding">' . ($mode === 'off' ? 'WhatsApp staat nog uit. Klanten krijgen hun code per mail. Je kunt hier alvast alles instellen.' : 'Alleen proef. Er gaat niets naar WhatsApp.') . '</p>';
        echo '<dl class="ssc-tegels"><div><dt>Verstuurd deze maand</dt><dd>' . number_format($n, 0, ',', '.') . '</dd></div><div><dt>Aangekomen</dt><dd>' . $part($sum('aan')) . '</dd></div><div><dt>Gelezen</dt><dd>' . $part($sum('gelezen')) . '</dd></div>'
            . '<div><dt>Kosten deze maand</dt><dd>$' . number_format($used, 2, ',', '.') . ' <small>van $' . number_format($max, 2, ',', '.') . '</small></dd><progress aria-label="Deel van de maandlimiet" max="100" value="' . ($max > 0 ? min(100, (int) round($used / $max * 100)) : 0) . '"></progress></div></dl>';

        SSC_Module::split('Berichten', 'Zet aan wat vanzelf mag gaan. Met de hand sturen kan altijd, vanuit een bestelling in WooCommerce.');
        $names = (array) SSC_Store::setting('template_names');
        $rows = [];
        foreach (self::kinds() as $k => [$label, $when, $text]) {
            $r = $month[$k] ?? (object) ['n' => 0, 'aan' => 0, 'gelezen' => 0, 'mis' => 0, 'kosten' => 0];
            $about = '<p class="ssc-tekst">' . nl2br(esc_html(strtr($text, ['{1}' => '[1]', '{2}' => '[2]']))) . '</p><p>Meta keurt elke tekst vooraf goed, daarom staat hij hier vast. Wil je een andere tekst? Maak bij Meta een nieuw sjabloon, wacht op de goedkeuring en vul hier de naam in.</p>'
                . '<p><a href="https://business.facebook.com/wa/manage/message-templates/" target="_blank" rel="noopener">Sjablonen bij Meta openen</a></p>'
                . SSC_Module::form('template_name', '<input type="hidden" name="kind" value="' . $k . '"><label>Naam van het sjabloon bij Meta <input type="text" name="name" pattern="[a-z0-9_]{1,100}" title="Kleine letters, cijfers en lage streepjes" value="' . esc_attr($names[$k] ?? '') . '" placeholder="' . esc_attr(SSC_WhatsApp::template_name($k, false)) . '"></label>', 'Opslaan', true);
            $rows[] = [
                ['html' => '<strong>' . esc_html($label) . '</strong><p>' . esc_html($when) . '</p>'],
                in_array($k, self::SWITCH, true) ? ['html' => '<input type="checkbox" class="ssc-schakel" role="switch" form="ssc-berichten" name="send[]" value="' . $k . '" aria-label="' . esc_attr("$label vanzelf sturen") . '"' . checked(self::auto($k), true, false) . '>'] : '',
                $r->n, $r->aan, $r->gelezen, $r->mis, self::usd((float) $r->kosten),
                ['html' => SSC_Module::popup('Tekst', $label, $about)],
            ];
        }
        SSC_Module::table(['Bericht', 'Vanzelf', 'Verstuurd', 'Aangekomen', 'Gelezen', 'Mislukt', 'Kosten', ''], $rows);
        echo str_replace('<form ', '<form id="ssc-berichten" ', SSC_Module::form('message_switch', '', 'Opslaan', true));

        SSC_Module::split('Per maand');
        $months = self::stats('month', time() - 365 * DAY_IN_SECONDS);
        SSC_Module::table(['Maand', 'Verstuurd', 'Aangekomen', 'Gelezen', 'Mislukt', 'Kosten'], array_map(fn($r) => [SSC_Module::month($r->k), $r->n, $r->aan, $r->gelezen, $r->mis, self::usd((float) $r->kosten)], array_values($months)), 'Er is nog niets verstuurd.');
        $mail = (int) $wpdb->get_var($wpdb->prepare('SELECT COUNT(*) FROM ' . SSC_Store::t('message') . " WHERE channel='mail' AND status<>'error' AND created>=%d", SSC_WhatsApp::start_of('month')));
        echo '<p>De kosten zijn een berekening; de rekening van Meta is leidend. Wie leesbevestigingen uit heeft staan, telt niet mee bij gelezen. Per mail gingen er deze maand ' . $mail . ' inlogcodes uit.</p>';

        $bad = $wpdb->get_results($wpdb->prepare('SELECT * FROM ' . SSC_Store::t('message') . " WHERE status IN ('error','failed') AND created>%d ORDER BY id DESC LIMIT 20", time() - WEEK_IN_SECONDS));
        if ($bad) {
            SSC_Module::split('Niet aangekomen, laatste 7 dagen');
            SSC_Module::table(['Wanneer', 'Bericht', 'Naar', 'Reden'], array_map(fn($r) => [SSC_Module::date((int) $r->created), self::KINDS[$r->kind][0] ?? $r->kind, $r->channel === 'wa' ? SSC_Phone::display($r->target) : $r->target, $r->error ? "Fout $r->error van Meta" : ($r->channel === 'wa' ? 'Geen antwoord van Meta' : 'De mail kon niet weg')], $bad));
        }
        SSC_Module::split('Limieten', 'Beschermt tegen misbruik en een hoge rekening.');
        $html = '';
        foreach (self::LIMITS as $k => [$label, $step, $max]) $html .= '<label class="naast">' . esc_html($label) . ' <input name="' . $k . '" type="number" min="' . ($step < 1 ? 0 : 1) . '" max="' . $max . '" step="' . $step . '" value="' . esc_attr((string) SSC_Store::setting($k)) . '"></label>';
        echo SSC_Module::form('limits', $html, 'Opslaan', true);
    }

    public static function save_switch(array $in): string {
        $on = array_intersect(self::SWITCH, array_filter((array) ($in['send'] ?? []), 'is_string'));
        $kinds = self::kinds();
        // order_ready staat er niet bij: die gaat alleen met de hand.
        $save = ['send' => array_values(array_intersect(['order_received', 'order_paid'], $on))];
        if (isset($kinds['back_in_stock'])) $save['stock_send'] = in_array('back_in_stock', $on, true);
        if (isset($kinds['review_ask'])) $save['review_ask'] = in_array('review_ask', $on, true);
        SSC_Store::save($save);
        SSC_Store::log('settings', '', 0, 'WhatsApp berichten: ' . (implode(', ', array_map(fn($k) => self::KINDS[$k][0], $on)) ?: 'alles uit'), get_current_user_id());
        return 'Opgeslagen.';
    }

    public static function save_name(array $in): string {
        $kind = SSC_Module::text($in['kind'] ?? '', 20);
        $name = SSC_Module::text($in['name'] ?? '', 200);
        if (!isset(self::KINDS[$kind])) throw new SSC_Error('ssc_kind', 'Ververs de pagina en probeer het opnieuw.');
        if ($name !== '' && !preg_match('/^[a-z0-9_]{1,100}$/D', $name)) throw new SSC_Error('ssc_name', 'Gebruik alleen kleine letters, cijfers en lage streepjes, precies zoals bij Meta.');
        $names = array_filter([$kind => $name] + (array) SSC_Store::setting('template_names'));
        SSC_Store::save(['template_names' => $names]);
        SSC_Store::log('settings', '', 0, "Sjabloon " . self::KINDS[$kind][0] . ': ' . ($name ?: 'standaard'), get_current_user_id());
        return $name === '' ? 'Opgeslagen. De standaard naam wordt weer gebruikt.' : "Opgeslagen. $name wordt vanaf nu gebruikt.";
    }

    public static function save_limits(array $in): string {
        $save = $diff = [];
        foreach (self::LIMITS as $key => [$label, $step, $max]) {
            $v = str_replace(',', '.', (string) (is_scalar($in[$key] ?? null) ? $in[$key] : ''));
            if (!is_numeric($v) || $v < 0) throw new SSC_Error('ssc_field', 'Vul bij elke limiet een getal in.');
            // Nul codes zou iedereen buitensluiten, ook per mail. Alleen de maandlimiet mag op nul.
            if ($step >= 1 && $v < 1) throw new SSC_Error('ssc_field', "Vul minstens 1 in bij: $label.");
            if ($v > $max) throw new SSC_Error('ssc_field', "Vul hooguit $max in bij: $label.");
            $save[$key] = $step < 1 ? round((float) $v, 2) : (int) $v;
            if ((float) $save[$key] !== (float) SSC_Store::setting($key)) $diff[] = [$label, SSC_Store::setting($key), $save[$key]];
        }
        SSC_Store::save($save);
        foreach ($diff as [$label, $old, $new]) SSC_Store::log('settings', '', 0, "$label: $old naar $new", get_current_user_id());
        return 'Opgeslagen.';
    }

    // Bij een bestelling in WooCommerce

    /** Wat er nu met de hand gestuurd kan worden: soort => knoptekst. */
    public static function choices(WC_Order $o): array {
        $site = (bool) $o->get_meta('_ssh_source'); // de knop in deze berichten opent de bestelling op de nieuwe site
        $list = [];
        if ($site && $o->has_status(['pending', 'on-hold'])) $list['order_received'] = 'Hoe je betaalt';
        if ($site && $o->is_paid() && $o->get_date_paid()) $list['order_paid'] = 'Betaling ontvangen';
        if (SSC_WhatsApp::fulfilment($o) !== '' && !$o->has_status(['cancelled', 'refunded', 'failed', 'trash', 'checkout-draft'])) $list['order_ready'] = 'Klaar of onderweg';
        if (function_exists('wcpdf_get_document') && $o->is_paid()) $list['invoice'] = 'Factuur als PDF';
        if (SSC_Store::enabled('recensies') && $o->has_status('completed')) $list['review_ask'] = 'Vraag om recensie';
        return $list;
    }

    private static function phone(WC_Order $o): string {
        $p = SSC_Phone::normalize((string) $o->get_billing_phone());
        return $p && $p['whatsapp'] ? $p['digits'] : '';
    }

    /** Hoort dit nummer aantoonbaar bij de klant van deze bestelling? */
    private static function confirmed(WC_Order $o, string $phone): bool {
        $c = $o->get_customer_id() ? SSC_Store::customer((int) $o->get_customer_id()) : null;
        return $c && $c->phone_at && $c->phone === $phone;
    }

    /** De factuur wordt bij elke keer versturen opnieuw gemaakt uit de bestelling zoals hij nu is. */
    private static function pdf(WC_Order $o): array {
        $doc = function_exists('wcpdf_get_document') ? wcpdf_get_document('invoice', $o, true) : null;
        $pdf = $doc ? (string) $doc->get_pdf() : '';
        if (!str_starts_with($pdf, '%PDF')) throw new SSC_Error('ssc_no_pdf', 'De factuur kon niet worden gemaakt.');
        return ['name' => sanitize_file_name($doc->get_filename()), 'data' => $pdf];
    }

    public static function send(array $in): string {
        $o = wc_get_order(absint($in['order'] ?? 0));
        $kind = SSC_Module::text($in['kind'] ?? '', 20);
        $key = SSC_Module::text($in['key'] ?? '', 36);
        if (!$o instanceof WC_Order || !isset(self::choices($o)[$kind]) || !wp_is_uuid($key)) throw new SSC_Error('ssc_kind', 'Dit bericht past niet meer bij deze bestelling. Ververs de pagina.');
        if (SSC_WhatsApp::mode() === 'off') throw new SSC_Error('ssc_off', 'WhatsApp versturen staat nog uit.');
        $phone = self::phone($o);
        if ($phone === '' || !SSC_WhatsApp::allowed_country($phone)) throw new SSC_Error('ssc_phone', 'Naar dit telefoonnummer kunnen we geen WhatsApp sturen.');
        $user = (int) $o->get_customer_id();
        $doc = null;
        if ($kind === 'invoice') {
            // Op de factuur staan naam en adres. Een typefout in het nummer mag die niet bij een vreemde brengen.
            if (!self::confirmed($o, $phone) && ($in['sure'] ?? '') !== $phone) throw new SSC_Error('ssc_sure', 'Kijk eerst het nummer op de bestelling na met de klant en vink dat aan. Op de factuur staan naam en adres.');
            $doc = self::pdf($o);
        }
        if ($kind === 'review_ask' && (!self::confirmed($o, $phone) || !SSC_Store::customer($user)->wa_ok)) throw new SSC_Error('ssc_consent', 'Deze klant gaf geen toestemming voor dit soort berichten. Je kunt het wel zelf vragen, met de knop Open WhatsApp.');
        [$params, $button] = self::content($o, $kind);
        // Eén sleutel per geopend venster: dubbel klikken geeft één bericht, opnieuw openen een nieuw.
        $result = SSC_WhatsApp::deliver($phone, $kind, $params, $button, "$kind:{$o->get_id()}:" . str_replace('-', '', $key), $doc);
        if ($result === 'sent') {
            if ($kind === 'review_ask') update_user_meta($user, '_ssc_review_asked', time());
            SSC_Store::log('staff_message', '#' . $o->get_order_number(), $user, self::KINDS[$kind][0], get_current_user_id());
            return 'Verstuurd via WhatsApp: ' . self::KINDS[$kind][0] . '.';
        }
        throw new SSC_Error('ssc_send', match ($result) {
            'retry' => 'WhatsApp gaf geen antwoord. Probeer het zo nog eens.',
            'failed' => 'WhatsApp weigerde dit bericht. De reden staat op de tab WhatsApp.',
            default => 'Niet verstuurd: het is al weg, de maandlimiet is bereikt, of dit nummer mag op deze omgeving niets krijgen.',
        });
    }

    private static function content(WC_Order $o, string $kind): array {
        if ($kind === 'invoice') return [[SSC_WhatsApp::param((string) $o->get_order_number(), 20)], null];
        return $kind === 'review_ask' ? [[], null] : SSC_WhatsApp::order_params($o, $kind);
    }

    /** Link die WhatsApp opent met de tekst al ingevuld. Werkt ook als versturen via Meta uit staat. */
    private static function by_hand(WC_Order $o, string $kind, string $phone): string {
        [$params, $button] = self::content($o, $kind);
        $text = strtr(self::KINDS[$kind][2], ['{1}' => $params[0] ?? '', '{2}' => $params[1] ?? '']);
        if ($kind === 'review_ask') $text = explode("\n\n", $text)[0] . rtrim("\n\n" . SSC_Store::setting('review_url'));
        elseif ($button !== null) $text .= "\n\n" . SleepStore_Core::site_url() . '/bestelling/' . $button;
        return 'https://wa.me/' . $phone . '?text=' . rawurlencode($text);
    }

    public static function history(WC_Order $o): array {
        global $wpdb;
        $where = [];
        foreach (array_keys(self::KINDS) as $k) $where[] = $wpdb->prepare('dedupe=%s OR dedupe LIKE %s', "$k:{$o->get_id()}", $wpdb->esc_like("$k:{$o->get_id()}:") . '%');
        return $wpdb->get_results('SELECT * FROM ' . SSC_Store::t('message') . ' WHERE ' . implode(' OR ', $where) . ' ORDER BY id DESC LIMIT 20');
    }

    public static function box($post): void {
        $o = $post instanceof WC_Order ? $post : wc_get_order($post->ID ?? 0);
        if (!$o instanceof WC_Order) return;
        $phone = self::phone($o);
        $sent = self::history($o);
        if ($sent) {
            echo '<ul class="ssc-verstuurd">';
            foreach ($sent as $m) echo '<li><strong>' . esc_html(self::KINDS[$m->kind][0] ?? $m->kind) . '</strong> <span>' . esc_html((self::STATUS[$m->status] ?? $m->status) . ', ' . SSC_Module::date((int) $m->created)) . '</span></li>';
            echo '</ul>';
        } else echo '<p>Nog geen berichten over deze bestelling.</p>';
        $choices = self::choices($o);
        if ($phone === '') echo '<p>Het telefoonnummer van deze bestelling is geen mobiel nummer dat we herkennen.</p>';
        elseif ($choices) {
            $off = SSC_WhatsApp::mode() === 'off';
            $popups = '';
            echo '<p>Sturen naar ' . esc_html(SSC_Phone::display($phone)) . (self::confirmed($o, $phone) ? ', bevestigd' : ', niet bevestigd') . '</p><div class="ssc-stuur">';
            foreach ($choices as $k => $label) {
                if ($off && $k === 'invoice') continue; // een PDF kan niet mee in een link
                $html = '<p class="ssc-tekst">' . nl2br(esc_html(strtr(self::KINDS[$k][2], ['{1}' => self::content($o, $k)[0][0] ?? '', '{2}' => self::content($o, $k)[0][1] ?? '']))) . '</p>';
                if (!$off) $html .= SSC_Module::form('message_send', '<input type="hidden" name="order" value="' . $o->get_id() . '"><input type="hidden" name="kind" value="' . $k . '"><input type="hidden" name="key" value="' . esc_attr(wp_generate_uuid4()) . '">'
                    . ($k === 'invoice' && !self::confirmed($o, $phone) ? '<label><input type="checkbox" name="sure" value="' . $phone . '" required> Ik heb het nummer ' . esc_html(SSC_Phone::display($phone)) . ' nagekeken met de klant. Op de factuur staan naam en adres.</label>' : ''), 'Versturen', true);
                if ($k !== 'invoice') $html .= '<p><a href="' . esc_attr(self::by_hand($o, $k, $phone)) . '" target="_blank" rel="noopener">Open WhatsApp</a> en stuur het zelf, vanaf je eigen nummer.</p>';
                [$button, $pop] = SSC_Module::popup_parts($label, $label, $html, 'button');
                echo $button;
                $popups .= $pop;
            }
            echo '</div>';
            // De pagina van een bestelling is zelf één groot formulier; formulieren daarbinnen mogen niet.
            add_action('admin_footer', fn() => print('<div class="ssc">' . $popups . '</div>'));
        }
    }

    public static function hooks(): void {
        add_filter('ssc_defaults', fn($d) => $d + ['template_names' => [], 'stock_send' => true, 'review_url' => '']);
        add_action('ssc_tab_whatsapp', function () {
            echo '<section class="ssc-paneel">';
            self::tab();
            echo '</section>';
        });
        foreach (['message_switch' => 'save_switch', 'template_name' => 'save_name', 'limits' => 'save_limits', 'message_send' => 'send'] as $name => $fn) SSC_Module::action($name, [self::class, $fn]);
        add_action('add_meta_boxes', function ($screen) {
            if (!function_exists('wc_get_page_screen_id') || !in_array($screen, ['shop_order', wc_get_page_screen_id('shop-order')], true) || !current_user_can(SSC_Admin::CAP)) return;
            add_meta_box('ssc_messages', 'WhatsApp naar de klant', [self::class, 'box'], $screen, 'side', 'default');
            SSC_Admin::style();
        });
    }
}
