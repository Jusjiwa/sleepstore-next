<?php
/**
 * Voorraad gaat er bij een bestelling van de nieuwe site pas af als die betaald is (besluit eigenaar, 2 januari 2027). WooCommerce
 * boekt normaal al af bij "in de wacht". Alleen bestellingen met bankoverschrijving van de nieuwe site; kassa en oude site blijven gelijk.
 *
 * Twee klanten kunnen dus hetzelfde laatste stuk bestellen en allebei betalen. Betaald blijft betaald: we houden de status niet tegen,
 * maar waarschuwen de winkel meteen (notitie, mail en bovenaan het SleepStore scherm). Terugboeken bij annuleren doet WooCommerce
 * zelf, en alleen als er was afgeboekt.
 */

if (!defined('ABSPATH')) exit;
require_once __DIR__ . '/../hulp.php';

final class SSC_Unpaid {
    const META = '_ssc_short'; // [[product dat de voorraad beheert, naam, tekort], ...]

    private static array $short = [];
    private static array $locked = [];

    private static function mine($o): bool {
        return $o instanceof WC_Order && $o->get_meta('_ssh_source') && $o->get_payment_method() === 'bacs' && !SleepStore_Core::is_kassa($o);
    }

    private static function waiting($o): bool {
        return self::mine($o) && $o->has_status(['pending', 'on-hold']) && !$o->get_data_store()->get_stock_reduced($o->get_id());
    }

    private static function slot(int $id): string {
        global $wpdb;
        return 'ssc_' . md5(DB_NAME . $wpdb->prefix . "voorraad:$id");
    }

    /**
     * Mag WooCommerce nu afboeken? Niet zolang er niet betaald is. En twee keer tegelijk op betaald zetten (dubbele klik, app en
     * computer) zou twee keer afboeken: de tweede wacht op de eerste en leest dan vers of het al gebeurd is.
     */
    public static function may_reduce($go, $id) {
        $o = $go ? wc_get_order($id) : null;
        if (!$o instanceof WC_Order || !$o->get_meta('_ssh_source')) return $go;
        if (self::waiting($o)) return false;
        // Ook als de kassa hem afrekent: de winkel kan hem op dat moment ook zelf op betaald zetten.
        global $wpdb;
        $wpdb->get_var($wpdb->prepare('SELECT GET_LOCK(%s, 10)', self::slot((int) $id)));
        self::$locked[(int) $id] = true;
        $done = \Automattic\WooCommerce\Utilities\OrderUtil::custom_orders_table_usage_is_enabled()
            ? (bool) $wpdb->get_var($wpdb->prepare("SELECT order_stock_reduced FROM {$wpdb->prefix}wc_order_operational_data WHERE order_id=%d", $id))
            : $wpdb->get_var($wpdb->prepare("SELECT meta_value FROM $wpdb->postmeta WHERE post_id=%d AND meta_key='_order_stock_reduced'", $id)) === 'yes';
        return !$done;
    }

    /** Na WooCommerce (10): het vinkje "afgeboekt" staat nu in de database. */
    public static function unlock($id): void {
        if (empty(self::$locked[(int) $id])) return;
        global $wpdb;
        unset(self::$locked[(int) $id]);
        $wpdb->get_var($wpdb->prepare('SELECT RELEASE_LOCK(%s)', self::slot((int) $id)));
    }

    /** Eén regel van de bestelling is afgeboekt. Onder nul terwijl nabestellen uit staat: dan is er te veel verkocht. */
    public static function reduced($item, array $change, $o): void {
        $p = $change['product'];
        if ($change['to'] >= 0 || $p->backorders_allowed() || !self::mine($o)) return;
        self::$short[$o->get_id()][] = [$p->get_stock_managed_by_id(), $item->get_name(), min($change['from'] - $change['to'], -$change['to'])];
    }

    public static function warn($o): void {
        $short = self::$short[$o->get_id()] ?? [];
        unset(self::$short[$o->get_id()]);
        if (!$short) return;
        $o->update_meta_data(self::META, $short);
        $o->save_meta_data(); // alleen dit: de bestelling wordt op dit moment zelf nog opgeslagen
        $what = self::names($short);
        $o->add_order_note("Let op: deze bestelling is betaald, maar er is te weinig voorraad. Tekort: $what.");
        $to = ((array) get_option('woocommerce_new_order_settings', []))['recipient'] ?? '';
        SleepStore_Core::mail($to ?: get_option('admin_email'), 'Betaald, maar niet alles is er: bestelling ' . $o->get_order_number(),
            "Bestelling {$o->get_order_number()} staat op betaald, maar er is te weinig voorraad.\n\nTekort: $what.\n\nIemand anders betaalde eerder, of het is in de winkel verkocht. Kijk eerst of het er echt niet is. Bel daarna de klant: wachten, iets anders kiezen of geld terug.\n\n" . $o->get_edit_order_url());
    }

    private static function names(array $short): string {
        return implode(', ', array_map(fn($s) => "{$s[2]} × {$s[1]}", $short));
    }

    /** Betaalde bestellingen waar nog steeds iets van ontbreekt. Is de voorraad aangevuld, dan verdwijnt de melding vanzelf. */
    public static function todo(): array {
        $out = [];
        foreach (wc_get_orders(['type' => 'shop_order', 'status' => 'processing', 'meta_key' => self::META, 'meta_compare' => 'EXISTS', 'limit' => 10, 'orderby' => 'date', 'order' => 'ASC']) as $o) {
            $short = array_filter((array) $o->get_meta(self::META), fn($s) => ($p = wc_get_product($s[0])) && $p->managing_stock() && $p->get_stock_quantity() < 0);
            if (!$short) continue;
            $n = $o->get_order_number();
            $out[] = ["Bestelling $n is betaald, maar niet alles is er", 'Tekort: ' . self::names($short) . '. Bel de klant als het echt op is.', 'Bestelling openen', $o->get_edit_order_url(), 'kort' => "Bestelling $n is betaald, maar er is te weinig voorraad"];
        }
        return $out;
    }

    public static function boot(): void {
        add_filter('woocommerce_payment_complete_reduce_order_stock', [self::class, 'may_reduce'], 20, 2);
        foreach (['woocommerce_payment_complete', 'woocommerce_order_status_completed', 'woocommerce_order_status_processing'] as $h) add_action($h, [self::class, 'unlock'], 11);
        // Een regel wijzigen in een onbetaalde bestelling zou anders alsnog afboeken.
        add_filter('woocommerce_prevent_adjust_line_item_product_stock', fn($stop, $item) => $stop || self::waiting($item->get_order()), 10, 2);
        add_action('woocommerce_reduce_order_item_stock', [self::class, 'reduced'], 10, 3);
        add_action('woocommerce_reduce_order_stock', [self::class, 'warn']);
        SSC_Module::todo([self::class, 'todo']);
    }
}

SSC_Module::register('onbetaald', 'Voorraad pas afboeken na betaling', [SSC_Unpaid::class, 'boot']);
