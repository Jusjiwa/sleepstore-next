<?php
/**
 * Kijkt op de testkopie na wat alleen daar te zien is, met de echte plugins en instellingen van de winkel:
 *   1. Kan de server foto's van een iPhone (HEIC) lezen, en waar komen betaalbewijzen te staan?
 *   2. Maakt het versturen van een PDF een factuurnummer aan?
 *   3. Gaat er een mail weg als de kassa een vervallen bestelling weer opent?
 *   4. Hoe lang duurt de lijst met bestellingen voor de klant met de meeste?
 *   5. Hoe blijft een bestelling van de site achter als de kassa er een winkelcode op zet en Core die weigert?
 *
 *   cd public_html && wp --user=<beheerder> eval-file /pad/nakijken.php
 *
 * Maakt een eigen klant, een eigen product en eigen bestellingen, en ruimt precies die weer op. Raakt niets anders aan. Er gaat geen
 * enkele mail weg: die van WooCommerce worden hier opgevangen en geteld. Een factuurnummer dat is uitgegeven, komt niet terug.
 */
if (!defined('ABSPATH')) exit(1);
$host = strtolower((string) parse_url((string) get_option('home'), PHP_URL_HOST));
if (!in_array(wp_get_environment_type(), ['staging', 'local'], true) || preg_match('/(^|\.)sleepstore\.sr$/', $host)) exit("STOP: dit is geen testkopie ($host).\n");
if (!class_exists('SleepStore_Testkopie')) exit("STOP: het slot van de testkopie is niet geladen.\n");
if (!class_exists('SleepStore_Core') || !method_exists('SleepStore_Core', 'is_live') || SleepStore_Core::is_live()) exit("STOP: Core is te oud, of denkt dat dit de echte winkel is.\n");
if (!current_user_can('manage_woocommerce')) exit("STOP: start met --user=<beheerder>.\n");

$say = fn(string $what, $v) => print($what . ': ' . (is_string($v) ? $v : wp_json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)) . "\n");
$rest = function (string $method, string $route, array $body = []): array {
    $r = new WP_REST_Request($method, $route);
    $r->set_header('Content-Type', 'application/json');
    $r->set_body(wp_json_encode($body));
    $res = rest_do_request($r);
    return [$res->get_status(), $res->get_data()];
};
$mails = [];
add_filter('woocommerce_mail_callback', function () use (&$mails) {
    return function ($to, $subject) use (&$mails) { $mails[] = (preg_match('/^proef\d+@example\.com$/', (string) $to) ? 'klant' : 'winkel') . ": $subject"; return true; };
}, PHP_INT_MAX);
WC()->mailer();
rest_get_server();

$made = ['orders' => []];
$tidy = function () use (&$made) {
    global $wpdb;
    foreach ($made['orders'] as $id) if ($o = SSC_Store::fresh_order($id)) $o->delete(true);
    if (!empty($made['user'])) {
        $codes = $wpdb->get_col($wpdb->prepare('SELECT coupon FROM ' . SSC_Store::t('points') . " WHERE user_id=%d AND type='redeemed'", $made['user']));
        foreach ($codes as $c) if ($id = wc_get_coupon_id_by_code($c)) wp_delete_post($id, true);
        $wpdb->delete(SSC_Store::t('points'), ['user_id' => $made['user']]);
        require_once ABSPATH . 'wp-admin/includes/user.php';
        wp_delete_user($made['user']);
    }
    if (!empty($made['product'])) wp_delete_post($made['product'], true);
    echo "Opgeruimd.\n";
};
register_shutdown_function($tidy);

$p = new WC_Product_Simple();
$p->set_props(['name' => 'Proef, niet te koop', 'status' => 'private', 'regular_price' => '40']);
$made['product'] = $p->save();
$made['user'] = wp_insert_user(['user_login' => 'proef' . time(), 'user_pass' => wp_generate_password(24), 'user_email' => 'proef' . time() . '@example.com', 'role' => 'customer']);
$order = function (string $status) use ($p, &$made): WC_Order {
    $o = wc_create_order(['customer_id' => $made['user'], 'created_via' => 'rest-api']);
    $made['orders'][] = $o->get_id();
    $o->set_billing_first_name('Proef'); $o->set_billing_last_name('Nakijken');
    $o->set_billing_email(get_userdata($made['user'])->user_email);
    $o->set_payment_method('bacs');
    $o->update_meta_data('_ssh_source', 'sleepstore_next');
    $o->add_product($p, 1);
    $o->calculate_totals();
    $o->save();
    $o->update_status($status);
    return SSC_Store::fresh_order($o->get_id());
};

echo "== 0. Stand\n";
$say('winkel', $host . ' (' . wp_get_environment_type() . ')');
$say('versies', ['wordpress' => get_bloginfo('version'), 'woocommerce' => WC()->version, 'php' => PHP_VERSION, 'core' => get_file_data(WP_PLUGIN_DIR . '/sleepstore-core/sleepstore-core.php', ['v' => 'Version'])['v']]);
$say('onderdelen aan', array_keys(array_filter((array) SSC_Store::setting('modules'))));
$say('vanzelf annuleren', SSC_Store::setting('expire_live') ? 'ECHT AAN' : 'kijkt alleen mee');

echo "== 1. Foto van een iPhone\n";
$say('Imagick', class_exists('Imagick') ? Imagick::getVersion()['versionString'] : 'ontbreekt');
$say('HEIC bekend', class_exists('Imagick') && (bool) Imagick::queryFormats('HEIC'));
try {
    [$mime, $jpg] = SSC_Proof_File::clean(base64_decode('AAAAHGZ0eXBoZWljAAAAAG1pZjFoZWljbWlhZgAAAX1tZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAACJpbG9jAAAAAERAAAEAAQAAAAABoQABAAAAAAAAABoAAAAjaWluZgAAAAAAAQAAABVpbmZlAgAAAAABAABodmMxAAAAAA5waXRtAAAAAAABAAAA/WlwcnAAAADdaXBjbwAAAHZodmNDAQNwAAAAkAAAAAAAHvAA/P34+AAADwNgAAEAGEABDAH//wNwAAADAJAAAAMAAAMAHroCQGEAAQAqQgEBA3AAAAMAkAAAAwAAAwAeoCCBBZbq5Ka5uAhoMCAAAAMDIAAAAwAhYgABAAZEAcFzwIkAAAATY29scm5jbHgAAQANAAaAAAAAFGlzcGUAAAAAAAAAQAAAAEAAAAAoY2xhcAAAAEAAAAABAAAAMAAAAAEAAAAAAAAAAv////AAAAACAAAAEHBpeGkAAAAAAwgICAAAABhpcG1hAAAAAAAAAAEAAQWBAgMFhAAAACJtZGF0AAAAFigBr1jm9Oq//9EK//tr8h7yCHkanfA='));
    $say('HEIC omgezet', $mime . ', ' . implode(' x ', array_slice(getimagesizefromstring($jpg), 0, 2)));
} catch (SSC_Error $e) {
    $say('HEIC geweigerd', $e->slug);
}
$dir = SSC_Proof_File::dir();
$say('map voor bewijzen', $dir ? 'buiten de webmap, rechten ' . substr(sprintf('%o', fileperms($dir)), -3) : 'GEEN, uploaden kan niet');

echo "== 2. Factuurnummer door een PDF\n";
if (!function_exists('wcpdf_get_document')) echo "factuurplugin staat uit\n";
else {
    $number = fn(int $id) => ($n = SSC_Store::fresh_order($id)->get_meta('_wcpdf_invoice_number')) === '' ? 'geen' : 'ja, ' . $n;
    $o = $order('processing');
    $say('na betalen', $number($o->get_id()));
    if ($number($o->get_id()) !== 'geen') {
        $o = $order('pending');
        $say('onbetaalde bestelling vooraf', $number($o->get_id()));
    }
    $doc = wcpdf_get_document('invoice', $o, false);
    $say('alleen kijken (false)', ['bestaat' => $doc && $doc->exists(), 'nummer' => $number($o->get_id())]);
    $doc = wcpdf_get_document('invoice', $o, true);
    $say('zoals een bericht hem maakt (true)', ['pdf' => $doc && str_starts_with((string) $doc->get_pdf(), '%PDF'), 'nummer' => $number($o->get_id())]);
    $n = $number($o->get_id());
    wcpdf_get_document('invoice', SSC_Store::fresh_order($o->get_id()), true)->get_pdf();
    $say('tweede keer zelfde nummer', $n === $number($o->get_id()));
}

echo "== 3. Mail bij weer openen aan de kassa\n";
if (!SSC_Store::enabled('annuleren') || !SSC_Store::enabled('kassa')) echo "annuleren of kassa staat uit\n";
else {
    $o = $order('on-hold');
    $o->update_meta_data('_ssh_cancel_reason', SSC_Expire::REASON);
    $mails = [];
    $o->update_status('cancelled');
    $say('bij vervallen', $mails);
    $mails = [];
    [$code, $d] = $rest('POST', "/wc-sleepstore/v1/orders/{$o->get_id()}/hold", ['employee' => 'Proef', 'reopen' => true]);
    $say('antwoord', [$code, $d['reopened'] ?? $d['code'] ?? $d]);
    $say('status', SSC_Store::fresh_order($o->get_id())->get_status());
    $say('mail bij weer openen', $mails);
}

echo "== 4. Snelheid van Mijn account\n";
$top = wc_get_orders(['limit' => 1000, 'orderby' => 'date', 'order' => 'DESC', 'type' => 'shop_order']);
$count = array_count_values(array_filter(array_map(fn($o) => $o->get_customer_id(), $top)));
arsort($count);
foreach (array_slice(array_keys($count), 0, 10) as $who) {
    if (SSC_Login::is_staff($who)) continue;
    wp_cache_flush();
    $q = new WP_REST_Request('GET', '/sleepstore/v1/me/orders');
    $q->set_query_params(['customer' => $who, 'v' => SleepStore_Core::session_of($who)['sessionVersion']]);
    $queries = get_num_queries();
    $t = microtime(true);
    $list = SleepStore_Core::orders($q);
    $say('klant met de meeste bestellingen', is_wp_error($list) ? $list->get_error_code() : count($list) . ' bestellingen, ' . round((microtime(true) - $t) * 1000) . ' ms zonder cache, ' . (get_num_queries() - $queries) . ' vragen aan de database, ' . round(strlen(wp_json_encode($list)) / 1024) . ' KB');
    break;
}
unset($top);

echo "== 5. Winkelcode op een bestelling van de site\n";
if (!SSC_Store::enabled('punten')) echo "punten staat uit\n";
else {
    $add = new ReflectionMethod('SSC_Points', 'add');
    $add->setAccessible(true);
    $add->invoke(null, ['user_id' => $made['user'], 'type' => 'correction', 'points' => 100, 'key' => 'proef:' . $made['user'], 'note' => 'nakijken']);
    $r = SSC_Points::redeem($made['user'], wp_generate_uuid4());
    $code = $r['code'] ?? $r['coupon']['code'] ?? '';
    $o = $order('on-hold');
    $view = function (int $id): array {
        $o = SSC_Store::fresh_order($id);
        return ['status' => $o->get_status(), 'regels' => count($o->get_items()), 'aantal' => $o->get_item_count(), 'codes' => $o->get_coupon_codes(), 'totaal' => $o->get_total(), 'via' => $o->get_created_via()];
    };
    $say('vooraf', $view($o->get_id()));
    $rest('PUT', "/wc/v3/orders/{$o->get_id()}", ['status' => 'pending']);
    $lines = array_map(fn($i) => ['id' => $i->get_id(), 'product_id' => null], array_values($o->get_items()));
    $lines[] = ['product_id' => $p->get_id(), 'quantity' => 2];
    $change = ['line_items' => $lines, 'coupon_lines' => [['code' => $code]], 'created_via' => 'sleepstore-pos'];
    [$st, $d] = $rest('PUT', "/wc/v3/orders/{$o->get_id()}", $change);
    $say('kassa stuurt twee stuks met de code', [$st, $d['code'] ?? 'aangenomen']);
    $say('achtergebleven', $view($o->get_id()));
    $say('code nog vrij', (new WC_Coupon($code))->get_usage_count() === 0);
    unset($change['coupon_lines']);
    $change['line_items'] = array_map(fn($i) => ['id' => $i->get_id(), 'product_id' => null], array_values(SSC_Store::fresh_order($o->get_id())->get_items()));
    $change['line_items'][] = ['product_id' => $p->get_id(), 'quantity' => 2];
    [$st] = $rest('PUT', "/wc/v3/orders/{$o->get_id()}", $change);
    $say('daarna zonder code', [$st, $view($o->get_id())]);
}
