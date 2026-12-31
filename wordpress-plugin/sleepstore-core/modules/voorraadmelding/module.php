<?php
/**
 * Bericht als een uitverkocht product weer binnen is: de klant laat een WhatsApp nummer achter en krijgt één bericht.
 *
 * Een aanmelding gaat van waiting (wacht) via queued (wordt verstuurd) naar sent. 'manual': dit nummer kan het systeem niet
 * bereiken, een medewerker stuurt het zelf. Zonder WhatsApp koppeling blijft alles op waiting staan en werkt de lijst met de hand.
 * We bewaren geen naam. Verstuurde aanmeldingen gaan na 90 dagen weg, wachtende na een jaar.
 */

if (!defined('ABSPATH')) exit;
require_once __DIR__ . '/../hulp.php';

final class SSC_Alerts {
    const DELAY = 600;  // na de voorraadwijziging, zodat een vergissing nog terug kan
    const BATCH = 20;   // berichten per ronde, in volgorde van aanmelden
    const PAUSE = 300;  // tussen twee rondes; daarna kijken we eerst of er nog voorraad is
    const PER_PHONE = 15;
    const CONSENT = 'Stuur mij één WhatsApp bericht als dit product weer op voorraad is.';

    private static function t(): string {
        return SSC_Store::t('alert');
    }

    /** Is dit product (of deze variatie, of bij 0 één van de variaties) nu echt op voorraad? */
    public static function in_stock(int $product_id, int $variation_id): bool {
        $p = wc_get_product($variation_id ?: $product_id);
        if (!$p || $p->get_status() !== 'publish') return false;
        if (!$p->is_type('variable')) return $p->get_stock_status() === 'instock';
        foreach ($p->get_children() as $id) if (self::in_stock($product_id, (int) $id)) return true;
        return false;
    }

    public static function add(array $in, string $source): array {
        $phone = SSC_Phone::normalize(SSC_Module::text($in['phone'] ?? '', 40));
        if (!$phone || !$phone['whatsapp']) throw new SSC_Error('ssc_phone', 'Vul een geldig WhatsApp nummer in.', 400);
        if (($in['consent'] ?? null) !== true) throw new SSC_Error('ssc_consent', 'Geef aan dat we je een bericht mogen sturen.', 400);
        $variation = absint($in['variationId'] ?? 0);
        $product = absint($in['productId'] ?? 0);
        $p = wc_get_product($variation ?: $product);
        if (!$p || $p->get_status() !== 'publish' || ($variation && (int) $p->get_parent_id() !== $product) || (!$variation && $p->is_type('variation'))) {
            throw new SSC_Error('ssc_product', 'Dit product kennen we niet.', 404);
        }
        if (self::in_stock($product, $variation)) throw new SSC_Error('ssc_in_stock', 'Dit product is gewoon op voorraad.', 409);
        if (!empty($in['ip'])) SSC_Module::throttle('alert:' . SSC_Module::text($in['ip'], 64), 20, HOUR_IN_SECONDS);
        global $wpdb;
        $d = $phone['digits'];
        $open = (int) $wpdb->get_var($wpdb->prepare('SELECT COUNT(*) FROM ' . self::t() . " WHERE phone=%s AND status IN ('waiting','manual')", $d));
        if ($open >= self::PER_PHONE) throw new SSC_Error('ssc_limit', 'Er staan al veel meldingen op dit nummer. Bel ons gerust, dan helpen we je verder.', 429);
        // Opnieuw aanmelden na een bericht zet dezelfde rij weer op wachten. Wie al wacht houdt zijn plek.
        SSC_Store::run('INSERT INTO ' . self::t() . " (product_id, variation_id, phone, source, consent, status, created) VALUES (%d,%d,%s,%s,%s,'waiting',%d)
            ON DUPLICATE KEY UPDATE created=IF(status IN ('sent','failed'),VALUES(created),created), consent=VALUES(consent), status=IF(status IN ('sent','failed'),'waiting',status)",
            $product, $variation, $d, $source, self::CONSENT, time());
        return ['ok' => true]; // hetzelfde antwoord of het nummer er al stond of niet
    }

    /** Op verzoek van de klant: alles van dit nummer weg. */
    public static function forget(string $raw): string {
        $phone = SSC_Phone::normalize($raw);
        if (!$phone) throw new SSC_Error('ssc_phone', 'Dit nummer herkennen we niet.', 400);
        return SSC_Store::run('DELETE FROM ' . self::t() . ' WHERE phone=%s', $phone['digits']) . ' aanmeldingen verwijderd.';
    }

    /** WhatsApp aan, en de schakelaar op de tab WhatsApp ook. */
    private static function auto(): bool {
        return SSC_WhatsApp::mode() !== 'off' && SSC_Store::setting('stock_send');
    }

    // Versturen

    /** Volgend moment tussen 8 en 21 uur in Suriname (het hele jaar UTC min 3): niemand 's nachts wakker maken. */
    public static function daytime(int $ts): int {
        $local = $ts - 3 * HOUR_IN_SECONDS;
        $hour = (int) gmdate('G', $local);
        if ($hour >= 8 && $hour < 21) return $ts;
        $midnight = $local - $local % DAY_IN_SECONDS + ($hour >= 21 ? DAY_IN_SECONDS : 0);
        return $midnight + 11 * HOUR_IN_SECONDS;
    }

    public static function schedule(int $product_id, int $delay = self::DELAY): void {
        if (!self::auto() || !function_exists('as_schedule_single_action')) return;
        global $wpdb;
        if (!$wpdb->get_var($wpdb->prepare('SELECT 1 FROM ' . self::t() . " WHERE product_id=%d AND status='waiting' LIMIT 1", $product_id))) return;
        if (as_next_scheduled_action('ssc_alert_run', [$product_id], 'sleepstore-core') && $delay === self::DELAY) return;
        as_schedule_single_action(self::daytime(time() + $delay), 'ssc_alert_run', [$product_id], 'sleepstore-core');
    }

    public static function stock_changed($id, $status, $product = null): void {
        if ($status !== 'instock') return;
        $p = $product instanceof WC_Product ? $product : wc_get_product($id);
        if ($p) self::schedule((int) ($p->get_parent_id() ?: $p->get_id()));
    }

    /** Eén ronde voor een product. */
    public static function run(int $product_id): void {
        if (!self::auto()) return;
        global $wpdb;
        $done = 0;
        $after = 0;
        $retry = false;
        while ($done < self::BATCH) {
            $a = $wpdb->get_row($wpdb->prepare('SELECT * FROM ' . self::t() . " WHERE product_id=%d AND status='waiting' AND id>%d ORDER BY id LIMIT 1", $product_id, $after));
            if (!$a) break;
            $after = (int) $a->id;
            if (!self::in_stock($product_id, (int) $a->variation_id)) continue;
            if (!SSC_WhatsApp::allowed_country($a->phone)) {
                self::mark($a->id, 'manual');
                continue;
            }
            // Claimen: een tweede ronde tegelijk slaat deze rij over.
            if (!SSC_Store::run('UPDATE ' . self::t() . " SET status='queued', tried=%d WHERE id=%d AND status='waiting'", time(), $a->id)) continue;
            $p = wc_get_product((int) $a->variation_id ?: $product_id);
            $result = SSC_WhatsApp::deliver($a->phone, 'back_in_stock', [SSC_WhatsApp::param($p->get_name(), 80)], self::path($product_id), self::dedupe($a));
            $done++;
            if ($result === 'sent' || $result === 'failed') {
                self::mark($a->id, $result);
                continue;
            }
            // Maandlimiet bereikt of Meta onbereikbaar: terug in de rij en later verder.
            self::mark($a->id, self::was_sent($a) ? 'sent' : 'waiting');
            $retry = true;
            break;
        }
        if ($retry) self::schedule($product_id, HOUR_IN_SECONDS);
        elseif ($done >= self::BATCH) self::schedule($product_id, self::PAUSE);
    }

    private static function dedupe(object $a): string {
        return "alert:{$a->id}:{$a->created}";
    }

    private static function was_sent(object $a): bool {
        global $wpdb;
        return (bool) $wpdb->get_var($wpdb->prepare('SELECT 1 FROM ' . SSC_Store::t('message') . " WHERE dedupe=%s AND status<>'error'", self::dedupe($a)));
    }

    private static function mark($id, string $status): void {
        SSC_Store::run('UPDATE ' . self::t() . ' SET status=%s, sent=%d WHERE id=%d', $status, $status === 'sent' ? time() : 0, $id);
    }

    /** Het deel van de link na het domein, voor de knop in het sjabloon. */
    private static function path(int $product_id): string {
        return ltrim((string) apply_filters('ssc_product_path', (string) wp_parse_url((string) get_permalink($product_id), PHP_URL_PATH), $product_id), '/') ?: '/';
    }

    public static function daily(): void {
        global $wpdb;
        $now = time();
        // Halverwege gestopt: staat het bericht in de administratie, dan is het weg; anders opnieuw in de rij.
        foreach ($wpdb->get_results($wpdb->prepare('SELECT * FROM ' . self::t() . " WHERE status='queued' AND tried<%d", $now - HOUR_IN_SECONDS)) as $a) self::mark($a->id, self::was_sent($a) ? 'sent' : 'waiting');
        SSC_Store::run('DELETE FROM ' . self::t() . " WHERE (status IN ('sent','failed') AND created<%d AND sent<%d) OR created<%d", $now - 90 * DAY_IN_SECONDS, $now - 90 * DAY_IN_SECONDS, $now - YEAR_IN_SECONDS);
        // Vangnet voor voorraad die buiten WooCommerce om is gewijzigd en voor als WhatsApp later pas aan gaat.
        foreach ($wpdb->get_col('SELECT DISTINCT product_id FROM ' . self::t() . " WHERE status='waiting'") as $id) if (self::in_stock((int) $id, 0)) self::schedule((int) $id);
    }

    /** Aanmeldingen van de december site overnemen. Herhaalbaar; daar verandert niets. */
    public static function import_leads(): string {
        global $wpdb;
        $leads = $wpdb->prefix . 'sleepstore_leads';
        if ($wpdb->get_var($wpdb->prepare('SHOW TABLES LIKE %s', $wpdb->esc_like($leads))) !== $leads) throw new SSC_Error('ssc_leads', 'De lijst van de december site is hier niet gevonden.', 404);
        $new = $skip = 0;
        // Elke aanmelding hooguit één keer overnemen: wie daarna STOP stuurde of is verwijderd, komt niet terug.
        $last = (int) get_option('ssc_leads_last');
        foreach ($wpdb->get_results($wpdb->prepare("SELECT * FROM $leads WHERE status='active' AND id>%d ORDER BY id", $last)) as $l) {
            $last = (int) $l->id;
            $phone = SSC_Phone::normalize((string) $l->phone);
            $id = (int) wc_get_product_id_by_sku($l->product_sku);
            $p = $id ? wc_get_product($id) : null;
            $stop = $phone && $wpdb->get_var($wpdb->prepare('SELECT 1 FROM ' . SSC_Store::t('log') . " WHERE type='wa_stop' AND subject=%s LIMIT 1", $phone['digits']));
            if (!$phone || !$phone['whatsapp'] || !$p || $stop) {
                $skip++;
                continue;
            }
            $n = SSC_Store::run('INSERT IGNORE INTO ' . self::t() . " (product_id, variation_id, phone, source, consent, status, created) VALUES (%d,%d,%s,'december',%s,'waiting',%d)",
                $p->get_parent_id() ?: $id, $p->get_parent_id() ? $id : 0, $phone['digits'], $l->consent_text, strtotime($l->created_at . ' UTC'));
            $n ? $new++ : $skip++;
        }
        update_option('ssc_leads_last', $last, false);
        return "$new nieuw overgenomen, $skip overgeslagen (stonden er al, stuurden STOP, of nummer of product onbekend).";
    }

    // Beheer

    public static function admin(): void {
        global $wpdb;
        echo '<p>Klanten die een bericht willen als een product weer binnen is.</p>';
        if (!self::auto()) echo '<p>Vanzelf versturen staat uit. Aanmeldingen blijven bewaard. Is een product binnen, dan kun je hieronder zelf een bericht openen en daarna op Verstuurd klikken.</p>';
        $sum = $wpdb->get_results('SELECT product_id, variation_id, SUM(status=\'waiting\') wacht, SUM(status=\'manual\') zelf, SUM(status=\'sent\') weg FROM ' . self::t() . ' GROUP BY product_id, variation_id ORDER BY wacht DESC LIMIT 100');
        SSC_Module::table(['Product', 'Wachten', 'Zelf versturen', 'Verstuurd', 'Nu op voorraad'], array_map(function ($r) {
            $p = wc_get_product((int) $r->variation_id ?: (int) $r->product_id);
            return [$p ? $p->get_name() : "Product {$r->product_id}", $r->wacht, $r->zelf, $r->weg, self::in_stock((int) $r->product_id, (int) $r->variation_id) ? 'ja' : 'nee'];
        }, $sum), 'Er heeft zich nog niemand aangemeld.');
        $hand = [];
        $where = !self::auto() ? "'waiting','manual'" : "'manual'";
        foreach ($wpdb->get_results('SELECT * FROM ' . self::t() . " WHERE status IN ($where) ORDER BY id LIMIT 300") as $a) {
            if (!self::in_stock((int) $a->product_id, (int) $a->variation_id)) continue;
            $p = wc_get_product((int) $a->variation_id ?: (int) $a->product_id);
            $text = 'Goed nieuws! ' . $p->get_name() . ' is weer op voorraad bij SleepStore. ' . get_permalink((int) $a->product_id);
            $hand[] = [
                $p->get_name(), SSC_Phone::display($a->phone), SSC_Module::date((int) $a->created),
                ['html' => '<a class="button" target="_blank" rel="noopener" href="' . esc_url('https://wa.me/' . $a->phone . '?text=' . rawurlencode($text)) . '">Open WhatsApp</a>'],
                ['html' => SSC_Module::form('alert_sent', '<input type="hidden" name="id" value="' . (int) $a->id . '">', 'Verstuurd')],
            ];
        }
        if ($hand) {
            SSC_Module::split('Zelf een bericht sturen');
            SSC_Module::table(['Product', 'Nummer', 'Aangemeld', '', ''], $hand);
        }
        SSC_Module::split('Beheer');
        echo '<div class="ssc-knoppen">' . SSC_Module::popup('Nummer verwijderen', 'Aanmeldingen van een nummer verwijderen', SSC_Module::form('alert_forget', '<label>Nummer <input type="tel" name="phone" required></label>', 'Verwijderen', true), 'button')
            . SSC_Module::form('alert_import', '', 'Aanmeldingen van de december site overnemen') . '</div>';
    }

    public static function boot(): void {
        SSC_Module::tables('alerts', '1', fn($c) => ['alert' => 'CREATE TABLE ' . self::t() . " (
            id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
            product_id bigint(20) unsigned NOT NULL,
            variation_id bigint(20) unsigned NOT NULL DEFAULT 0,
            phone varchar(15) NOT NULL,
            source varchar(10) NOT NULL DEFAULT 'site',
            consent text NOT NULL,
            status varchar(10) NOT NULL DEFAULT 'waiting',
            created bigint(20) unsigned NOT NULL,
            tried bigint(20) unsigned NOT NULL DEFAULT 0,
            sent bigint(20) unsigned NOT NULL DEFAULT 0,
            PRIMARY KEY  (id),
            UNIQUE KEY wish (phone,product_id,variation_id),
            KEY todo (product_id,status)
        ) $c;"]);
        // Marketing volgens Meta, dus duurder: het bericht nodigt uit tot kopen.
        add_filter('ssc_templates', fn($t) => $t + ['back_in_stock' => ['name' => 'sleepstore_weer_op_voorraad', 'marketing' => true]]);
        add_action('woocommerce_product_set_stock_status', [self::class, 'stock_changed'], 10, 3);
        add_action('woocommerce_variation_set_stock_status', [self::class, 'stock_changed'], 10, 3);
        add_action('ssc_alert_run', [self::class, 'run']);
        // Klant stuurt STOP: ook de aanmeldingen van dat nummer weg.
        add_action('ssc_stop', fn($phone) => SSC_Store::run('DELETE FROM ' . self::t() . " WHERE phone=%s AND status IN ('waiting','manual')", $phone));
        add_action('ssc_daily', [self::class, 'daily']);
        SSC_Module::route('POST', '/stock-alert', fn($req) => self::add(SSC_Module::body($req), 'site'));
        SSC_Module::section('voorraad', '', [self::class, 'admin']);
        SSC_Module::todo(function () {
            global $wpdb;
            $r = $wpdb->get_row('SELECT product_id, variation_id, COUNT(*) n FROM ' . self::t() . " WHERE status='waiting' GROUP BY product_id, variation_id ORDER BY n DESC LIMIT 1");
            if (!$r || !($p = wc_get_product((int) $r->variation_id ?: (int) $r->product_id))) return [];
            return [[($r->n == 1 ? '1 klant wacht' : "{$r->n} klanten wachten") . ' op ' . $p->get_name(), SSC_WhatsApp::mode() === 'off' ? 'WhatsApp staat uit, dus stuur zelf een bericht als het binnen is.' : 'Ze krijgen vanzelf bericht zodra je de voorraad ophoogt.', 'Bekijk lijst', SSC_Admin::url('voorraad')]];
        });
        SSC_Module::action('alert_sent', function (array $p) {
            self::mark(absint($p['id'] ?? 0), 'sent');
            return 'Gemarkeerd als verstuurd.';
        });
        SSC_Module::action('alert_forget', fn(array $p) => self::forget(SSC_Module::text($p['phone'] ?? '', 40)));
        SSC_Module::action('alert_import', fn() => self::import_leads());
    }
}

SSC_Module::register('voorraadmelding', 'Bericht als een product weer op voorraad is', [SSC_Alerts::class, 'boot']);
