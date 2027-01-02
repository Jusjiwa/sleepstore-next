<?php
/**
 * Aanbevelingen meten: hoe vaak is een aanbeveling getoond, toegevoegd en echt verkocht. Alleen opgeteld per dag en per paar
 * producten, nooit wie het was. Wat er wordt aanbevolen kiest de site; dit laat zien wat werkt, zodat je dat kunt bijstellen.
 *
 * Getoond en toegevoegd stuurt de site (POST /reco-log). Verkocht komt uit WooCommerce zelf: de bestelregel heeft _ssc_reco
 * (plek:product) en telt pas mee als de bestelling betaald is.
 */

if (!defined('ABSPATH')) exit;
require_once __DIR__ . '/../hulp.php';

final class SSC_Reco {
    const PLACES = ['cart' => 'Winkelmand', 'product' => 'Productpagina', 'checkout' => 'Afrekenen'];
    const MAX_EVENTS = 20;
    const MAX_DAY = 3000; // verschillende paren per dag; daarboven is het een robot

    private static function t(): string {
        return SSC_Store::t('reco');
    }

    public static function add(array $in): array {
        global $wpdb;
        $day = wp_date('Y-m-d');
        $full = null;
        foreach (array_slice(is_array($in['events'] ?? null) ? $in['events'] : [], 0, self::MAX_EVENTS) as $e) {
            if (!is_array($e)) continue;
            [$type, $place, $from, $to] = [$e['type'] ?? '', $e['place'] ?? '', $e['from'] ?? 0, $e['to'] ?? 0];
            if (!in_array($type, ['shown', 'added'], true) || !is_string($place) || !isset(self::PLACES[$place]) || !is_int($from) || !is_int($to) || $from < 0 || $to < 1 || $from === $to) continue;
            $col = $type === 'shown' ? 'shown' : 'added';
            if (SSC_Store::run('UPDATE ' . self::t() . " SET $col=$col+1 WHERE day=%s AND place=%s AND from_id=%d AND to_id=%d", $day, $place, $from, $to)) continue;
            $full ??= (int) $wpdb->get_var($wpdb->prepare('SELECT COUNT(*) FROM ' . self::t() . ' WHERE day=%s', $day)) >= self::MAX_DAY;
            // Alleen producten die echt te koop zijn: anders vult een verzonnen nummer de lijst.
            if ($full || get_post_type($to) !== 'product' || ($from && get_post_type($from) !== 'product')) continue;
            SSC_Store::run('INSERT INTO ' . self::t() . " (day, place, from_id, to_id, $col) VALUES (%s,%s,%d,%d,1) ON DUPLICATE KEY UPDATE $col=$col+1", $day, $place, $from, $to);
        }
        return ['ok' => true];
    }

    /** Verkocht via een aanbeveling, per paar: [plek:van:naar => [aantal, dollars]]. */
    private static function sold(int $days): array {
        global $wpdb;
        $out = [];
        $items = $wpdb->get_results("SELECT i.order_id, i.order_item_id, m.meta_value FROM {$wpdb->prefix}woocommerce_order_itemmeta m JOIN {$wpdb->prefix}woocommerce_order_items i ON i.order_item_id=m.order_item_id WHERE m.meta_key='_ssc_reco' ORDER BY i.order_item_id DESC LIMIT 2000");
        foreach ($items as $r) {
            if (!preg_match('/^(cart|product|checkout):(\d{1,10})$/D', (string) $r->meta_value, $m)) continue;
            $o = wc_get_order((int) $r->order_id);
            if (!$o instanceof WC_Order || !$o->is_paid() || !$o->get_date_paid() || $o->get_date_paid()->getTimestamp() < time() - $days * DAY_IN_SECONDS) continue;
            $i = $o->get_item((int) $r->order_item_id);
            if (!$i instanceof WC_Order_Item_Product) continue;
            $qty = $i->get_quantity() + $o->get_qty_refunded_for_item($i->get_id()); // terugbetaald is negatief
            if ($qty <= 0) continue;
            $k = "{$m[1]}:{$m[2]}:{$i->get_product_id()}";
            $out[$k] = [($out[$k][0] ?? 0) + $qty, ($out[$k][1] ?? 0) + (float) $i->get_total() + (float) $i->get_total_tax() - (float) $o->get_total_refunded_for_item($i->get_id())];
        }
        return $out;
    }

    /** Per paar, het meest getoond eerst. */
    public static function report(int $days = 30): array {
        global $wpdb;
        $sold = self::sold($days);
        $rows = [];
        foreach ($wpdb->get_results($wpdb->prepare('SELECT place, from_id, to_id, SUM(shown) shown, SUM(added) added FROM ' . self::t() . ' WHERE day>=%s GROUP BY place, from_id, to_id', wp_date('Y-m-d', time() - $days * DAY_IN_SECONDS))) as $r) {
            $rows["$r->place:$r->from_id:$r->to_id"] = ['shown' => (int) $r->shown, 'added' => (int) $r->added];
        }
        foreach ($sold as $k => $s) $rows[$k] ??= ['shown' => 0, 'added' => 0];
        $name = fn(int $id) => $id ? (($p = wc_get_product($id)) ? $p->get_name() : "product $id") : 'de hele winkelmand';
        $out = [];
        foreach ($rows as $k => $r) {
            [$place, $from, $to] = explode(':', $k);
            $out[] = ['place' => self::PLACES[$place], 'from' => $name((int) $from), 'to' => $name((int) $to)] + $r + ['sold' => $sold[$k][0] ?? 0, 'usd' => round($sold[$k][1] ?? 0, 2)];
        }
        usort($out, fn($a, $b) => [$b['shown'], $b['sold']] <=> [$a['shown'], $a['sold']]);
        return array_slice($out, 0, 60);
    }

    public static function admin(): void {
        $rows = self::report();
        SSC_Module::split('Wat werkt', 'De afgelopen 30 dagen. Verkocht telt pas als de bestelling betaald is. Onder de honderd keer getoond zegt een percentage nog weinig.');
        SSC_Module::table(['Waar', 'Bij', 'Aanbevolen', 'Getoond', 'Toegevoegd', 'Verkocht', 'Omzet in dollar'], array_map(fn($r) => [
            $r['place'], $r['from'], $r['to'], $r['shown'], $r['added'] . ($r['shown'] >= 100 ? ' (' . round(100 * $r['added'] / $r['shown']) . '%)' : ''), $r['sold'], number_format($r['usd'], 2, ',', '.'),
        ], $rows), 'Nog niets gemeten. De site stuurt dit zodra hij aanbevelingen toont.');
    }

    public static function boot(): void {
        SSC_Module::tables('reco', '1', fn($c) => ['reco' => 'CREATE TABLE ' . self::t() . " (
            day date NOT NULL,
            place varchar(10) NOT NULL,
            from_id bigint(20) unsigned NOT NULL,
            to_id bigint(20) unsigned NOT NULL,
            shown int(10) unsigned NOT NULL DEFAULT 0,
            added int(10) unsigned NOT NULL DEFAULT 0,
            PRIMARY KEY  (day,place,from_id,to_id)
        ) $c;"]);
        add_action('ssc_daily', fn() => SSC_Store::run('DELETE FROM ' . self::t() . ' WHERE day<%s', wp_date('Y-m-d', time() - 2 * YEAR_IN_SECONDS)));
        SSC_Module::route('POST', '/reco-log', fn($req) => self::add(SSC_Module::body($req)));
        SSC_Module::section('aanbevelingen', '', [self::class, 'admin']);
    }
}

SSC_Module::register('aanbevelingen', 'Aanbevelingen meten', [SSC_Reco::class, 'boot']);
