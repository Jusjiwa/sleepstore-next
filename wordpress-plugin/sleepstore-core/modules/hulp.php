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

    /** Naam van een medewerker volgens de kassa. Komt in notities en het logboek, dus alleen wat in een naam of nummer past. */
    public static function staff_name($value): string {
        return trim(mb_substr((string) preg_replace("/[^\p{L}\p{M}\p{N} .,'’()-]+/u", '', self::text($value, 200)), 0, 40));
    }

    /** Hooguit $max keer per $window seconden. Een rem tegen misbruik, geen exacte teller. */
    public static function throttle(string $key, int $max, int $window): void {
        $k = 'ssc_ml_' . md5($key);
        $n = (int) get_transient($k);
        if ($n >= $max) throw new SSC_Error('ssc_throttle', 'Te veel pogingen. Probeer het later opnieuw.', 429);
        set_transient($k, $n + 1, $window);
    }

    // Beheer. Elke knop is een formulier naar admin-post.php met een eigen nonce.

    /** Blok op een tab van het SleepStore scherm (SSC_Admin::TABS). De tab verschijnt vanzelf. Zonder titel: alleen de inhoud. */
    public static function section(string $tab, string $title, callable $render): void {
        add_action("ssc_tab_$tab", function () use ($title, $render) {
            echo '<section class="ssc-paneel">';
            if ($title !== '') echo '<h2>' . esc_html($title) . '</h2>';
            $render();
            echo '</section>';
        });
    }

    /** Begint binnen een blok een nieuw vlak met een eigen kop. $side is HTML naast de kop, zoals een knop. */
    public static function split(string $title, string $text = '', string $side = ''): void {
        echo '</section><section class="ssc-paneel"><div class="ssc-kop"><div><h2>' . esc_html($title) . '</h2>' . ($text !== '' ? '<p>' . esc_html($text) . '</p>' : '') . '</div>' . $side . '</div>';
    }

    /** Regel bij 'Dit vraagt je aandacht' op het overzicht. $fn geeft een lijst [titel, uitleg, knop, adres]. */
    public static function todo(callable $fn): void {
        add_filter('ssc_todo', fn($list) => [...$list, ...$fn()]);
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

    public static function form(string $name, string $inner, string $button, bool $primary = false): string {
        return '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '">'
            . '<input type="hidden" name="action" value="ssc_' . esc_attr($name) . '">' . wp_nonce_field("ssc_$name", '_wpnonce', true, false)
            . $inner . ' <button class="button' . ($primary ? ' button-primary' : '') . '">' . esc_html($button) . '</button></form>';
    }

    /** Tabel met platte tekst; een cel die al HTML is geef je als ['html' => ...]. */
    public static function table(array $head, array $rows, string $empty = 'Nog niets.'): void {
        if (!$rows) {
            echo '<p class="leeg">' . esc_html($empty) . '</p>';
            return;
        }
        echo '<div class="ssc-tabel"><table><thead><tr><th>' . implode('</th><th>', array_map('esc_html', $head)) . '</th></tr></thead><tbody>';
        foreach ($rows as $r) echo '<tr><td>' . implode('</td><td>', array_map(fn($c) => is_array($c) ? $c['html'] : esc_html((string) $c), $r)) . '</td></tr>';
        echo '</tbody></table></div>';
    }

    /** Knop die een venstertje opent, zonder JavaScript (popover). $html is het formulier. */
    public static function popup(string $label, string $title, string $html, string $class = 'link', string $text = ''): string {
        return implode('', self::popup_parts($label, $title, $html, $class, $text));
    }

    /** Knop en venster apart, voor als het venster ergens anders op de pagina moet staan. */
    public static function popup_parts(string $label, string $title, string $html, string $class = 'link', string $text = ''): array {
        $id = wp_unique_id('ssc-pop-');
        return ['<button type="button" class="' . ($class === 'link' ? 'ssc-link' : 'button') . '" popovertarget="' . $id . '">' . esc_html($label) . '</button>',
            '<div id="' . $id . '" class="ssc-pop" popover role="dialog" aria-label="' . esc_attr($title) . '"><div class="ssc-pop-kop"><h2>' . esc_html($title) . '</h2><button type="button" class="ssc-link" popovertarget="' . $id . '" popovertargetaction="hide">Sluiten</button></div>'
            . ($text ? '<p>' . esc_html($text) . '</p>' : '') . $html . '</div>'];
    }

    public static function date(int $ts): string {
        return self::day($ts) . wp_date(' H:i', $ts);
    }

    /** Altijd Nederlands, ook als WordPress zelf in het Engels staat. */
    public static function day(int $ts): string {
        return wp_date('j ', $ts) . ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'][(int) wp_date('n', $ts) - 1] . wp_date(' Y', $ts);
    }

    /** '2026-12' wordt 'dec 2026'. */
    public static function month(string $ym): string {
        return preg_replace('/^\d+ /', '', self::day((int) strtotime("$ym-15 12:00 UTC")));
    }

    public static function ago(int $ts): string {
        $min = intdiv(max(0, time() - $ts), 60);
        return $min < 60 ? "$min min" : ($min < 2 * 1440 ? intdiv($min, 60) . ' uur' : intdiv($min, 1440) . ' dagen');
    }
}

add_action('admin_notices', function () {
    $n = get_transient('ssc_notice_' . get_current_user_id());
    if (!is_array($n)) return;
    delete_transient('ssc_notice_' . get_current_user_id());
    echo '<div class="notice notice-' . esc_attr($n[0]) . ' is-dismissible"><p>' . esc_html($n[1]) . '</p></div>';
});
