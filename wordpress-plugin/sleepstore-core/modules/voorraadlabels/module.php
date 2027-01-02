<?php
/**
 * Voorraad voor de site: uitverkocht of niet, en of er nog maar weinig is. Alles komt uit de echte voorraad van WooCommerce;
 * er is geen manier om schaarste te verzinnen. "Bijna uitverkocht" staat per product standaard uit, want dat is besloten voor
 * de nieuwe site. Zet je het aan, dan geldt de grens "Drempel lage voorraad" van WooCommerce (per product of voor de hele winkel).
 */

if (!defined('ABSPATH')) exit;
require_once __DIR__ . '/../hulp.php';

final class SSC_Stock {
    const CACHE = 'ssc_stock_view';

    private static function row(WC_Product $p, bool $label): array {
        $qty = $p->managing_stock() ? $p->get_stock_quantity() : null; // 'parent' telt mee: dan geldt de voorraad van het hoofdproduct
        $in = $p->get_stock_status() !== 'outofstock';
        // wc_get_low_stock_amount kent alle terugvallen: variatie, hoofdproduct, winkel.
        return ['id' => $p->get_id(), 'inStock' => $in, 'low' => $label && $in && $qty !== null && $qty > 0 && $qty <= (int) wc_get_low_stock_amount($p)];
    }

    public static function view(): array {
        $v = get_transient(self::CACHE);
        if (is_array($v)) return $v;
        $out = [];
        foreach (wc_get_products(['status' => 'publish', 'limit' => -1]) as $p) {
            $label = $p->get_meta('_ssc_low_label') === 'yes';
            $row = self::row($p, $label);
            if ($p->is_type('variable')) {
                $row['variations'] = [];
                foreach ($p->get_children() as $id) {
                    $c = wc_get_product($id);
                    if ($c && $c->get_status() === 'publish') $row['variations'][] = self::row($c, $label);
                }
                $row['low'] = false; // hoort bij een gekozen variatie
            }
            $out[] = $row;
        }
        $v = ['products' => $out, 'at' => time()];
        set_transient(self::CACHE, $v, 60);
        return $v;
    }

    /**
     * Wat nu niet meer helemaal leverbaar is van een onbetaalde bestelling: de namen van die regels, leeg als alles er is.
     * Nabestellen (pre order) telt als leverbaar. Is de voorraad voor deze bestelling al afgeboekt, dan is alles er.
     * Werkt ook als deze module uit staat; het betaalscherm gebruikt hem.
     */
    public static function short(WC_Order $o): array {
        if ($o->get_data_store()->get_stock_reduced($o->get_id())) return [];
        $left = $out = [];
        foreach ($o->get_items() as $i) {
            $p = $i->get_product();
            $ok = $p && $p->get_status() !== 'trash' && $p->get_stock_status() !== 'outofstock';
            if ($p && $p->managing_stock() && 'yes' === get_option('woocommerce_manage_stock')) {
                // Twee regels kunnen uit dezelfde voorraad komen.
                $id = $p->get_stock_managed_by_id();
                $left[$id] = ($left[$id] ?? (float) $p->get_stock_quantity()) - $i->get_quantity();
                $ok = $p->backorders_allowed() || $left[$id] >= 0;
            }
            if (!$ok) $out[] = $i->get_name();
        }
        return $out;
    }

    /**
     * Is deze regel nu een pre order: te bestellen, maar niet (helemaal) op voorraad? Wat voor deze regel zelf al is afgeboekt, telt mee
     * als aanwezig, anders lijkt het laatste stuk na betaling een pre order.
     */
    public static function preorder(WC_Order_Item_Product $i): bool {
        $p = $i->get_product();
        if (!$p) return false;
        if (!$p->managing_stock() || 'yes' !== get_option('woocommerce_manage_stock')) return $p->get_stock_status() === 'onbackorder';
        return $p->backorders_allowed() && (float) $p->get_stock_quantity() + (float) $i->get_meta('_reduced_stock') < $i->get_quantity();
    }

    public static function boot(): void {
        $clear = fn() => delete_transient(self::CACHE);
        foreach (['woocommerce_product_set_stock', 'woocommerce_variation_set_stock', 'woocommerce_product_set_stock_status', 'woocommerce_variation_set_stock_status', 'woocommerce_update_product', 'woocommerce_new_product', 'woocommerce_update_product_variation', 'wp_trash_post'] as $h) add_action($h, $clear);
        add_action('woocommerce_product_options_stock_status', function () {
            woocommerce_wp_checkbox(['id' => '_ssc_low_label', 'label' => 'Bijna uitverkocht', 'description' => 'Laat op de site zien dat er weinig van is, zodra de echte voorraad op of onder de drempel komt.']);
        });
        add_action('woocommerce_admin_process_product_object', fn($p) => $p->update_meta_data('_ssc_low_label', isset($_POST['_ssc_low_label']) ? 'yes' : '')); // nonce controleert WooCommerce
        SSC_Module::route('GET', '/stock', fn() => self::view());
    }
}

SSC_Module::register('voorraadlabels', 'Voorraad en labels voor de site', [SSC_Stock::class, 'boot']);
