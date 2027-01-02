<?php
/**
 * Versturen via de WhatsApp Cloud API van Meta, met limieten, kosten en bezorgstatus.
 *
 * Instellen in wp-config.php (nooit in de repo):
 *   SLEEPSTORE_WA_MODE          'live', 'fake' of leeg. Leeg = uit: de site gebruikt dan mail.
 *                               'fake' werkt alleen als WP_ENVIRONMENT_TYPE local of development is; er gaat niets naar Meta.
 *   SLEEPSTORE_WA_ONLY          proefnummers, met komma's ertussen. Is dit ingevuld, dan krijgt niemand anders een bericht.
 *                               Buiten productie is het verplicht: zonder lijst gaat er op een kopie van de winkel niets uit.
 *   SLEEPSTORE_WA_TOKEN         toegangstoken van de systeemgebruiker
 *   SLEEPSTORE_WA_PHONE_ID      id van het verzendnummer (niet het nummer zelf)
 *   SLEEPSTORE_WA_NUMBER        het nummer zelf, voor de knop "Stuur betaalbewijs via WhatsApp". Nooit in de repo zetten
 *   SLEEPSTORE_WA_APP_SECRET    app geheim, voor de handtekening van de webhook
 *   SLEEPSTORE_WA_VERIFY_TOKEN  zelfgekozen woord voor het aanmelden van de webhook
 *
 * Token, nummers, codes en inhoud komen nooit in een log of foutmelding.
 */

if (!defined('ABSPATH')) exit;

final class SSC_WhatsApp {
    const GRAPH_VERSION = 'v25.0'; // zelfde versie als Ad Studio; ander nummer kan met SLEEPSTORE_WA_VERSION
    const LANGUAGE = 'nl';
    const RESEND = 30; // seconden tussen twee codes
    const REPLIES_DAY = 300; // antwoorden aan klanten, alles samen

    /** Soort bericht => naam van het sjabloon bij Meta. Teksten staan in sjablonen.md. */
    const TEMPLATES = [
        'code' => 'sleepstore_inlogcode',
        'order_received' => 'sleepstore_bestelling_ontvangen',
        'order_paid' => 'sleepstore_betaling_ontvangen',
        'order_ready' => 'sleepstore_bestelling_klaar',
        'phone_changed' => 'sleepstore_nummer_gewijzigd',
        'invoice' => 'sleepstore_factuur',
        'receipt' => 'sleepstore_kassabon',
        'payment_reminder' => 'sleepstore_betaling_herinnering',
        'order_soldout' => 'sleepstore_uitverkocht',
        'order_cancelled' => 'sleepstore_bestelling_geannuleerd',
        'proof_rejected' => 'sleepstore_betaalbewijs_afgekeurd',
    ];

    private static function conf(string $name): string {
        // Geplakte waarden krijgen soms een regeleinde of onzichtbaar teken mee; tokens en ids bevatten nooit witruimte.
        return defined($name) ? (string) preg_replace('/[\s\p{Cf}]/u', '', (string) constant($name)) : '';
    }

    /** 'live', 'fake' of 'off'. */
    public static function mode(): string {
        $mode = self::conf('SLEEPSTORE_WA_MODE');
        if ($mode === 'fake') return in_array(wp_get_environment_type(), ['local', 'development'], true) ? 'fake' : 'off';
        if ($mode === 'live' && self::conf('SLEEPSTORE_WA_TOKEN') !== '' && ctype_digit(self::conf('SLEEPSTORE_WA_PHONE_ID'))) return 'live';
        return 'off';
    }

    /** Een kopie van de winkel bevat echte klanten. Daar gaan berichten alleen naar de proefnummers. */
    public static function may_send(string $phone): bool {
        $only = self::conf('SLEEPSTORE_WA_ONLY');
        if ($only === '') return self::mode() === 'fake' || SleepStore_Core::is_live();
        foreach (explode(',', $only) as $n) if ((SSC_Phone::normalize($n)['digits'] ?? null) === $phone) return true;
        return false;
    }

    public static function allowed_country(string $phone): bool {
        foreach ((array) SSC_Store::setting('countries') as $c) if ($c !== '' && str_starts_with($phone, (string) $c)) return true;
        return false;
    }

    // Limieten en kosten

    /** Sjablonen van de basis plus die van modules: soort => ['name' => naam bij Meta, 'marketing' => bool]. */
    private static function template(string $kind): ?array {
        if (isset(self::TEMPLATES[$kind])) return ['name' => self::TEMPLATES[$kind], 'marketing' => false];
        $extra = apply_filters('ssc_templates', [])[$kind] ?? null;
        return is_array($extra) && !empty($extra['name']) ? $extra + ['marketing' => true] : null;
    }

    /** Naam bij Meta. Een andere naam verandert nooit het soort bericht, dus ook niet de prijs of de toestemming. */
    public static function template_name(string $kind, bool $own = true): string {
        return ($own ? (string) (((array) SSC_Store::setting('template_names'))[$kind] ?? '') : '') ?: (string) (self::template($kind)['name'] ?? '');
    }

    /** Prijs in miljoensten van een dollar, zodat optellen exact is. */
    private static function cost(string $phone, string $kind = 'code'): int {
        $prices = (array) SSC_Store::setting(!empty(self::template($kind)['marketing']) ? 'price_marketing_usd' : 'price_usd');
        foreach ($prices as $code => $usd) if ((string) $code !== '' && str_starts_with($phone, (string) $code)) return (int) round((float) $usd * 1e6);
        return (int) round((float) ($prices[''] ?? 0) * 1e6);
    }

    /** Suriname is het hele jaar UTC min 3. Begin van de dag of maand daar, in Unix seconden. */
    public static function start_of(string $what): int {
        $local = time() - 3 * HOUR_IN_SECONDS;
        return gmmktime(0, 0, 0, (int) gmdate('n', $local), $what === 'month' ? 1 : (int) gmdate('j', $local), (int) gmdate('Y', $local)) + 3 * HOUR_IN_SECONDS;
    }

    /** Kosten van deze maand in miljoensten. Niet aangenomen (error) of niet bezorgd (failed) rekent Meta niet. */
    private static function month_cost(): int {
        global $wpdb;
        return (int) $wpdb->get_var($wpdb->prepare('SELECT COALESCE(SUM(cost),0) FROM ' . SSC_Store::t('message') . " WHERE channel='wa' AND created>=%d AND status NOT IN ('error','failed')", self::start_of('month')));
    }

    public static function month_usd(): float {
        return self::month_cost() / 1e6;
    }

    public static function within_budget(string $phone, string $kind = 'code'): bool {
        return self::month_cost() + self::cost($phone, $kind) <= (int) round((float) SSC_Store::setting('month_usd') * 1e6);
    }

    /**
     * Reserveert een code onder een slot, zodat de limieten ook kloppen bij gelijktijdige verzoeken. Geeft het id van de
     * reservering. De uitkomst hangt alleen van het nummer en de bezoeker af, nooit van de vraag of er een account is.
     * Status 'error' (niet bij Meta aangekomen) telt niet voor het nummer, wel voor de bezoeker.
     */
    public static function reserve_code(string $channel, string $target, ?string $visitor, ?string $ip): int {
        return SSC_Store::lock('budget', function () use ($channel, $target, $visitor, $ip) {
            global $wpdb;
            $m = SSC_Store::t('message');
            $now = time();
            $count = fn(string $where, ...$args) => (int) $wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM $m WHERE kind='code' AND status<>'error' AND $where", ...$args));
            $last = (int) $wpdb->get_var($wpdb->prepare("SELECT MAX(created) FROM $m WHERE kind='code' AND status<>'error' AND target=%s", $target));
            if ($last > $now - self::RESEND) {
                throw new SSC_Error('ssc_resend', 'Er is net een code gestuurd. Wacht even voor je een nieuwe vraagt.', 429, ['retryAfter' => $last + self::RESEND - $now]);
            }
            if ($count('target=%s AND created>%d', $target, $now - HOUR_IN_SECONDS) >= (int) SSC_Store::setting('code_hour')
                || $count('target=%s AND created>%d', $target, $now - DAY_IN_SECONDS) >= (int) SSC_Store::setting('code_day')) {
                throw new SSC_Error('ssc_limit', $channel === 'wa' ? 'Er zijn te veel codes naar dit nummer gestuurd. Probeer het later opnieuw of gebruik je e-mailadres.' : 'Er zijn te veel codes naar dit adres gestuurd. Probeer het later opnieuw.', 429);
            }
            $others = fn(string $col, string $value, int $since) => (int) $wpdb->get_var($wpdb->prepare("SELECT COUNT(DISTINCT target) FROM $m WHERE kind='code' AND $col=%s AND target<>%s AND created>%d", $value, $target, $since));
            if (($visitor !== null && $others('visitor', $visitor, $now - DAY_IN_SECONDS) >= (int) SSC_Store::setting('visitor_day'))
                || ($ip !== null && $others('ip', $ip, $now - HOUR_IN_SECONDS) >= (int) SSC_Store::setting('ip_hour'))) {
                throw new SSC_Error('ssc_limit', 'Je hebt te veel codes aangevraagd. Probeer het later opnieuw.', 429);
            }
            // Mail krijgt hetzelfde dagplafond, apart geteld: anders verstuurt een robot eindeloos mail namens de winkel.
            if ($count('channel=%s AND created>=%d', $channel, self::start_of('day')) >= (int) SSC_Store::setting('day_cap')
                || ($channel === 'wa' && !self::within_budget($target))) {
                throw new SSC_Error('ssc_full', $channel === 'wa' ? 'Een code via WhatsApp lukt nu niet. Gebruik je e-mailadres.' : 'Een code per mail lukt nu niet. Probeer het later opnieuw.', 503);
            }
            SSC_Store::run("INSERT INTO $m (channel, kind, target, visitor, ip, cost, created) VALUES (%s,'code',%s,NULLIF(%s,''),NULLIF(%s,''),%d,%d)", $channel, $target, (string) $visitor, (string) $ip, $channel === 'wa' ? self::cost($target) : 0, $now);
            return (int) $wpdb->insert_id;
        });
    }

    /** Uitkomst van een verzending vastleggen. */
    public static function settle(int $id, array $result): void {
        SSC_Store::run('UPDATE ' . SSC_Store::t('message') . " SET status=%s, wamid=NULLIF(%s,''), error=%d WHERE id=%d AND status='reserved'", $result['ok'] || $result['code'] === 'timeout' ? 'sent' : 'error', (string) ($result['id'] ?? ''), (int) ($result['meta'] ?? 0), $id);
    }

    // Versturen

    /** Meta weigert een lege parameter en een met regeleinde, tab of veel spaties. */
    public static function param(string $v, int $max): string {
        $v = mb_substr(trim((string) preg_replace('/[\s\p{Cc}]+/u', ' ', $v)), 0, $max);
        return $v === '' ? '.' : $v;
    }

    /**
     * Verstuurt een goedgekeurd sjabloon. Geeft ['ok' => true, 'id' => bericht id] of ['ok' => false, 'code' => reden].
     * 'timeout': het verzoek ging weg zonder antwoord, dus Meta kan het bericht al verstuurd hebben.
     */
    public static function send_template(string $to, string $kind, array $params, ?string $button = null, ?array $doc = null): array {
        $mode = self::mode();
        if ($mode === 'off' || !self::may_send($to)) return ['ok' => false, 'code' => 'off'];
        if (!preg_match('/^[1-9][0-9]{6,14}$/D', $to) || !self::template($kind)) return ['ok' => false, 'code' => 'invalid'];
        if ($mode === 'fake') {
            // Alleen op een ontwikkelcomputer, zie mode(): de inhoud in de serverlog in plaats van naar WhatsApp.
            error_log('[nep WhatsApp] ' . $kind . ' voor ...' . substr($to, -4) . ': ' . implode(' | ', $params));
            do_action('ssc_fake_message', $to, $kind, $params, $button, $doc);
            return apply_filters('ssc_fake_result', ['ok' => true, 'id' => 'fake.' . wp_generate_uuid4()]);
        }
        $text = fn(string $t) => ['type' => 'text', 'text' => $t];
        $components = [];
        if ($doc) {
            $media = self::upload($doc);
            if (is_array($media)) return $media;
            $components[] = ['type' => 'header', 'parameters' => [['type' => 'document', 'document' => ['id' => $media, 'filename' => $doc['name']]]]];
        }
        if ($params) $components[] = ['type' => 'body', 'parameters' => array_map($text, array_values($params))];
        if ($button !== null) $components[] = ['type' => 'button', 'sub_type' => 'url', 'index' => '0', 'parameters' => [$text($button)]];
        return self::post(['to' => $to, 'type' => 'template', 'template' => ['name' => self::template_name($kind), 'language' => ['code' => self::LANGUAGE]] + ($components ? ['components' => $components] : [])], $kind);
    }

    private static function post(array $message, string $kind): array {
        $res = wp_remote_post(self::url('messages'), [
            'timeout' => 8,
            'redirection' => 0,
            'headers' => ['Authorization' => 'Bearer ' . self::conf('SLEEPSTORE_WA_TOKEN'), 'Content-Type' => 'application/json'],
            'body' => wp_json_encode(['messaging_product' => 'whatsapp', 'recipient_type' => 'individual'] + $message),
        ]);
        if (is_wp_error($res)) {
            $timeout = (bool) preg_match('/cURL error 28|timed out/i', $res->get_error_message());
            return ['ok' => false, 'code' => $timeout ? 'timeout' : 'network'];
        }
        $status = (int) wp_remote_retrieve_response_code($res);
        $body = json_decode((string) wp_remote_retrieve_body($res), true);
        if ($status >= 200 && $status < 300) return ['ok' => true, 'id' => (string) ($body['messages'][0]['id'] ?? '')];
        // Alleen het foutnummer van Meta (132001 = sjabloon bestaat niet of is niet goedgekeurd), nooit de tekst.
        $meta = is_int($body['error']['code'] ?? null) ? $body['error']['code'] : 0;
        error_log("[sleepstore-core] whatsapp $kind http $status meta $meta");
        return ['ok' => false, 'code' => $status >= 500 || $status === 429 ? 'http_5xx' : 'http_4xx', 'meta' => $meta];
    }

    private static function graph(string $path): string {
        return 'https://graph.facebook.com/' . (self::conf('SLEEPSTORE_WA_VERSION') ?: self::GRAPH_VERSION) . "/$path";
    }

    private static function url(string $what): string {
        return self::graph(self::conf('SLEEPSTORE_WA_PHONE_ID') . "/$what");
    }

    // Antwoorden. Mag alleen binnen 24 uur nadat iemand ons schreef; daarom zonder sjabloon.

    /**
     * Antwoordt op één binnengekomen bericht, hooguit één keer ($wamid). $to is het nummer, of de code die Meta stuurt als iemand
     * zijn nummer verbergt. $buttons: waarde => tekst, hooguit 3. Lukt het niet, dan is dat jammer: er hangt niets van af.
     */
    public static function reply(string $to, string $wamid, string $text, array $buttons = []): void {
        global $wpdb;
        $t = SSC_Store::t('message');
        if (self::mode() === 'off' || !self::may_send($to)) return;
        if ((int) $wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM $t WHERE kind='reply' AND created>=%d", self::start_of('day'))) >= self::REPLIES_DAY) return;
        if (!SSC_Store::run("INSERT IGNORE INTO $t (channel, kind, target, dedupe, created) VALUES ('wa','reply',%s,%s,%d)", $to, 'reply:' . substr(hash('sha256', $wamid), 0, 40), time())) return;
        $id = (int) $wpdb->insert_id;
        if (self::mode() === 'fake') {
            do_action('ssc_fake_message', $to, 'reply', [$text, $buttons], null, null);
            $result = ['ok' => true, 'id' => 'fake.' . wp_generate_uuid4()];
        } else {
            $body = $buttons
                ? ['type' => 'interactive', 'interactive' => ['type' => 'button', 'body' => ['text' => $text], 'action' => ['buttons' => array_map(fn($v, $l) => ['type' => 'reply', 'reply' => ['id' => (string) $v, 'title' => mb_substr($l, 0, 20)]], array_keys($buttons), $buttons)]]]
                : ['type' => 'text', 'text' => ['body' => $text, 'preview_url' => false]];
            $result = self::post([ctype_digit($to) ? 'to' : 'recipient' => $to] + $body, 'reply');
        }
        self::settle($id, $result);
    }

    // Bestanden die klanten sturen

    /** Haalt een bestand op bij Meta. null = probeer het later nog eens, onwaar = te groot of niet meer te krijgen. */
    public static function media(string $id, int $max): string|null|false {
        if (self::mode() === 'fake') return apply_filters('ssc_fake_media', false, $id);
        if (self::mode() === 'off') return null;
        return ctype_digit($id) ? self::download($id, $max) : false;
    }

    private static function download(string $id, int $max): string|null|false {
        $with = ['timeout' => 20, 'redirection' => 0, 'headers' => ['Authorization' => 'Bearer ' . self::conf('SLEEPSTORE_WA_TOKEN')]];
        $res = wp_remote_get(self::graph($id . '?phone_number_id=' . self::conf('SLEEPSTORE_WA_PHONE_ID')), $with);
        $status = (int) wp_remote_retrieve_response_code($res);
        if ($status !== 200) return in_array($status, [400, 404], true) ? false : null; // een verlopen token is te herstellen
        $info = json_decode((string) wp_remote_retrieve_body($res), true);
        if ((int) ($info['file_size'] ?? 0) > $max) return false;
        $url = (string) ($info['url'] ?? '');
        // Onze sleutel gaat mee in dit verzoek, dus alleen naar Meta zelf.
        if (!preg_match('~^https://([a-z0-9-]+\.)+(fbsbx\.com|fbcdn\.net|facebook\.com|whatsapp\.net)/~', $url)) return false;
        $res = wp_remote_get($url, $with + ['limit_response_size' => $max + 1]);
        $data = (string) wp_remote_retrieve_body($res);
        if ((int) wp_remote_retrieve_response_code($res) !== 200 || $data === '') return null;
        return strlen($data) > $max ? false : $data;
    }

    /** Wist het bestand bij Meta als wij het hebben. Lukt dat niet, dan vervalt het daar vanzelf. */
    public static function forget_media(string $id): void {
        if (self::mode() !== 'live' || !ctype_digit($id)) return;
        wp_remote_request(self::graph($id . '?phone_number_id=' . self::conf('SLEEPSTORE_WA_PHONE_ID')), ['method' => 'DELETE', 'timeout' => 5, 'redirection' => 0, 'headers' => ['Authorization' => 'Bearer ' . self::conf('SLEEPSTORE_WA_TOKEN')]]);
    }

    /** Het nummer waar klanten een bewijs heen sturen, alleen cijfers. Leeg zolang dat nog niet kan. */
    public static function own_number(): string {
        return self::mode() === 'off' ? '' : (SSC_Phone::normalize(self::conf('SLEEPSTORE_WA_NUMBER'))['digits'] ?? '');
    }

    /** Zet een PDF bij Meta klaar en geeft het id, of de fout zoals send_template. Zo komt er nooit een openbare link naar een factuur. */
    private static function upload(array $doc): string|array {
        $b = wp_generate_password(24, false);
        $name = preg_replace('/[^A-Za-z0-9._-]/', '_', $doc['name']);
        $res = wp_remote_post(self::url('media'), [
            'timeout' => 20,
            'redirection' => 0,
            'headers' => ['Authorization' => 'Bearer ' . self::conf('SLEEPSTORE_WA_TOKEN'), 'Content-Type' => "multipart/form-data; boundary=$b"],
            'body' => "--$b\r\nContent-Disposition: form-data; name=\"messaging_product\"\r\n\r\nwhatsapp\r\n--$b\r\nContent-Disposition: form-data; name=\"type\"\r\n\r\napplication/pdf\r\n"
                . "--$b\r\nContent-Disposition: form-data; name=\"file\"; filename=\"$name\"\r\nContent-Type: application/pdf\r\n\r\n{$doc['data']}\r\n--$b--\r\n",
        ]);
        $status = (int) wp_remote_retrieve_response_code($res);
        $body = is_wp_error($res) ? null : json_decode((string) wp_remote_retrieve_body($res), true);
        if ($status === 200 && is_string($body['id'] ?? null) && ctype_digit($body['id'])) return $body['id'];
        $meta = is_int($body['error']['code'] ?? null) ? $body['error']['code'] : 0;
        error_log("[sleepstore-core] whatsapp pdf http $status meta $meta");
        return ['ok' => false, 'code' => $status >= 400 && $status < 500 && $status !== 429 ? 'http_4xx' : 'network', 'meta' => $meta];
    }

    /**
     * Verstuurt één bericht binnen de maandlimiet en legt kosten en status vast. Dit is de weg voor alles behalve inlogcodes,
     * ook voor modules. Geeft 'sent', 'skipped' (uit, geen proefnummer, land niet toegestaan, limiet bereikt, of al verstuurd), 'retry' (kwam
     * aantoonbaar niet aan) of 'failed' (geweigerd, opnieuw proberen helpt niet). Gooit nooit een fout.
     *
     * De aanroeper zorgt voor toestemming: alleen wie erom vroeg of er zelf iets voor deed. $dedupe (hooguit 60 tekens)
     * maakt dat hetzelfde bericht nooit twee keer gaat, ook niet bij gelijktijdige verzoeken.
     */
    public static function deliver(string $phone, string $kind, array $params, ?string $button = null, ?string $dedupe = null, ?array $doc = null): string {
        if (self::mode() === 'off' || !self::may_send($phone) || !self::allowed_country($phone) || !self::template($kind)) return 'skipped';
        try {
            $id = SSC_Store::lock('budget', function () use ($phone, $kind, $dedupe) {
                global $wpdb;
                $m = SSC_Store::t('message');
                if (!self::within_budget($phone, $kind)) return 0;
                $new = SSC_Store::run("INSERT IGNORE INTO $m (channel, kind, target, dedupe, cost, created) VALUES ('wa',%s,%s,NULLIF(%s,''),%d,%d)", $kind, $phone, (string) $dedupe, self::cost($phone, $kind), time());
                if ($new) return (int) $wpdb->insert_id;
                // Er is al een poging. Alleen opnieuw als die aantoonbaar niet bij Meta is aangekomen.
                $again = SSC_Store::run("UPDATE $m SET status='reserved', target=%s, created=%d WHERE dedupe=%s AND status='error'", $phone, time(), $dedupe);
                return $again ? (int) $wpdb->get_var($wpdb->prepare("SELECT id FROM $m WHERE dedupe=%s", $dedupe)) : 0;
            });
            if (!$id) return 'skipped';
            $result = self::send_template($phone, $kind, $params, $button, $doc);
            self::settle($id, $result);
            self::warn_budget();
            if ($result['ok'] || $result['code'] === 'timeout') return 'sent';
            return in_array($result['code'], ['network', 'http_5xx'], true) ? 'retry' : 'failed';
        } catch (Throwable $e) {
            error_log('[sleepstore-core] bericht: ' . get_class($e));
            return 'retry';
        }
    }

    /** Eén mail per maand aan de winkel als 80 procent van de maandlimiet op is. */
    private static function warn_budget(): void {
        $max = (float) SSC_Store::setting('month_usd');
        $month = gmdate('Y-m', time() - 3 * HOUR_IN_SECONDS);
        if ($max <= 0 || self::month_usd() < 0.8 * $max || get_option('ssc_budget_mail') === $month) return;
        update_option('ssc_budget_mail', $month, false);
        SSC_Messages::mail_shop('WhatsApp: 80 procent van de maandlimiet is op', 'Er is deze maand $' . number_format(self::month_usd(), 2, ',', '.') . ' van $' . number_format($max, 2, ',', '.') . " gebruikt. Is de limiet bereikt, dan gaan inlogcodes en berichten over bestellingen per mail. Op de eerste van de maand begint de teller opnieuw.\n\nLimiet aanpassen: " . SSC_Admin::url('whatsapp'));
    }

    // Bestelberichten

    /** Zet een bericht over een bestelling in de wachtrij van WooCommerce (Action Scheduler), zodat afrekenen er nooit op wacht. */
    public static function queue_order(int $order_id, string $kind, int $delay = 0, int $attempt = 1): void {
        if (self::mode() === 'off' || !in_array($kind, (array) SSC_Store::setting('send'), true) || !function_exists('as_schedule_single_action')) return;
        as_schedule_single_action(time() + $delay, 'ssc_order_message', [$order_id, $kind, $attempt], 'sleepstore-core');
    }

    /** Verstuurt één bestelbericht, hooguit één keer per bestelling en soort. */
    public static function send_order(int $order_id, string $kind, int $attempt = 1): void {
        $o = wc_get_order($order_id);
        if (!$o instanceof WC_Order || !in_array($kind, (array) SSC_Store::setting('send'), true)) return;
        $phone = SSC_Phone::normalize((string) $o->get_billing_phone());
        if (!$phone || !$phone['whatsapp'] || !self::allowed_country($phone['digits'])) return;
        if ($kind === 'order_received' && !$o->has_status(['pending', 'on-hold'])) return; // intussen geannuleerd of al betaald
        if ($kind === 'order_paid' && (!$o->has_status('processing') || !$o->get_date_paid())) return; // Afgerond: de klant heeft hem al
        [$params, $button] = self::order_params($o, $kind);
        $result = self::deliver($phone['digits'], $kind, $params, $button, "$kind:$order_id");
        if ($result === 'retry' && $attempt < 4) self::queue_order($order_id, $kind, 300 * $attempt * $attempt, $attempt + 1);
    }

    /** 'delivery', 'pickup' of leeg als dat niet uit de bestelling blijkt. Ook voor de december site en de gewone winkel. */
    public static function fulfilment(WC_Order $o): string {
        foreach (['_ssh_fulfilment', '_ssd_fulfilment'] as $k) if (in_array($o->get_meta($k), ['delivery', 'pickup'], true)) return $o->get_meta($k);
        foreach ($o->get_shipping_methods() as $s) return in_array($s->get_method_id(), ['local_pickup', 'pickup_location'], true) ? 'pickup' : ($s->get_method_id() ? 'delivery' : '');
        return '';
    }

    /** De zaterdag na dit moment, in Suriname (altijd UTC min 3). Op zaterdag zelf: de week erna. Leeg als die dag al voorbij is. */
    public static function saturday(int $paid): string {
        $local = $paid - 3 * HOUR_IN_SECONDS;
        $day = $local + ((6 - (int) gmdate('w', $local)) ?: 7) * DAY_IN_SECONDS;
        if (gmdate('Ymd', $day) < gmdate('Ymd', time() - 3 * HOUR_IN_SECONDS)) return '';
        return 'zaterdag ' . gmdate('j', $day) . ' ' . ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'][(int) gmdate('n', $day) - 1];
    }

    /** Na betaling: hoe krijgt de klant zijn bestelling? Alleen wat zeker is. */
    private static function next_step(WC_Order $o): string {
        $ready = SSC_Unpaid::ready($o);
        if ($ready === 'none') return 'Hij is nog niet op voorraad. We sturen je een bericht zodra hij binnen is.';
        $how = self::fulfilment($o);
        $day = $how === 'delivery' && $o->get_date_paid() ? self::saturday($o->get_date_paid()->getTimestamp()) : '';
        if ($ready === '' || $how === '' || ($how === 'delivery' && $day === '')) return 'Op je bestelpagina zie je hoe je hem ontvangt.';
        if ($ready === 'some') return ($how === 'delivery' ? "Een deel bezorgen we $day." : 'Een deel kun je ophalen in Hermitage Mall, Unit 54.') . ' De rest is nog niet op voorraad. We sturen je een bericht zodra die binnen is.';
        return $how === 'delivery' ? "We bezorgen hem $day." : 'Je kunt hem ophalen in Hermitage Mall, Unit 54.';
    }

    /** Variabelen per sjabloon. Nooit een naam of adres: een typefout in het nummer stuurt het bericht naar een vreemde. */
    public static function order_params(WC_Order $o, string $kind): array {
        $number = self::param((string) $o->get_order_number(), 20);
        $link = $o->get_id() . '?key=' . $o->get_order_key();
        if ($kind === 'order_received') {
            $usd = (float) $o->get_total();
            $rate = fn(string $k) => (float) $o->get_meta($k);
            $whole = fn(float $v) => number_format(round($v, 0), 0, ',', '.');
            $amounts = [];
            if ($rate('_ssh_rate_srd') > 0) $amounts[] = 'SRD ' . $whole($usd * $rate('_ssh_rate_srd'));
            $amounts[] = 'USD ' . number_format($usd, 2, ',', '.');
            if ($rate('_ssh_rate_eur') > 0) $amounts[] = 'EUR ' . $whole($usd * $rate('_ssh_rate_eur'));
            return [[$number, self::param(implode(' of ', $amounts), 80)], $link];
        }
        if ($kind === 'order_ready') {
            return [[$number, self::fulfilment($o) === 'delivery' ? 'We bezorgen hem zaterdag.' : 'Je kunt hem ophalen in Hermitage Mall, Unit 54.'], null];
        }
        if ($kind === 'order_paid') return [[$number, self::next_step($o)], $link];
        if ($kind === 'payment_reminder') return [[$number, SSC_Expire::last_day($o)], $link];
        if ($kind === 'proof_rejected') return [[$number, SSC_Proof::why($o)], $link];
        if ($kind === 'invoice' || $kind === 'receipt') return [[$number], null];
        return [[$number], $link];
    }

    public static function hooks(): void {
        add_action('ssc_order_message', [self::class, 'send_order'], 10, 3);
        // Bij het bestellen zelf gaat er geen WhatsApp (besluit eigenaar, 2 januari 2027): pas als er betaald is.
        // In behandeling is betaald, Afgerond is betaald en meegenomen of bezorgd (besluit eigenaar, 2 januari 2027). Alleen bij het eerste
        // gaat er dus een bericht, ook als de winkel de status met de hand zet.
        add_action('woocommerce_order_status_processing', function ($id) {
            $o = wc_get_order($id);
            if ($o instanceof WC_Order && $o->get_meta('_ssh_source') && $o->get_date_paid()) self::queue_order($o->get_id(), 'order_paid');
        });
    }

    // Webhook van Meta: bezorgstatus en berichten van klanten (modules/betaalbewijs/whatsapp.php). Aanmelden met GET, meldingen met POST en een handtekening over de ruwe body.

    public static function webhook_get(WP_REST_Request $req) {
        $expected = self::conf('SLEEPSTORE_WA_VERIFY_TOKEN');
        $q = $req->get_query_params();
        $ok = $expected !== '' && ($q['hub_mode'] ?? '') === 'subscribe' && hash_equals($expected, (string) ($q['hub_verify_token'] ?? ''));
        if (!$ok) return new WP_REST_Response(null, 403);
        // Meta wil het getal kaal terug, niet als JSON tekst tussen aanhalingstekens.
        return (int) ($q['hub_challenge'] ?? 0);
    }

    public static function valid_signature(string $raw, string $header): bool {
        $secret = self::conf('SLEEPSTORE_WA_APP_SECRET');
        return $secret !== '' && hash_equals('sha256=' . hash_hmac('sha256', $raw, $secret), $header);
    }

    public static function webhook_post(WP_REST_Request $req) {
        $raw = (string) $req->get_body();
        if (strlen($raw) > 512000) return new WP_REST_Response(null, 413);
        if (!self::valid_signature($raw, (string) $req->get_header('x_hub_signature_256'))) return new WP_REST_Response(null, 401);
        $body = json_decode($raw, true);
        foreach ((array) ($body['entry'] ?? []) as $entry) {
            foreach ((array) ($entry['changes'] ?? []) as $change) {
                foreach ((array) ($change['value']['statuses'] ?? []) as $s) if (is_array($s)) self::apply_status($s);
                foreach ((array) ($change['value']['messages'] ?? []) as $m) if (is_array($m) && !self::apply_stop($m)) do_action('ssc_wa_message', $m);
            }
        }
        return ['ok' => true];
    }

    /** Wie STOP stuurt, krijgt geen aanbiedingen of vragen om een recensie meer. Inlogcodes en bestelberichten blijven. */
    private static function apply_stop(array $m): bool {
        $from = is_string($m['from'] ?? null) ? $m['from'] : '';
        $text = $m['text']['body'] ?? '';
        if (!ctype_digit($from) || !is_string($text) || !preg_match('/^\W*stop(\s+a\.?u\.?b\.?)?\W*$/iu', $text)) return false;
        do_action('ssc_stop', $from);
        $user = SSC_Store::owner($from);
        SSC_Store::log('wa_stop', $from, $user);
        if ($user) SSC_Login::consent($user, ['waMarketing' => false]);
        return true;
    }

    /** Meldingen komen dubbel en in willekeurige volgorde; de status gaat alleen vooruit. */
    private static function apply_status(array $s): void {
        $rank = ['sent' => 1, 'delivered' => 2, 'read' => 3, 'failed' => 4];
        $status = is_string($s['status'] ?? null) ? $s['status'] : '';
        $id = is_string($s['id'] ?? null) ? $s['id'] : '';
        if (!isset($rank[$status]) || $id === '' || strlen($id) > 190) return;
        $lower = array_keys(array_filter($rank, fn($r) => $r < $rank[$status]));
        if ($status === 'failed') $lower = ['sent'];
        if (!$lower) return;
        $in = "'" . implode("','", $lower) . "'";
        $n = SSC_Store::run('UPDATE ' . SSC_Store::t('message') . " SET status=%s, error=%d WHERE wamid=%s AND status IN ($in)", $status, (int) ($s['errors'][0]['code'] ?? 0), $id);
        if ($n && $status === 'failed') do_action('ssc_message_failed', $id);
    }
}
