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
        'phone_changed' => ['Nummer gewijzigd', 'Naar het oude nummer, voor de veiligheid. Altijd aan.', 'De gegevens van je klantaccount bij SleepStore zijn bijgewerkt. Berichten over je bestellingen gaan vanaf nu naar het telefoonnummer dat eindigt op {1}. Heb jij dit niet gedaan? Bel dan meteen 468 000.'],
        'order_received' => ['Bestelling ontvangen', 'Alleen met de hand, vanuit de bestelling, met hoe je betaalt.', "We hebben je bestelling {1} ontvangen. Hij is nog niet betaald.\n\nTe betalen: {2}. Zet het bestelnummer in de omschrijving van je overboeking.\n\nJe bestelling is definitief zodra je betaling binnen is."],
        'order_paid' => ['Betaling ontvangen', 'Zodra een bestelling van de nieuwe site op In behandeling komt.', "Je betaling voor bestelling {1} is binnen. Dank je wel.\n\n{2} Vragen? Bel 468 000."],
        'order_ready' => ['Klaar of onderweg', 'Alleen met de hand, vanuit de bestelling.', 'Je bestelling {1} is klaar. {2} Vragen? Bel 468 000.'],
        'invoice' => ['Factuur', 'Alleen met de hand, vanuit de bestelling, met de PDF erbij.', 'Hier is je factuur van bestelling {1}. Vragen? Bel 468 000.'],
        'receipt' => ['Kassabon', 'Alleen met de hand, voor een aankoop in de winkel, met de PDF erbij.', 'Hier is de bon van je aankoop {1} bij SleepStore. Vragen? Bel 468 000.'],
        'payment_reminder' => ['Herinnering betaalbewijs', 'Een dag voor een onbetaalde bestelling vervalt.', "We hebben nog geen betaalbewijs voor je bestelling {1}. Zonder betaalbewijs vervalt hij op {2}.\n\nHeb je betaald? Open dan je bestelling en stuur je betaalbewijs."],
        'order_soldout' => ['Uitverkocht voor betaling', 'In plaats van de herinnering, als iets intussen op is. Ook met de hand.', "Niet alles uit je bestelling {1} is nog op voorraad. Betaal daarom niet meer.\n\nHeb je al betaald? Open dan je bestelling en stuur je betaalbewijs. Vragen? Bel 468 000."],
        'order_cancelled' => ['Bestelling vervallen', 'Als een bestelling vanzelf vervalt.', "Je bestelling {1} is geannuleerd, omdat we geen betaalbewijs hebben ontvangen.\n\nHeb je wel betaald? Open dan je bestelling en stuur je betaalbewijs. Vragen? Bel 468 000."],
        'proof_rejected' => ['Betaalbewijs klopt niet', 'Als een medewerker een betaalbewijs afkeurt.', "We konden je betaalbewijs voor bestelling {1} niet goedkeuren: {2}.\n\nOpen je bestelling en stuur een nieuw betaalbewijs. Vragen? Bel 468 000."],
        'back_in_stock' => ['Weer op voorraad', 'Eén keer, naar wie zich voor een product aanmeldde.', "Goed nieuws: {1} is weer op voorraad. Je vroeg ons om een bericht zodra het binnen was.\n\nWe houden niets vast tot je bestelt, dus wacht niet te lang als je het graag wilt hebben."],
        'review_ask' => ['Vraag om recensie', 'Hooguit eens per jaar, een paar dagen nadat een bestelling is afgerond.', "Bevalt je aankoop bij SleepStore? Met een korte recensie help je andere mensen in Suriname kiezen. Dat duurt één minuut.\n\nLiever geen berichten? Stuur STOP of bel 468 000."],
    ];
    /** Soorten met een schakelaar. De rest hoort bij inloggen of gaat alleen met de hand. */
    const SWITCH = ['order_paid', 'back_in_stock', 'review_ask'];
    /** Over een openstaande betaling. Die moeten aankomen, dus gaan ze per mail als WhatsApp niet kan. Soort => onderwerp. */
    const MUST = ['payment_reminder' => 'We missen je betaalbewijs voor bestelling {1}', 'order_soldout' => 'Niet alles uit bestelling {1} is er nog', 'order_cancelled' => 'Bestelling {1} is geannuleerd', 'proof_rejected' => 'Je betaalbewijs voor bestelling {1}'];
    const PER_DAY = 10; // met de hand, per bestelling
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
        $needs = ['back_in_stock' => 'voorraadmelding', 'review_ask' => 'recensies', 'proof_rejected' => 'betaalbewijs', 'payment_reminder' => 'annuleren', 'order_soldout' => 'annuleren', 'order_cancelled' => 'annuleren'];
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
        $mail = (int) $wpdb->get_var($wpdb->prepare('SELECT COUNT(*) FROM ' . SSC_Store::t('message') . " WHERE channel='mail' AND kind='code' AND status<>'error' AND created>=%d", SSC_WhatsApp::start_of('month')));
        echo '<p>De kosten zijn een berekening; de rekening van Meta is leidend. Wie leesbevestigingen uit heeft staan, telt niet mee bij gelezen. Per mail gingen er deze maand ' . $mail . ' inlogcodes uit.</p>';

        $bad = $wpdb->get_results($wpdb->prepare('SELECT * FROM ' . SSC_Store::t('message') . " WHERE status IN ('error','failed') AND created>%d ORDER BY id DESC LIMIT 20", time() - WEEK_IN_SECONDS));
        if ($bad) {
            SSC_Module::split('Niet aangekomen, laatste 7 dagen');
            SSC_Module::table(['Wanneer', 'Bericht', 'Naar', 'Reden'], array_map(fn($r) => [SSC_Module::date((int) $r->created), self::KINDS[$r->kind][0] ?? 'Antwoord', $r->channel === 'wa' && ctype_digit($r->target) ? SSC_Phone::display($r->target) : $r->target, $r->error ? "Fout $r->error van Meta" : ($r->channel === 'wa' ? 'Geen antwoord van Meta' : 'De mail kon niet weg')], $bad));
        }
        SSC_Module::split('Limieten', 'Beschermt tegen misbruik en een hoge rekening.');
        $html = '';
        foreach (self::LIMITS as $k => [$label, $step, $max]) $html .= '<label class="naast">' . esc_html($label) . ' <input name="' . $k . '" type="number" min="' . ($step < 1 ? 0 : 1) . '" max="' . $max . '" step="' . $step . '" value="' . esc_attr((string) SSC_Store::setting($k)) . '"></label>';
        echo SSC_Module::form('limits', $html, 'Opslaan', true);
    }

    public static function save_switch(array $in): string {
        $on = array_intersect(self::SWITCH, array_filter((array) ($in['send'] ?? []), 'is_string'));
        $kinds = self::kinds();
        // De andere bestelberichten gaan met de hand, of altijd (MUST).
        $save = ['send' => array_values(array_intersect(['order_paid'], $on))];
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
        $paid = $o->is_paid();
        $how = SSC_WhatsApp::fulfilment($o);
        $list = [];
        $waits = $site && $o->has_status(['pending', 'on-hold']);
        // Is iets op, dan nooit meer vragen om te betalen. Wie al een bewijs stuurde, bel je.
        $short = $waits && SSC_Store::enabled('annuleren') && !SSC_Proof::live($o->get_id()) && SSC_Stock::short($o);
        if ($short) $list['order_soldout'] = 'Niet alles is er nog';
        elseif ($waits) $list['order_received'] = 'Hoe je betaalt';
        if (!$short && SSC_Expire::will_expire($o)) $list['payment_reminder'] = 'Vraag om het betaalbewijs';
        if ($site && $o->has_status('processing') && $o->get_date_paid()) $list['order_paid'] = 'Betaling ontvangen';
        if ($how !== '' && $paid) $list['order_ready'] = $how === 'delivery' ? 'We bezorgen zaterdag' : 'Klaar om op te halen';
        if (function_exists('wcpdf_get_document') && $paid) $list += SleepStore_Core::is_kassa($o) ? ['receipt' => 'Kassabon als PDF'] : ['invoice' => 'Factuur als PDF'];
        if (SSC_Expire::expired($o)) $list['order_cancelled'] = 'Bestelling geannuleerd';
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
        if (!str_starts_with($pdf, '%PDF')) throw new SSC_Error('ssc_no_pdf', 'De factuur kon niet worden gemaakt.', 422);
        return ['name' => sanitize_file_name($doc->get_filename()), 'data' => $pdf];
    }

    /** Knop in WordPress en in de chat. */
    public static function send(array $in): string {
        $o = wc_get_order(absint($in['order'] ?? 0));
        if (!$o instanceof WC_Order) throw new SSC_Error('ssc_not_found', 'Deze bestelling bestaat niet.', 404);
        $me = wp_get_current_user();
        $kind = SSC_Module::text($in['kind'] ?? '', 20);
        self::by_staff($o, $kind, SSC_Module::text($in['key'] ?? '', 36), $me->display_name ?: 'Medewerker', !empty($in['again'] ?? true), SSC_Module::text($in['sure'] ?? '', 15));
        return 'Verstuurd via WhatsApp: ' . self::KINDS[$kind][0] . '.';
    }

    /** Laatste keer dat dit bericht echt wegging, automatisch of met de hand; 0 = nog nooit. */
    private static function last(WC_Order $o, string $kind): int {
        global $wpdb;
        return (int) $wpdb->get_var($wpdb->prepare('SELECT MAX(created) FROM ' . SSC_Store::t('message') . " WHERE (dedupe=%s OR dedupe LIKE %s) AND status NOT IN ('error','failed')", "$kind:{$o->get_id()}", $wpdb->esc_like("$kind:{$o->get_id()}:") . '%'));
    }

    /** Moet de medewerker het nummer eerst nakijken? Op een PDF staan naam en adres. */
    private static function needs_check(WC_Order $o, string $kind, string $phone): bool {
        return in_array($kind, ['invoice', 'receipt'], true) && !self::confirmed($o, $phone);
    }

    /**
     * Een medewerker stuurt een bericht, of stuurt het nog een keer. Dit leest de bestelling alleen: betaling, voorraad en status
     * veranderen hier nooit (getest). $key is één geopend venster: twee keer tikken geeft één bericht.
     */
    public static function by_staff(WC_Order $o, string $kind, string $key, string $staff, bool $again, string $sure = ''): void {
        if (!wp_is_uuid($key) || $staff === '') throw new SSC_Error('ssc_fields', 'Ververs de pagina en probeer het opnieuw.', 400);
        // Eén tegelijk per bestelling, anders sturen twee medewerkers op hetzelfde moment allebei.
        SSC_Store::lock("message:{$o->get_id()}", fn() => self::by_staff_locked($o, $kind, $key, $staff, $again, $sure));
    }

    private static function by_staff_locked(WC_Order $o, string $kind, string $key, string $staff, bool $again, string $sure): void {
        global $wpdb;
        $t = SSC_Store::t('message');
        $dedupe = "$kind:{$o->get_id()}:" . str_replace('-', '', $key);
        $sent = fn() => $wpdb->get_var($wpdb->prepare("SELECT 1 FROM $t WHERE dedupe=%s AND status<>'error'", $dedupe));
        if ($sent()) return; // al weg, het antwoord raakte kwijt
        if (!isset(self::choices($o)[$kind])) throw new SSC_Error('ssc_kind', 'Dit bericht past niet meer bij deze bestelling. Ververs de pagina.', 409);
        if (SSC_WhatsApp::mode() === 'off') throw new SSC_Error('ssc_off', 'WhatsApp versturen staat nog uit.', 503);
        $phone = self::phone($o);
        if ($phone === '' || !SSC_WhatsApp::allowed_country($phone) || !SSC_WhatsApp::may_send($phone)) throw new SSC_Error('ssc_phone', 'Naar dit telefoonnummer kunnen we geen WhatsApp sturen.', 422);
        // Een typefout in het nummer mag een naam en adres niet bij een vreemde brengen.
        if (self::needs_check($o, $kind, $phone) && $sure !== $phone) throw new SSC_Error('ssc_sure', 'Kijk eerst het nummer op de bestelling na met de klant en vink dat aan. Op de PDF staan naam en adres.', 409);
        $user = (int) $o->get_customer_id();
        if (!self::consent($o, $kind, $phone)) throw new SSC_Error('ssc_consent', 'Deze klant gaf geen toestemming voor dit soort berichten. Je kunt het wel zelf vragen, met de knop Open WhatsApp.', 403);
        $last = self::last($o, $kind);
        if ($last && !$again) throw new SSC_Error('ssc_again', 'Dit bericht ging al weg op ' . SSC_Module::date($last) . '. Nog een keer sturen?', 409, ['last' => gmdate('c', $last)]);
        $today = (int) $wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM $t WHERE staff<>'' AND status<>'error' AND created>%d AND dedupe LIKE %s", time() - DAY_IN_SECONDS, '%:' . $o->get_id() . ':%'));
        if ($today >= self::PER_DAY) throw new SSC_Error('ssc_limit', 'Er gingen vandaag al ' . self::PER_DAY . ' berichten weg over deze bestelling.', 429);
        if (!SSC_WhatsApp::within_budget($phone, $kind)) throw new SSC_Error('ssc_limit', 'De maandlimiet voor WhatsApp is bereikt.', 429);
        $doc = in_array($kind, ['invoice', 'receipt'], true) ? self::pdf($o) : null;
        [$params, $button] = self::content($o, $kind);
        $result = SSC_WhatsApp::deliver($phone, $kind, $params, $button, $dedupe, $doc);
        SSC_Store::run("UPDATE $t SET staff=%s WHERE dedupe=%s", mb_substr($staff, 0, 40), $dedupe);
        if ($result === 'skipped' && $sent()) return; // een verzoek op hetzelfde moment was eerder
        if ($result !== 'sent') {
            throw new SSC_Error('ssc_send', match ($result) {
                'retry' => 'WhatsApp gaf geen antwoord. Probeer het zo nog eens.',
                'failed' => 'WhatsApp weigerde dit bericht. De reden staat op de tab WhatsApp.',
                default => 'Het bericht kon niet worden verstuurd.',
            }, 502, ['retry' => $result === 'retry']);
        }
        if ($kind === 'review_ask') update_user_meta($user, '_ssc_review_asked', time());
        SSC_Store::log('staff_message', '#' . $o->get_order_number(), $user, self::KINDS[$kind][0] . ", $staff", get_current_user_id());
    }

    /** Om een recensie vragen mag alleen vanzelf of via ons nummer als de klant daar ja op zei. */
    private static function consent(WC_Order $o, string $kind, string $phone): bool {
        return $kind !== 'review_ask' || (self::confirmed($o, $phone) && SSC_Store::customer((int) $o->get_customer_id())->wa_ok);
    }

    private static function content(WC_Order $o, string $kind): array {
        return $kind === 'review_ask' ? [[], null] : SSC_WhatsApp::order_params($o, $kind);
    }

    /** De tekst zoals de klant hem krijgt, zonder de link van de knop. */
    private static function text(WC_Order $o, string $kind): string {
        $params = self::content($o, $kind)[0];
        return strtr(self::KINDS[$kind][2], ['{1}' => $params[0] ?? '', '{2}' => $params[1] ?? '']);
    }

    private static function page_link(WC_Order $o, string $kind): string {
        $button = self::content($o, $kind)[1];
        return $button === null ? '' : SleepStore_Core::site_url() . '/bestelling/' . $button;
    }

    /** Link die WhatsApp opent met de tekst al ingevuld. Werkt ook als versturen via Meta uit staat. */
    private static function by_hand(WC_Order $o, string $kind, string $phone): string {
        $text = $kind === 'review_ask' ? explode("\n\n", self::text($o, $kind))[0] . rtrim("\n\n" . SSC_Store::setting('review_url')) : rtrim(self::text($o, $kind) . "\n\n" . self::page_link($o, $kind));
        return 'https://wa.me/' . $phone . '?text=' . rawurlencode($text);
    }

    // Vanzelf, over een openstaande betaling: WhatsApp, en anders mail

    /**
     * Stuurt één van MUST, hooguit één keer per $tag. Waar als hij weg is (of al was), null als het straks nog eens mag,
     * onwaar als deze klant niet te bereiken is.
     */
    public static function notify(WC_Order $o, string $kind, string $tag, bool $mail_only = false): ?bool {
        global $wpdb;
        $t = SSC_Store::t('message');
        $dedupe = "$kind:{$o->get_id()}:$tag";
        $sent = $wpdb->get_results($wpdb->prepare("SELECT status, channel, created FROM $t WHERE dedupe IN (%s,%s) AND status NOT IN ('error','failed')", $dedupe, "$dedupe:mail"));
        foreach ($sent as $m) {
            if ($m->status !== 'reserved' || $m->channel === 'mail') return true;
            if ((int) $m->created > time() - 10 * MINUTE_IN_SECONDS) return null; // nu bezig
            $mail_only = true; // afgebroken tijdens het versturen: niemand weet of het aankwam, dus ook per mail
        }
        $phone = self::phone($o);
        if ($phone !== '' && !$mail_only) {
            [$params, $button] = self::content($o, $kind);
            $result = SSC_WhatsApp::deliver($phone, $kind, $params, $button, $dedupe);
            if ($result === 'sent') return true;
            if ($result === 'retry') return null;
        }
        $mail = sanitize_email((string) $o->get_billing_email());
        if (!is_email($mail)) return false;
        $n = SSC_Store::run("INSERT INTO $t (channel, kind, target, dedupe, created) VALUES ('mail',%s,%s,%s,%d) ON DUPLICATE KEY UPDATE created=IF(status='error',VALUES(created),created), status=IF(status='error','reserved',status)", $kind, $mail, "$dedupe:mail", time());
        if (!$n) return true;
        $ok = SleepStore_Core::mail($mail, strtr(self::MUST[$kind], ['{1}' => (string) $o->get_order_number()]), self::text($o, $kind) . "\n\n" . self::page_link($o, $kind));
        SSC_Store::run("UPDATE $t SET status=%s WHERE dedupe=%s", $ok ? 'sent' : 'error', "$dedupe:mail");
        return $ok ? true : null;
    }

    /** Hetzelfde op de achtergrond, met een paar pogingen. Afkeuren en annuleren wachten er dus nooit op. */
    public static function queue(int $order_id, string $kind, string $tag, int $attempt = 1, bool $mail_only = false): void {
        if (function_exists('as_schedule_single_action')) as_schedule_single_action(time() + ($attempt === 1 ? 0 : 300 * $attempt * $attempt), 'ssc_notify', [$order_id, $kind, $tag, $attempt, $mail_only], 'sleepstore-core');
    }

    public static function run_queue(int $order_id, string $kind, string $tag, int $attempt = 1, bool $mail_only = false): void {
        $o = wc_get_order($order_id);
        // Intussen kan er van alles gebeurd zijn.
        $fits = $o instanceof WC_Order && match ($kind) {
            'order_cancelled' => SSC_Expire::expired($o),
            'proof_rejected' => !$o->is_paid() && !SSC_Proof::live($order_id) && SSC_Proof::why($o) !== '',
            default => $o->has_status(['pending', 'on-hold']) && !SSC_Proof::live($order_id),
        };
        if (!$fits) return;
        $done = self::notify($o, $kind, $tag, $mail_only || $attempt > 3);
        if ($done === null && $attempt < 5) self::queue($order_id, $kind, $tag, $attempt + 1, $mail_only);
        elseif (!$done) self::unreachable($o, $kind);
    }

    /** Een medewerker moet zelf bellen. Zo'n bestelling vervalt niet vanzelf, zie modules/annuleren. */
    public static function unreachable(WC_Order $o, string $kind): void {
        $o->add_order_note('Dit bericht kon niet weg, via WhatsApp en ook niet per mail: ' . self::KINDS[$kind][0] . '. Bel de klant.');
        $o->update_meta_data('_ssc_unreachable', '1');
        $o->save_meta_data();
    }

    /** Meta meldt soms pas later dat een nummer geen WhatsApp heeft. Dan alsnog per mail. */
    private static function late_failure(string $wamid): void {
        global $wpdb;
        $m = $wpdb->get_row($wpdb->prepare('SELECT kind, dedupe, staff FROM ' . SSC_Store::t('message') . ' WHERE wamid=%s', $wamid));
        if (!$m || !isset(self::MUST[$m->kind]) || $m->staff !== '') return;
        [, $order, $tag] = explode(':', $m->dedupe) + [1 => '0', 2 => ''];
        self::queue((int) $order, $m->kind, $tag, 1, true);
    }

    /** Naar het adres dat ook de nieuwe bestellingen krijgt. */
    public static function mail_shop(string $subject, string $text): bool {
        $to = ((array) get_option('woocommerce_new_order_settings', []))['recipient'] ?? '';
        return SleepStore_Core::mail($to ?: (string) get_option('admin_email'), $subject, $text);
    }

    // Kassa, zie docs/contracts/kassa-berichten.md

    private static function history_view(WC_Order $o): array {
        return array_map(fn($m) => ['kind' => $m->kind, 'label' => self::KINDS[$m->kind][0] ?? $m->kind, 'status' => $m->status, 'statusLabel' => self::STATUS[$m->status] ?? $m->status, 'channel' => $m->channel, 'at' => gmdate('c', (int) $m->created), 'by' => $m->staff !== '' ? $m->staff : null], self::history($o));
    }

    private static function kassa_order(WP_REST_Request $req): WC_Order {
        $o = wc_get_order((int) $req['id']);
        if (!$o instanceof WC_Order) throw new SSC_Error('ssc_not_found', 'Deze bestelling bestaat niet.', 404);
        return $o;
    }

    public static function kassa_view(WP_REST_Request $req): array {
        $o = self::kassa_order($req);
        $phone = self::phone($o);
        $choices = [];
        foreach (self::choices($o) as $k => $label) {
            $last = self::last($o, $k);
            $file = in_array($k, ['invoice', 'receipt'], true);
            $choices[] = ['kind' => $k, 'label' => $label, 'text' => self::text($o, $k), 'canSend' => self::consent($o, $k, $phone), 'file' => $file, 'check' => $phone !== '' && self::needs_check($o, $k, $phone), 'last' => $last ? gmdate('c', $last) : null, 'link' => $file || $phone === '' ? null : self::by_hand($o, $k, $phone)];
        }
        return [
            'on' => SSC_WhatsApp::mode() !== 'off',
            'phone' => ['display' => $phone !== '' ? SSC_Phone::display($phone) : null, 'digits' => $phone !== '' ? $phone : null, 'confirmed' => $phone !== '' && self::confirmed($o, $phone), 'ok' => $phone !== '' && SSC_WhatsApp::allowed_country($phone) && SSC_WhatsApp::may_send($phone)],
            'choices' => $choices,
            'history' => self::history_view($o),
        ];
    }

    public static function kassa_send(WP_REST_Request $req): array {
        $o = self::kassa_order($req);
        $in = SSC_Module::body($req);
        $kind = SSC_Module::text($in['kind'] ?? '', 20);
        self::by_staff($o, $kind, SSC_Module::text($in['key'] ?? '', 36), SSC_Module::staff_name($in['employee'] ?? ''), ($in['again'] ?? false) === true, SSC_Module::text($in['sure'] ?? '', 15));
        return ['sent' => true, 'label' => self::choices($o)[$kind] ?? self::KINDS[$kind][0], 'history' => self::history_view($o)];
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
            foreach ($sent as $m) echo '<li><strong>' . esc_html(self::KINDS[$m->kind][0] ?? $m->kind) . '</strong> <span>' . esc_html((self::STATUS[$m->status] ?? $m->status) . ($m->channel === 'mail' ? ' per mail' : '') . ', ' . SSC_Module::date((int) $m->created) . ($m->staff !== '' ? ", $m->staff" : '')) . '</span></li>';
            echo '</ul>';
        } else echo '<p>Nog geen berichten over deze bestelling.</p>';
        $choices = self::choices($o);
        if ($phone === '') echo '<p>Het telefoonnummer van deze bestelling is geen mobiel nummer dat we herkennen.</p>';
        elseif ($choices) {
            $off = SSC_WhatsApp::mode() === 'off';
            $popups = '';
            echo '<p>Sturen naar ' . esc_html(SSC_Phone::display($phone)) . (self::confirmed($o, $phone) ? ', bevestigd' : ', niet bevestigd') . '</p><div class="ssc-stuur">';
            foreach ($choices as $k => $label) {
                $file = in_array($k, ['invoice', 'receipt'], true);
                if ($off && $file) continue; // een PDF kan niet mee in een link
                $html = '<p class="ssc-tekst">' . nl2br(esc_html(self::text($o, $k))) . '</p>';
                $last = self::last($o, $k);
                if ($last) $html .= '<p><strong>Al gestuurd op ' . esc_html(SSC_Module::date($last)) . '.</strong></p>';
                if (!$off && self::consent($o, $k, $phone)) $html .= SSC_Module::form('message_send', '<input type="hidden" name="order" value="' . $o->get_id() . '"><input type="hidden" name="kind" value="' . $k . '"><input type="hidden" name="key" value="' . esc_attr(wp_generate_uuid4()) . '"><input type="hidden" name="again" value="' . ($last ? 1 : 0) . '">'
                    . (self::needs_check($o, $k, $phone) ? '<label><input type="checkbox" name="sure" value="' . $phone . '" required> Ik heb het nummer ' . esc_html(SSC_Phone::display($phone)) . ' nagekeken met de klant. Op de PDF staan naam en adres.</label>' : ''), $last ? 'Nog een keer versturen' : 'Versturen', true);
                if (!$file) $html .= '<p><a href="' . esc_attr(self::by_hand($o, $k, $phone)) . '" target="_blank" rel="noopener">Open WhatsApp</a> en stuur het zelf, vanaf je eigen nummer.</p>';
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
        add_filter('ssc_defaults', fn($d) => $d + ['template_names' => [], 'stock_send' => true, 'review_url' => 'https://www.facebook.com/sleepstore.sr/reviews']);
        add_action('ssc_notify', [self::class, 'run_queue'], 10, 5);
        add_action('ssc_message_failed', fn($wamid) => self::late_failure((string) $wamid));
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
