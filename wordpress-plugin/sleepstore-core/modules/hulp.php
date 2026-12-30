<?php
/** Gedeeld door de modules: aanzetten, tabellen, routes en formulieren in het beheer. */

if (!defined('ABSPATH')) exit;

final class SSC_Module {
    /**
     * Meldt een module aan. Hij staat uit tot hij in het beheer is aangezet; uit betekent geen haken en geen eigen routes.
     * $boot draait bij het laden van de plugin, dus nog vóór WooCommerce: alleen haken toevoegen.
     */
    public static function register(string $name, string $label, callable $boot): void {
        add_filter('ssc_modules', fn($m) => $m + [$name => $label]);
        if (SSC_Store::enabled($name)) $boot();
    }

    /** Maakt of verandert tabellen als de versie anders is. $sql krijgt de tekenset en geeft een lijst CREATE TABLE. */
    public static function tables(string $name, string $version, callable $sql): void {
        add_action('init', function () use ($name, $version, $sql) {
            if (get_option("ssc_db_$name") === $version) return;
            global $wpdb;
            require_once ABSPATH . 'wp-admin/includes/upgrade.php';
            foreach ($sql($wpdb->get_charset_collate()) as $table => $create) {
                dbDelta($create);
                if ($wpdb->get_var($wpdb->prepare('SHOW TABLES LIKE %s', $wpdb->esc_like(SSC_Store::t($table)))) !== SSC_Store::t($table)) return;
            }
            update_option("ssc_db_$name", $version, true);
        }, 6);
    }

    /** Route voor de site, ondertekend zoals alle andere. */
    public static function route(string $method, string $path, callable $fn): void {
        add_action('rest_api_init', fn() => register_rest_route(SleepStore_Core::NS, $path, [
            'methods' => $method,
            'callback' => SleepStore_Core::guarded($fn),
            'permission_callback' => [SleepStore_Core::class, 'verify'],
        ]));
    }

    public static function body(WP_REST_Request $req): array {
        return (array) $req->get_json_params();
    }

    public static function text($value, int $max): string {
        return is_scalar($value) ? mb_substr(sanitize_text_field((string) $value), 0, $max) : '';
    }

    /** Hooguit $max keer per $window seconden. Een rem tegen misbruik, geen exacte teller. */
    public static function throttle(string $key, int $max, int $window): void {
        $k = 'ssc_ml_' . md5($key);
        $n = (int) get_transient($k);
        if ($n >= $max) throw new SSC_Error('ssc_throttle', 'Te veel pogingen. Probeer het later opnieuw.', 429);
        set_transient($k, $n + 1, $window);
    }

    // Beheer. Elke knop is een formulier naar admin-post.php met een eigen nonce.

    /** Blok op de beheerpagina van SleepStore Core. */
    public static function section(string $title, callable $render): void {
        add_action('ssc_admin_sections', function () use ($title, $render) {
            echo '<h2>' . esc_html($title) . '</h2>';
            $render();
        });
    }

    /** Verwerkt een formulier. $fn geeft de melding terug die de medewerker ziet. */
    public static function action(string $name, callable $fn): void {
        add_action("admin_post_ssc_$name", function () use ($name, $fn) {
            if (!current_user_can('manage_woocommerce')) wp_die('Geen toegang.', '', ['response' => 403]);
            check_admin_referer("ssc_$name");
            try {
                $msg = $fn(wp_unslash($_POST));
                $type = 'success';
            } catch (SSC_Error $e) {
                $msg = $e->getMessage();
                $type = 'error';
            }
            set_transient('ssc_notice_' . get_current_user_id(), [$type, (string) $msg], 60);
            wp_safe_redirect(wp_get_referer() ?: admin_url());
            exit;
        });
    }

    public static function form(string $name, string $inner, string $button): string {
        return '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '" style="margin:8px 0">'
            . '<input type="hidden" name="action" value="ssc_' . esc_attr($name) . '">' . wp_nonce_field("ssc_$name", '_wpnonce', true, false)
            . $inner . ' <button class="button">' . esc_html($button) . '</button></form>';
    }

    /** Tabel met platte tekst; een cel die al HTML is geef je als ['html' => ...]. */
    public static function table(array $head, array $rows, string $empty = 'Nog niets.'): void {
        if (!$rows) {
            echo '<p>' . esc_html($empty) . '</p>';
            return;
        }
        echo '<table class="widefat striped" style="max-width:960px"><thead><tr><th>' . implode('</th><th>', array_map('esc_html', $head)) . '</th></tr></thead><tbody>';
        foreach ($rows as $r) echo '<tr><td>' . implode('</td><td>', array_map(fn($c) => is_array($c) ? $c['html'] : esc_html((string) $c), $r)) . '</td></tr>';
        echo '</tbody></table>';
    }

    public static function date(int $ts): string {
        return wp_date('j M Y H:i', $ts);
    }
}

add_action('admin_notices', function () {
    $n = get_transient('ssc_notice_' . get_current_user_id());
    if (!is_array($n)) return;
    delete_transient('ssc_notice_' . get_current_user_id());
    echo '<div class="notice notice-' . esc_attr($n[0]) . ' is-dismissible"><p>' . esc_html($n[1]) . '</p></div>';
});
