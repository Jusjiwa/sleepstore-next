<?php
/**
 * Koersen: de enige plek waar staat hoeveel SRD en EUR één dollar is. Site, kassa en berichten lezen ze hier.
 *
 * De waarden staan in dezelfde opties als de oude plugin "Woo SRD Display & Notes" (pws_usd_to_srd en pws_usd_to_eur).
 * Daardoor is er nooit een tweede koers: wie hem ook wijzigt, iedereen leest hetzelfde. ssc_rates is een reservekopie voor als
 * de oude plugin zijn opties bij verwijderen meeneemt.
 *
 * Zolang de oude plugin aan staat toont die de prijzen en de bedragen bij een bestelling. Gaat hij uit, dan neemt deze module het over.
 * WooCommerce blijft altijd in dollars rekenen.
 */

if (!defined('ABSPATH')) exit;
require_once __DIR__ . '/../hulp.php';

final class SSC_Rates {
    const OPTIONS = ['srd' => 'pws_usd_to_srd', 'eur' => 'pws_usd_to_eur'];
    const LEGACY = 'woocommerce-currency-converter.php'; // alleen de bestandsnaam: op de winkel zit er een spatie in de mapnaam

    /** Koers in honderdsten, of null bij twijfel. Hooguit twee decimalen, net als de site, zodat rekenen in hele centen exact is. */
    public static function parse($v): ?int {
        if (!is_scalar($v) || !preg_match('/^(\d{1,6})(?:[.,](\d+))?$/D', trim((string) $v), $m)) return null;
        $dec = rtrim($m[2] ?? '', '0');
        if (strlen($dec) > 2) return null;
        $h = (int) $m[1] * 100 + (int) str_pad($dec, 2, '0');
        return $h >= 1 && $h <= 10_000_000 ? $h : null;
    }

    public static function decimal(int $h): string {
        return sprintf('%d.%02d', intdiv($h, 100), $h % 100);
    }

    /** ['srd' => honderdsten, 'eur' => honderdsten], of null als er geen betrouwbare koers is. Nooit een verzonnen terugval. */
    public static function current(): ?array {
        $copy = (array) get_option('ssc_rates', []);
        $out = [];
        foreach (self::OPTIONS as $k => $option) {
            $h = self::parse(get_option($option)) ?? self::parse($copy[$k] ?? null);
            if ($h === null) return null;
            $out[$k] = $h;
        }
        return $out;
    }

    /** round(dollars × koers, 0) in hele getallen, een half naar boven. Eén keer, over het definitieve totaal. */
    public static function convert(int $cents, int $rate): int {
        return intdiv($cents * $rate + 5000, 10000);
    }

    public static function set(string $srd, string $eur, bool $force, int $staff): void {
        $new = ['srd' => self::parse($srd), 'eur' => self::parse($eur)];
        if (in_array(null, $new, true)) throw new SSC_Error('ssc_rate', 'Vul een koers in met hooguit twee cijfers achter de komma.', 400);
        $old = self::current();
        foreach ($new as $k => $h) {
            if ($old && !$force && abs($h - $old[$k]) * 2 > $old[$k]) {
                throw new SSC_Error('ssc_rate_jump', 'Een koers wijkt meer dan de helft af van de huidige. Klopt het, zet dan het vinkje aan en sla opnieuw op.', 409);
            }
        }
        foreach ($new as $k => $h) update_option(self::OPTIONS[$k], self::decimal($h));
    }

    /** Elke wijziging, ook via de oude plugin: reservekopie en geschiedenis bijwerken. */
    private static function changed(string $k, $old, $new): void {
        $h = self::parse($new);
        if ($h === null || $h === self::parse($old)) return;
        update_option('ssc_rates', [$k => self::decimal($h), 'at' => time()] + (array) get_option('ssc_rates', []), true);
        $before = self::parse($old);
        SSC_Store::log('rate', strtoupper($k), 0, ($before ? self::decimal($before) . ' naar ' : '') . self::decimal($h), get_current_user_id());
    }

    public static function legacy_active(): bool {
        foreach ((array) get_option('active_plugins', []) as $f) if (basename((string) $f) === self::LEGACY && is_file(WP_PLUGIN_DIR . '/' . $f)) return true;
        return false;
    }

    /** Legt de koers vast op het moment van bestellen, zodat een latere wijziging het te betalen bedrag niet verandert. */
    public static function freeze($o): void {
        if (!$o instanceof WC_Order || ($o->get_id() && !$o->has_status('checkout-draft'))) return;
        if ($o->get_created_via() === 'sleepstore-pos' || $o->get_meta('_ssd_source')) return; // leggen hun eigen koers vast
        $r = self::current();
        if (!$r) return;
        // Ook als de site er zelf een meestuurt: deze plugin bepaalt de koers, en de betaalpagina leest hem uit de bestelling.
        foreach ($r as $k => $h) $o->update_meta_data("_ssh_rate_$k", self::decimal($h));
    }

    /** Bedragen van een bestelling op de vastgelegde koers: ['srd' => 4836, 'eur' => 115], of null. */
    public static function order_amounts(WC_Order $o): ?array {
        $cents = (int) round((float) $o->get_total() * 100);
        $srd = self::parse($o->get_meta('_ssh_rate_srd'));
        $eur = self::parse($o->get_meta('_ssh_rate_eur'));
        return $srd && $eur && $cents >= 0 ? ['srd' => self::convert($cents, $srd), 'eur' => self::convert($cents, $eur)] : null;
    }

    private static function line(WC_Order $o): string {
        $a = self::order_amounts($o);
        return $a ? 'SRD ' . number_format($a['srd'], 0, ',', '.') . ' of €' . number_format($a['eur'], 0, ',', '.') : '';
    }

    public static function price_html($html, $product) {
        $r = self::current();
        if (!$r || $html === '' || is_admin() || !$product instanceof WC_Product || (defined('REST_REQUEST') && REST_REQUEST)) return $html;
        $usd = $product->is_type('variable') ? [$product->get_variation_price('min', true), $product->get_variation_price('max', true)] : [wc_get_price_to_display($product)];
        $srd = array_unique(array_map(fn($p) => 'SRD ' . number_format(self::convert((int) round((float) $p * 100), $r['srd']), 0, ',', '.'), $usd));
        return $html . ' | <span class="price-srd">' . esc_html(implode(' tot ', $srd)) . '</span>';
    }

    public static function view(): array {
        $r = self::current();
        if (!$r) throw new SSC_Error('ssc_no_rate', 'Er is geen geldige koers ingesteld.', 503);
        return ['srd' => $r['srd'] / 100, 'eur' => $r['eur'] / 100, 'updatedAt' => (int) (((array) get_option('ssc_rates', []))['at'] ?? 0)];
    }

    public static function admin(): void {
        $r = self::current();
        echo '<p>Eén dollar is zoveel SRD en EUR. Site, kassa en berichten gebruiken deze koersen. Bestellingen die er al zijn houden hun eigen koers.</p>';
        if (self::legacy_active()) echo '<p>De oude plugin Woo SRD Display & Notes staat nog aan en gebruikt dezelfde koersen. Je kunt ze op beide plekken wijzigen.</p>';
        $field = fn(string $k) => '<label>' . '1 dollar in ' . ($k === 'srd' ? 'SRD' : 'euro') . ' <input type="text" name="' . $k . '" inputmode="decimal" size="8" value="' . esc_attr($r ? str_replace('.', ',', self::decimal($r[$k])) : '') . '"></label> ';
        echo SSC_Module::form('rates', $field('srd') . $field('eur') . '<label><input type="checkbox" name="force" value="1"> De koers verandert veel, dat klopt</label>', 'Opslaan', true);
        global $wpdb;
        $rows = $wpdb->get_results('SELECT * FROM ' . SSC_Store::t('log') . " WHERE type='rate' ORDER BY id DESC LIMIT 20");
        SSC_Module::split('Eerdere wijzigingen');
        SSC_Module::table(['Wanneer', 'Munt', 'Wijziging', 'Door'], array_map(fn($l) => [SSC_Module::date((int) $l->created), $l->subject, $l->note, $l->staff_id ? (get_userdata((int) $l->staff_id)->display_name ?? 'onbekend') : 'systeem'], $rows), 'Nog geen wijzigingen.');
    }

    public static function boot(): void {
        foreach (self::OPTIONS as $k => $option) {
            add_action("add_option_$option", fn($name, $value) => self::changed($k, null, $value), 10, 2);
            add_action("update_option_$option", fn($old, $value) => self::changed($k, $old, $value), 10, 2);
        }
        // Eerste keer aan: de reservekopie vullen met wat er nu staat.
        add_action('init', function () {
            if (get_option('ssc_rates') === false && ($r = self::current())) add_option('ssc_rates', ['srd' => self::decimal($r['srd']), 'eur' => self::decimal($r['eur']), 'at' => time()]);
        }, 7);
        add_action('woocommerce_before_order_object_save', [self::class, 'freeze']);
        add_action('init', function () {
            if (self::legacy_active()) return; // anders staat alles dubbel
            add_filter('woocommerce_get_price_html', [self::class, 'price_html'], 100, 2);
            add_action('woocommerce_admin_order_totals_after_total', function ($id) {
                $o = wc_get_order($id);
                if ($o instanceof WC_Order && ($l = self::line($o))) echo '<tr><td class="label">Omgerekend:</td><td width="1%"></td><td class="total">' . esc_html($l) . '</td></tr>';
            });
            add_action('woocommerce_email_after_order_table', function ($o) {
                if ($o instanceof WC_Order && !$o->get_meta('_ssd_source') && ($l = self::line($o))) echo '<p>Omgerekend: ' . esc_html($l) . '</p>';
            });
        }, 7);
        SSC_Module::route('GET', '/rates', fn() => self::view());
        SSC_Module::section('koersen', '', [self::class, 'admin']);
        SSC_Module::action('rates', function (array $p) {
            self::set(SSC_Module::text($p['srd'] ?? '', 20), SSC_Module::text($p['eur'] ?? '', 20), !empty($p['force']), get_current_user_id());
            return 'De koersen zijn opgeslagen.';
        });
    }
}

SSC_Module::register('koersen', 'Koersen (dollar, SRD en euro)', [SSC_Rates::class, 'boot']);
