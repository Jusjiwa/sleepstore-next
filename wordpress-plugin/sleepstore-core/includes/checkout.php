<?php
/**
 * Hooguit één bestelling per checkout id. De site stuurt bij elke poging hetzelfde id mee (_ssh_checkout_id); de database
 * laat er maar één door, ook bij twee verzoeken op precies hetzelfde moment. Zo hangt het herkennen van een dubbele
 * bestelling niet meer af van het mailadres.
 */

if (!defined('ABSPATH')) exit;

final class SSC_Checkout {
    const BUSY = 60; // zo lang mag het aanmaken duren voor een volgende poging het overneemt
    const INACTIVE = ['cancelled', 'failed', 'refunded', 'trash', 'checkout-draft', 'auto-draft'];

    private static string $claimed = '';

    private static function id($v): string {
        return is_string($v) && preg_match('/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/Di', $v) ? strtolower($v) : '';
    }

    public static function hooks(): void {
        add_filter('woocommerce_rest_pre_insert_shop_order_object', function ($order, $req, $creating) {
            if (!$creating || !$order instanceof WC_Order) return $order;
            $id = self::id($order->get_meta('_ssh_checkout_id'));
            if ($id === '') return $order;
            try {
                if (!self::claim($id)) return new WP_Error('ssc_duplicate', 'Deze bestelling bestaat al.', ['status' => 409]);
            } catch (SSC_Error $e) {
                return $e->rest();
            }
            self::$claimed = $id;
            return $order;
        }, 10, 3);
        // Pas vastleggen als WooCommerce helemaal klaar is: eerder klopt het totaal nog niet.
        add_action('woocommerce_rest_insert_shop_order_object', function ($order, $req, $creating) {
            if (!$creating || self::$claimed === '' || !$order instanceof WC_Order) return;
            // Lukt dit niet, dan bestaat de bestelling toch: state() vindt hem later terug.
            try {
                SSC_Store::run('UPDATE ' . SSC_Store::t('checkout') . ' SET order_id=%d WHERE checkout_id=%s AND order_id=0', $order->get_id(), self::$claimed);
            } catch (SSC_Error $e) { /* zie hierboven */ }
            self::$claimed = '';
        }, 5, 3);
        // Geweigerd door WooCommerce, bijvoorbeeld om de voorraad: meteen ruimte voor een nieuwe poging.
        add_filter('rest_request_after_callbacks', function ($response) {
            if (self::$claimed !== '' && (is_wp_error($response) || ($response instanceof WP_REST_Response && $response->get_status() >= 400))) {
                try {
                    if (!self::by_meta(self::$claimed)) SSC_Store::run('DELETE FROM ' . SSC_Store::t('checkout') . ' WHERE checkout_id=%s AND order_id=0', self::$claimed);
                } catch (SSC_Error $e) { /* na een minuut mag een nieuwe poging alsnog */ }
                self::$claimed = '';
            }
            return $response;
        });
    }

    private static function active(int $order_id): bool {
        $o = $order_id ? wc_get_order($order_id) : null;
        return $o instanceof WC_Order && !in_array($o->get_status(), self::INACTIVE, true);
    }

    private static function by_meta(string $id): int {
        foreach (wc_get_orders(['meta_key' => '_ssh_checkout_id', 'meta_value' => $id, 'limit' => 5, 'type' => 'shop_order', 'return' => 'ids', 'status' => array_keys(wc_get_order_statuses())]) as $o) if (self::active((int) $o)) return (int) $o;
        return 0;
    }

    private static function row(string $id): ?object {
        global $wpdb;
        return $wpdb->get_row($wpdb->prepare('SELECT * FROM ' . SSC_Store::t('checkout') . ' WHERE checkout_id=%s', $id));
    }

    /** True als deze poging de bestelling mag maken. */
    private static function claim(string $id): bool {
        $t = SSC_Store::t('checkout');
        if (SSC_Store::run("INSERT IGNORE INTO $t (checkout_id, created) VALUES (%s,%d)", $id, time())) return true;
        $row = self::row($id);
        if (!$row || self::state($row)['orderId'] || self::state($row)['busy']) return false;
        // Geannuleerd, of een poging die halverwege stopte. Eén verzoek neemt hem over.
        return (bool) SSC_Store::run("UPDATE $t SET order_id=0, created=%d WHERE checkout_id=%s AND order_id=%d AND created=%d", time(), $id, $row->order_id, $row->created);
    }

    private static function state(object $row): array {
        $order = (int) $row->order_id;
        if ($order) return ['orderId' => self::active($order) ? $order : null, 'busy' => false];
        if ((int) $row->created > time() - self::BUSY) return ['orderId' => null, 'busy' => true];
        // De server stopte tussen aanmaken en vastleggen.
        $found = self::by_meta($row->checkout_id);
        if ($found) SSC_Store::run('UPDATE ' . SSC_Store::t('checkout') . ' SET order_id=%d WHERE checkout_id=%s AND order_id=0', $found, $row->checkout_id);
        return ['orderId' => $found ?: null, 'busy' => false];
    }

    /**
     * Voor de site, vóór het aanmaken: bestaat deze bestelling al, en bij welke klant hoort hij? customerId is null als er
     * niemand is ingelogd of de sessie niet meer geldig is; bestellen kan dan gewoon als gast.
     */
    public static function resolve(WP_REST_Request $req): array {
        $id = self::id($req->get_param('checkoutId'));
        if ($id === '') throw new SSC_Error('ssc_checkout', 'Ongeldige bestelling.');
        $customer = null;
        if ($req->get_param('customer')) {
            try { $customer = SleepStore_Core::require_customer($req)->ID; } catch (SSC_Error $e) { /* verlopen sessie: als gast */ }
        }
        $row = self::row($id);
        return ($row ? self::state($row) : ['orderId' => null, 'busy' => false]) + ['customerId' => $customer];
    }
}
