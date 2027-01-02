<?php
/**
 * Meta Purchase: meldt een aankoop bij Meta (Conversions API) als SleepStore de betaling heeft bevestigd. Nooit bij bestellen: met een
 * bankoverschrijving is dat nog geen verkoop. Alleen bestellingen van de nieuwe site, en alleen als de klant toestemming gaf.
 *
 * Gaat via de achtergrondtaken van WooCommerce, dus Meta kan nooit een bestelling of de winkel ophouden. Eén keer per bestelling: de
 * uitkomst staat in _ssc_meta_purchase en het vaste event_id laat Meta een herhaling herkennen.
 *
 * Uit tot er in wp-config.php sleutels staan. Buiten de echte winkel (WP_ENVIRONMENT_TYPE) alleen met een testcode.
 * Nagelezen bij Meta: event_time hooguit 7 dagen oud, event_source_url en client_user_agent horen bij een website event.
 */

if (!defined('ABSPATH')) exit;
require_once __DIR__ . '/../hulp.php';

final class SSC_Meta {
    const VERSION = 'v26.0';
    const DONE = '_ssc_meta_purchase'; // sent:<tijd> | skipped:<reden> | failed:<code>
    const WAIT = 300;                  // even tijd om een vergissing (verkeerde bestelling op betaald) terug te zetten
    const TRIES = 6;
    const MAX_AGE = 7 * DAY_IN_SECONDS - HOUR_IN_SECONDS;

    private static function conf(string $name): string {
        return defined($name) ? trim((string) constant($name)) : '';
    }

    /** off, test (alleen Test Events bij Meta) of live. */
    public static function mode(): string {
        // Alleen voor de test in een lokale winkel, waar elk verzoek wordt opgevangen.
        if (wp_get_environment_type() === 'local' && ($m = apply_filters('ssc_meta_mode', ''))) return $m;
        if (!ctype_digit(self::conf('SLEEPSTORE_META_DATASET_ID')) || self::conf('SLEEPSTORE_META_TOKEN') === '') return 'off';
        if (self::conf('SLEEPSTORE_META_TEST_CODE') !== '') return 'test';
        return wp_get_environment_type() === 'production' ? 'live' : 'off';
    }

    /** Besteld op de site, ook als de klant daarna aan de kassa betaalt. Een gewone verkoop in de winkel niet. */
    private static function ours($o): bool {
        return $o instanceof WC_Order && $o->get_meta('_ssh_source');
    }

    public static function queue($order_id, int $attempt = 1, int $delay = self::WAIT): void {
        if (self::mode() === 'off' || !function_exists('as_schedule_single_action')) return;
        $o = wc_get_order($order_id);
        if (!self::ours($o) || self::finished($o)) return;
        $args = [(int) $order_id, $attempt];
        if (!as_has_scheduled_action('ssc_meta_purchase', $args, 'sleepstore-core')) as_schedule_single_action(time() + $delay, 'ssc_meta_purchase', $args, 'sleepstore-core');
    }

    private static function finished(WC_Order $o): bool {
        $v = (string) $o->get_meta(self::DONE);
        return $v !== '' && !str_starts_with($v, 'failed:');
    }

    /** Wat er naar Meta gaat, of de reden waarom niet. Nooit naam of adres; mail en nummer alleen gehasht. */
    public static function event(WC_Order $o): array|string {
        $paid = $o->get_date_paid();
        if (!$paid || !$o->has_status(['processing', 'completed'])) return 'unpaid';
        if ($o->get_meta('_ssh_consent') !== 'granted') return 'consent';
        if ($o->get_currency() !== 'USD') return 'currency';
        if ($paid->getTimestamp() < time() - self::MAX_AGE) return 'old';
        $value = round((float) $o->get_total() - (float) $o->get_total_refunded(), 2);
        if ($value <= 0) return 'refunded';
        $hash = fn(string $v) => hash('sha256', $v);
        $mail = strtolower(trim($o->get_billing_email()));
        $phone = SSC_Phone::normalize($o->get_billing_phone());
        $user = array_filter([
            'em' => is_email($mail) ? [$hash($mail)] : null,
            'ph' => $phone ? [$hash($phone['digits'])] : null,
            'fbp' => (string) $o->get_meta('_ssh_fbp'),
            'fbc' => (string) $o->get_meta('_ssh_fbc'),
            'client_ip_address' => rest_is_ip_address((string) $o->get_meta('_ssh_client_ip')) ?: null,
            'client_user_agent' => (string) $o->get_meta('_ssh_user_agent'),
        ]);
        $contents = [];
        foreach ($o->get_items() as $i) {
            $qty = max(1, $i->get_quantity());
            $contents[] = ['id' => (string) ($i->get_variation_id() ?: $i->get_product_id()), 'quantity' => $qty, 'item_price' => round(((float) $i->get_total() + (float) $i->get_total_tax()) / $qty, 2)];
        }
        // Zonder het deel na het vraagteken: daar kan iets van de klant in staan. Alleen een adres van de eigen site.
        $url = strtok((string) $o->get_meta('_wc_order_attribution_session_entry'), '?#');
        $host = fn($u) => preg_replace('/^www\./', '', (string) wp_parse_url((string) $u, PHP_URL_HOST));
        return [
            'event_name' => 'Purchase',
            'event_time' => $paid->getTimestamp(),
            'event_id' => 'purchase-' . $o->get_id(),
            'action_source' => 'website',
            'event_source_url' => $url && $host($url) === $host(SleepStore_Core::site_url()) ? $url : SleepStore_Core::site_url(),
            'user_data' => $user,
            'custom_data' => ['currency' => 'USD', 'value' => $value, 'order_id' => (string) $o->get_id(), 'content_type' => 'product', 'content_ids' => array_column($contents, 'id'), 'contents' => $contents, 'num_items' => array_sum(array_column($contents, 'quantity'))],
        ];
    }

    /** ok, of een code; 'retry' = later opnieuw heeft zin. Nooit inhoud of sleutel in het logboek. */
    private static function post(array $event): array {
        $test = self::conf('SLEEPSTORE_META_TEST_CODE');
        $res = wp_remote_post('https://graph.facebook.com/' . (self::conf('SLEEPSTORE_META_VERSION') ?: self::VERSION) . '/' . self::conf('SLEEPSTORE_META_DATASET_ID') . '/events', [
            'timeout' => 10,
            'redirection' => 0,
            'headers' => ['Authorization' => 'Bearer ' . self::conf('SLEEPSTORE_META_TOKEN'), 'Content-Type' => 'application/json'],
            'body' => wp_json_encode(['data' => [$event]] + ($test !== '' ? ['test_event_code' => $test] : [])),
        ]);
        if (is_wp_error($res)) return ['ok' => false, 'retry' => true, 'code' => 'network'];
        $status = (int) wp_remote_retrieve_response_code($res);
        $body = json_decode((string) wp_remote_retrieve_body($res), true);
        if ($status === 200 && (int) ($body['events_received'] ?? 0) === 1) return ['ok' => true];
        $code = is_int($body['error']['code'] ?? null) ? $body['error']['code'] : 0;
        return ['ok' => false, 'retry' => $status >= 500 || $status === 429 || $status === 200 || !empty($body['error']['is_transient']), 'code' => "http_{$status}_$code"];
    }

    public static function send(int $order_id, int $attempt = 1): string {
        if (self::mode() === 'off') return 'off';
        return SSC_Store::lock("meta:$order_id", function () use ($order_id, $attempt) {
            $o = SSC_Store::fresh_order($order_id);
            if (!self::ours($o)) return 'skip';
            if (self::finished($o)) return 'done';
            $event = self::event($o);
            // Niet (meer) betaald: niets vastleggen, want hij kan later alsnog betaald worden.
            if ($event === 'unpaid') return 'unpaid';
            if (is_string($event)) return self::mark($o, "skipped:$event");
            $r = self::post($event);
            // Met een testcode staat hij alleen bij Test Events: de echte moet later nog kunnen.
            if ($r['ok']) return self::mode() === 'test' ? 'test' : self::mark($o, 'sent:' . time());
            error_log("[sleepstore-core] meta purchase {$r['code']}");
            if ($r['retry'] && $attempt < self::TRIES) self::queue($order_id, $attempt + 1, 300 * 3 ** ($attempt - 1)); // 5 minuten tot ruim 6 uur
            else self::mark($o, "failed:{$r['code']}");
            return 'failed';
        });
    }

    private static function mark(WC_Order $o, string $value): string {
        $o->update_meta_data(self::DONE, $value);
        $o->save_meta_data();
        return $value;
    }

    private static function recent(): array {
        return wc_get_orders(['type' => 'shop_order', 'status' => ['processing', 'completed'], 'date_paid' => '>' . (time() - 30 * DAY_IN_SECONDS), 'meta_key' => '_ssh_source', 'meta_compare' => 'EXISTS', 'limit' => 500]);
    }

    /** Vangnet, elke dag: betaald in de laatste week en nog niet gemeld, of mislukt (bijvoorbeeld door een verlopen sleutel). */
    public static function daily(): void {
        if (self::mode() !== 'live') return;
        foreach (self::recent() as $o) if (!self::finished($o) && $o->get_date_paid()->getTimestamp() > time() - self::MAX_AGE) self::queue($o->get_id(), 1, 60);
    }

    public static function admin(): void {
        $n = ['sent' => 0, 'consent' => 0, 'failed' => 0, 'open' => 0];
        foreach (self::recent() as $o) {
            $v = (string) $o->get_meta(self::DONE);
            $k = match (true) { str_starts_with($v, 'sent:') => 'sent', $v === 'skipped:consent' => 'consent', str_starts_with($v, 'failed:') => 'failed', $v === '' => 'open', default => null };
            if ($k) $n[$k]++;
        }
        echo '<p>' . match (self::mode()) {
            'live' => 'Betaalde bestellingen van de site gaan naar Meta, als de klant dat goed vond.',
            'test' => 'Er staat een testcode: meldingen gaan alleen naar Test Events bij Meta. Haal de testcode weg zodra dat klopt.',
            default => 'Uit. De sleutels staan nog niet in wp-config.php, of dit is een testkopie.',
        } . '</p><dl class="ssc-cijfers">';
        foreach (['Gemeld' => $n['sent'], 'Geen toestemming' => $n['consent'], 'Nog niet gemeld' => $n['open'], 'Mislukt' => $n['failed']] as $k => $v) echo '<div><dt>' . $k . '</dt><dd>' . (int) $v . '</dd></div>';
        echo '</dl><p>Betaald in de afgelopen 30 dagen.</p>';
    }

    public static function boot(): void {
        foreach (['woocommerce_order_status_processing', 'woocommerce_order_status_completed', 'woocommerce_payment_complete'] as $h) add_action($h, fn($id) => self::queue($id));
        add_action('ssc_meta_purchase', fn($id, $attempt = 1) => self::send((int) $id, (int) $attempt), 10, 2);
        add_action('ssc_daily', [self::class, 'daily']);
        SSC_Module::section('instellingen', 'Aankopen melden bij Meta', [self::class, 'admin']);
        SSC_Module::todo(function () {
            if (self::mode() !== 'live') return [];
            $n = count(wc_get_orders(['type' => 'shop_order', 'meta_key' => self::DONE, 'meta_value' => 'failed:', 'meta_compare' => 'LIKE', 'date_paid' => '>' . (time() - self::MAX_AGE), 'limit' => 50, 'return' => 'ids']));
            return $n ? [[$n === 1 ? '1 aankoop kwam niet aan bij Meta' : "$n aankopen kwamen niet aan bij Meta", 'Meestal is de sleutel verlopen. Na een nieuwe sleutel gaan ze vanzelf opnieuw, tot 7 dagen na de betaling.', 'Instellingen', SSC_Admin::url('instellingen'), 'kort' => 'Aankopen komen niet aan bij Meta']] : [];
        });
    }
}

SSC_Module::register('meta', 'Aankopen melden bij Meta', [SSC_Meta::class, 'boot']);
