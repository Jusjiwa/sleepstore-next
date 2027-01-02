<?php
/**
 * Loopt de modules na in een echte WordPress met WooCommerce. Alleen lokaal; gooit bestellingen, klanten en punten van de proefwinkel weg.
 *   wp eval-file wp-content/plugins/sleepstore-core/modules/test.php            alle modules
 *   wp eval-file wp-content/plugins/sleepstore-core/modules/test.php punten     één module
 * Nodig in wp-config.php: WP_ENVIRONMENT_TYPE 'local' en SLEEPSTORE_WA_MODE 'fake'. Zet de modules aan in ssc_settings.
 */
if (!defined('ABSPATH') || wp_get_environment_type() !== 'local' || wp_parse_url(home_url(), PHP_URL_HOST) !== 'localhost' || SSC_WhatsApp::mode() !== 'fake') exit("Alleen in een lokale proefwinkel met nepverzending.\n");
$names = array_map(fn($f) => basename(dirname($f)), glob(__DIR__ . '/*/test.php'));
$names[] = 'berichten'; // tab WhatsApp en het blok bij een bestelling, zie includes/messages.php
$modules = array_fill_keys(array_map(fn($f) => basename(dirname($f)), glob(__DIR__ . '/*/module.php')), true) + ['login' => true];
if ((array) SSC_Store::setting('modules') != $modules || !did_action('woocommerce_init')) {
    delete_option('ssc_settings');
    SSC_Store::save(['modules' => $modules]);
    exit("Modules aangezet. Start dit script nog een keer.\n");
}
ini_set('error_log', '/dev/null');

final class T {
    public static int $good = 0;
    public static int $bad = 0;
    public static array $sent = [];
    public static function ok(string $what, $test): void {
        if ($test) self::$good++;
        else { self::$bad++; echo "FOUT: $what\n"; }
    }
    public static function same(string $what, $want, $got): void {
        self::ok("$what: verwacht " . wp_json_encode($want) . ', kreeg ' . wp_json_encode($got), $want === $got);
    }
    public static function throws(string $what, string $slug, callable $fn): void {
        try { $fn(); $got = 'geen fout'; } catch (SSC_Error $e) { $got = $e->slug; }
        self::same($what, $slug, $got);
    }
    public static function product(string $price, array $more = []): WC_Product {
        $p = new WC_Product_Simple();
        $p->set_props($more + ['name' => 'Testkussen', 'regular_price' => $price, 'status' => 'publish']);
        $p->save();
        return $p;
    }
    public static function customer(string $role = 'customer'): int {
        $n = wp_generate_password(10, false);
        return wp_insert_user(['user_login' => "t$n", 'user_pass' => $n, 'user_email' => "t$n@example.test", 'role' => $role]);
    }
    /** Een verzoek zoals de site het stuurt, met handtekening. */
    public static function site(string $method, string $path, array $query = [], ?array $body = null, bool $sign = true): WP_REST_Response {
        $r = new WP_REST_Request($method, "/sleepstore/v1$path");
        ksort($query);
        $r->set_query_params($query);
        $json = $body === null ? '' : wp_json_encode($body);
        if ($json !== '') { $r->set_body($json); $r->set_header('Content-Type', 'application/json'); }
        $ts = (string) time();
        $qs = http_build_query($query, '', '&', PHP_QUERY_RFC3986);
        $r->set_header('X-SSC-Timestamp', $ts);
        $r->set_header('X-SSC-Signature', $sign ? hash_hmac('sha256', "$ts\n$method\n/sleepstore/v1$path" . ($qs ? "?$qs" : '') . "\n$json", SLEEPSTORE_CORE_SECRET) : 'fout');
        return rest_do_request($r);
    }
    /** Hetzelfde stukje PHP tegelijk in $n losse processen; geeft de uitvoer per proces. */
    public static function parallel(int $n, string $code): array {
        $procs = $pipes = $out = [];
        $wp = 'php -d memory_limit=512M ' . escapeshellarg($_SERVER['argv'][0]) . ' --allow-root --path=' . escapeshellarg(ABSPATH) . ' eval ' . escapeshellarg('time_sleep_until(' . (time() + 6) . ');' . $code) . ' 2>/dev/null';
        for ($i = 0; $i < $n; $i++) $procs[$i] = proc_open($wp, [1 => ['pipe', 'w']], $pipes[$i]);
        for ($i = 0; $i < $n; $i++) { $out[] = trim(stream_get_contents($pipes[$i][1])); proc_close($procs[$i]); }
        return $out;
    }
}
add_action('ssc_fake_message', function ($to, $kind, $params, $button) { T::$sent[] = [$to, $kind, $params, $button]; }, 10, 4);
add_filter('pre_wp_mail', fn() => true);
foreach (get_posts(['post_type' => ['product', 'product_variation', 'shop_coupon', 'ssc_review'], 'numberposts' => -1, 'post_status' => 'any']) as $p) wp_delete_post($p->ID, true);

// Betaalbewijzen van de proef: een eigen map, na afloop weg. Meer modules gebruiken hem.
$proofs = sys_get_temp_dir() . '/ssc-bewijs-' . getmypid();
if (!defined('SLEEPSTORE_PROOF_DIR')) define('SLEEPSTORE_PROOF_DIR', $proofs);
register_shutdown_function(function () use ($proofs) { array_map('unlink', glob("$proofs/*") ?: []); @rmdir($proofs); });

$only = $args[0] ?? '';
foreach ($names as $name) {
    if ($only && $only !== $name) continue;
    foreach (wc_get_orders(['limit' => -1, 'type' => 'shop_order', 'status' => array_keys(wc_get_order_statuses())]) as $o) $o->delete(true);
    foreach (['points', 'alert', 'search', 'reco', 'proof', 'inbox', 'message', 'log', 'customer'] as $t) SSC_Store::run('DELETE FROM ' . SSC_Store::t($t));
    T::$sent = [];
    $before = T::$bad;
    $n = T::$good;
    (function () use ($name) { global $wpdb; require $name === 'berichten' ? __DIR__ . '/../tests/messages.php' : __DIR__ . "/$name/test.php"; })();
    echo str_pad($name, 18), T::$good - $n, ' goed, ', T::$bad - $before, " fout\n";
}
echo 'Samen: ', T::$good, ' goed, ', T::$bad, " fout\n";
if (T::$bad) exit(1);
