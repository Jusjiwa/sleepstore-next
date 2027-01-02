<?php
/**
 * Gelijktijdige verzoeken over HTTP: limieten, codes, dubbele bestellingen en de webhook. Alleen lokaal; ruimt op.
 *   wp eval-file wp-content/plugins/sleepstore-core/tests/parallel-test.php
 * Nodig: een lokale webserver met meerdere processen op home_url() (bijvoorbeeld PHP_CLI_SERVER_WORKERS=12 php -S), en
 * SLEEPSTORE_WA_MODE 'fake', plus zelfbedachte waarden voor SLEEPSTORE_CORE_SECRET (32 tekens) en SLEEPSTORE_WA_APP_SECRET.
 * WooCommerce staat de sleutel alleen toe over https; stuur lokaal X-TLS door als HTTPS=on.
 */
if (!defined('ABSPATH') || wp_get_environment_type() !== 'local' || wp_parse_url(home_url(), PHP_URL_HOST) !== 'localhost' || SSC_WhatsApp::mode() !== 'fake') exit("Alleen in een lokale proefwinkel met nepverzending.\n");

$bad = 0; $good = 0;
$ok = function (string $what, $test, $got = null) use (&$bad, &$good) { if ($test) $good++; else { $bad++; echo "FOUT: $what " . wp_json_encode($got) . "\n"; } };
global $wpdb;
$t = fn($n) => SSC_Store::t($n);

/** Stuurt alle verzoeken tegelijk. Elk verzoek: [methode, url, headers, body]. */
$all = function (array $requests): array {
    $m = curl_multi_init(); $hs = [];
    foreach ($requests as [$method, $url, $headers, $body]) {
        $h = curl_init($url);
        curl_setopt_array($h, [CURLOPT_CUSTOMREQUEST => $method, CURLOPT_HTTPHEADER => $headers, CURLOPT_POSTFIELDS => $body, CURLOPT_RETURNTRANSFER => true, CURLOPT_PROXY => '', CURLOPT_NOPROXY => 'localhost,127.0.0.1', CURLOPT_TIMEOUT => 60]);
        curl_multi_add_handle($m, $h); $hs[] = $h;
    }
    do { curl_multi_exec($m, $busy); curl_multi_select($m, 0.05); } while ($busy);
    return array_map(fn($h) => [curl_getinfo($h, CURLINFO_RESPONSE_CODE), json_decode((string) curl_multi_getcontent($h), true)], $hs);
};
$signed = function (string $path, array $body) {
    $json = wp_json_encode($body); $ts = (string) time();
    return ['POST', rest_url('sleepstore/v1' . $path), ['Content-Type: application/json', "X-SSC-Timestamp: $ts", 'X-SSC-Signature: ' . hash_hmac('sha256', "$ts\nPOST\n/sleepstore/v1$path\n$json", SLEEPSTORE_CORE_SECRET)], $json];
};
$codes = fn(array $rs) => array_count_values(array_map(fn($r) => $r[0] . ($r[0] < 300 ? '' : ' ' . ($r[1]['code'] ?? '')), $rs));
$clean = function () use ($wpdb, $t) { foreach (['challenge', 'message', 'log', 'checkout', 'customer'] as $x) $wpdb->query('DELETE FROM ' . $t($x) . ' WHERE 1=1'); };
$filled = get_option('ssc_backfill'); update_option('ssc_backfill', time());
$clean(); delete_option('ssc_settings');

// Eén nummer, tien keer tegelijk: één code.
$r = $all(array_fill(0, 10, $signed('/auth/start', ['channel' => 'wa', 'target' => '8820001'])));
$ok('tien keer tegelijk hetzelfde nummer', $codes($r) == ['200' => 1, '429 ssc_resend' => 9], $codes($r));

// Dagplafond van 5, twintig nummers tegelijk: precies 5.
$clean(); SSC_Store::save(['day_cap' => 5]);
$r = $all(array_map(fn($i) => $signed('/auth/start', ['channel' => 'wa', 'target' => (string) (8820100 + $i)]), range(1, 20)));
$ok('dagplafond', $codes($r) == ['200' => 5, '503 ssc_full' => 15], $codes($r));

// Maandlimiet: ruimte voor drie berichten.
$clean(); delete_option('ssc_settings'); SSC_Store::save(['month_usd' => 0.0231]);
$r = $all(array_map(fn($i) => $signed('/auth/start', ['channel' => 'wa', 'target' => (string) (8820200 + $i)]), range(1, 12)));
$ok('maandlimiet', $codes($r) == ['200' => 3, '503 ssc_full' => 9], $codes($r));
$clean(); delete_option('ssc_settings');

// Raden: twintig foute codes tegelijk, daarna werkt de goede ook niet meer.
$known = function (string $token, string $code) use ($wpdb, $t) {
    $id = hash('sha256', $token);
    $wpdb->query($wpdb->prepare('UPDATE ' . $t('challenge') . ' SET code_hash=%s WHERE id=%s', hash_hmac('sha256', "$id:$code", wp_salt('auth') . 'ssc_code'), $id));
};
$token = $all([$signed('/auth/start', ['channel' => 'wa', 'target' => '8820301'])])[0][1]['token'];
$known($token, '123456');
$all(array_map(fn($i) => $signed('/auth/verify', ['token' => $token, 'code' => (string) (200000 + $i)]), range(1, 20)));
$ok('hooguit vijf pogingen geteld', (int) $wpdb->get_var('SELECT tries FROM ' . $t('challenge')) === 5);
$ok('daarna dicht', $all([$signed('/auth/verify', ['token' => $token, 'code' => '123456'])])[0][0] === 401);

// De goede code tien keer tegelijk en daarna tien keer afronden: één account.
$token = $all([$signed('/auth/start', ['channel' => 'wa', 'target' => '8820302'])])[0][1]['token'];
$known($token, '123456');
$r = $all(array_fill(0, 5, $signed('/auth/verify', ['token' => $token, 'code' => '123456'])));
$ok('goede code werkt', ($codes($r)['200'] ?? 0) >= 1, $codes($r));
$r = $all(array_fill(0, 10, $signed('/auth/complete', ['token' => $token, 'firstName' => 'Test', 'lastName' => 'Tegelijk'])));
$ok('één account', ($codes($r)['200'] ?? 0) === 1 && count(get_users(['meta_key' => 'last_name', 'meta_value' => 'Tegelijk'])) === 1, $codes($r));

// Twee klanten claimen tegelijk hetzelfde nummer: het staat bij precies één account.
$ids = array_map(fn($i) => wp_insert_user(['user_login' => "claim$i" . wp_rand(), 'user_pass' => 'x', 'last_name' => 'Tegelijk', 'role' => 'customer']), [1, 2, 3, 4]);
$reqs = [];
foreach ($ids as $i => $id) {
    $token = bin2hex(random_bytes(32));
    $wpdb->query($wpdb->prepare('INSERT INTO ' . $t('challenge') . " (id, channel, target, purpose, user_id, code_hash, created) VALUES (%s,'wa','5978820303','new',%d,'',%d)", hash('sha256', $token), $id, time()));
    $known($token, '123456');
    $reqs[] = $signed("/me/phone/confirm", ['customer' => $id, 'v' => 1, 'newToken' => $token, 'newCode' => '123456']);
}
$r = $all($reqs);
$ok('nummer bij één account', count(array_filter($ids, fn($id) => SSC_Store::customer($id)->phone === '5978820303')) === 1, $codes($r));

// Bestelnummers raden, tien tegelijk: hooguit drie geteld.
$token = bin2hex(random_bytes(32));
$wpdb->query($wpdb->prepare('INSERT INTO ' . $t('challenge') . " (id, channel, target, purpose, code_hash, created, verified, state) VALUES (%s,'wa','5978820304','login','',%d,%d,'proof')", hash('sha256', $token), time(), time()));
$r = $all(array_map(fn($i) => $signed('/auth/order', ['token' => $token, 'order' => (string) $i]), range(1, 10)));
$ok('bestelnummers raden', $codes($r) == ['401 ssc_order' => 3, '429 ssc_limit' => 7], $codes($r));

// Bestellen: dezelfde poging acht keer tegelijk geeft één bestelling.
$key = 'ck_' . bin2hex(random_bytes(20)); $sec = 'cs_' . bin2hex(random_bytes(20));
$admin = (int) get_users(['role' => 'administrator', 'number' => 1, 'fields' => 'ID'])[0];
$wpdb->insert($wpdb->prefix . 'woocommerce_api_keys', ['user_id' => $admin, 'description' => 'test', 'permissions' => 'read_write', 'consumer_key' => wc_api_hash($key), 'consumer_secret' => $sec, 'truncated_key' => substr($key, -7)]);
$key_id = $wpdb->insert_id;
$p = new WC_Product_Simple(); $p->set_name('Testkussen'); $p->set_regular_price('48'); $p->set_status('publish'); $p->save();
$woo = fn(array $body) => ['POST', rest_url('wc/v3/orders'), ['Content-Type: application/json', 'X-TLS: 1', 'Authorization: Basic ' . base64_encode("$key:$sec")], wp_json_encode($body)];
$buy = fn(string $id, array $extra = []) => $woo($extra + ['status' => 'pending', 'payment_method' => 'bacs', 'billing' => ['first_name' => 'Test', 'last_name' => 'Tegelijk', 'phone' => '8820305'], 'line_items' => [['product_id' => $p->get_id(), 'quantity' => 1]], 'meta_data' => [['key' => '_ssh_checkout_id', 'value' => $id], ['key' => '_ssh_source', 'value' => 'test']]]);
$resolve = fn(string $id, array $extra = []) => $all([$signed('/checkout/resolve', ['checkoutId' => $id] + $extra)])[0][1];
$orders = fn(string $id) => wc_get_orders(['meta_key' => '_ssh_checkout_id', 'meta_value' => $id, 'limit' => -1]);
$id = wp_generate_uuid4();
$ok('onbekend id', $resolve($id) == ['orderId' => null, 'busy' => false, 'customerId' => null]);
$r = $all(array_fill(0, 8, $buy($id, ['customer_id' => $ids[0]])));
$ok('één bestelling zonder mailadres', $codes($r) == ['201' => 1, '409 ssc_duplicate' => 7] && count($orders($id)) === 1, $codes($r));
$o = $orders($id)[0] ?? null;
$ok('bestelling hangt aan de klant', $o && (int) $o->get_customer_id() === $ids[0] && (float) $o->get_total() === 48.0);
$ok('site vindt hem terug', $o && $resolve($id)['orderId'] === $o->get_id());
$ok('klant met geldige sessie', $resolve($id, ['customer' => $ids[1], 'v' => (int) get_user_meta($ids[1], '_ssc_session_version', true) ?: 1])['customerId'] === $ids[1] && $resolve($id, ['customer' => $ids[1], 'v' => 99])['customerId'] === null);
if ($o) { $o->set_status('cancelled'); $o->save(); }
$r = $all(array_fill(0, 4, $buy($id)));
$ok('na annuleren mag het opnieuw, weer één', $codes($r) == ['201' => 1, '409 ssc_duplicate' => 3], $codes($r));
$id2 = wp_generate_uuid4();
$r = $all([$buy($id2, ['line_items' => [['product_id' => 99999999, 'quantity' => 1]]])]);
$ok('geweigerde bestelling blokkeert de volgende poging niet', $r[0][0] >= 400 && $all([$buy($id2)])[0][0] === 201, $codes($r));
$wpdb->query($wpdb->prepare('UPDATE ' . $t('checkout') . ' SET order_id=0, created=created-100 WHERE checkout_id=%s', $id2));
$ok('halverwege gestopt: toch teruggevonden', $all([$buy($id2)])[0][0] === 409 && count($orders($id2)) === 1);

// Webhook: handtekening en volgorde van de bezorgstatus.
$wpdb->query('INSERT INTO ' . $t('message') . " (channel, kind, target, status, wamid, cost, created) VALUES ('wa','code','5978820306','sent','wamid.TEST',7700," . time() . ')');
$hook = function (string $status, ?string $secret = SLEEPSTORE_WA_APP_SECRET) {
    $json = wp_json_encode(['entry' => [['changes' => [['value' => ['statuses' => [['id' => 'wamid.TEST', 'status' => $status]]]]]]]]);
    return ['POST', rest_url('sleepstore/v1/wa/webhook'), ['Content-Type: application/json', 'X-Hub-Signature-256: sha256=' . hash_hmac('sha256', $json, (string) $secret)], $json];
};
$status = fn() => $wpdb->get_var('SELECT status FROM ' . $t('message') . " WHERE wamid='wamid.TEST'");
$ok('foute handtekening', $all([$hook('read', 'fout')])[0][0] === 401 && $status() === 'sent');
$ok('bezorgd', $all([$hook('delivered')])[0][0] === 200 && $status() === 'delivered');
$all([$hook('sent')]); $all([$hook('failed')]);
$ok('gaat nooit terug', $status() === 'delivered');
$ok('zonder ondertekening geen toegang', $all([['POST', rest_url('sleepstore/v1/auth/start'), ['Content-Type: application/json'], '{}']])[0][0] === 401);

// Bestelbericht: hooguit één keer, en niet als het uit staat.
SSC_WhatsApp::send_order($orders($id2)[0]->get_id(), 'order_received');
$n = fn() => (int) $wpdb->get_var('SELECT COUNT(*) FROM ' . $t('message') . " WHERE kind='order_received'");
$ok('bericht staat uit', $n() === 0);
SSC_Store::save(['send' => ['order_received']]);
ini_set('error_log', '/dev/null');
for ($i = 0; $i < 3; $i++) SSC_WhatsApp::send_order($orders($id2)[0]->get_id(), 'order_received');
$ok('één bericht per bestelling', $n() === 1);

require_once ABSPATH . 'wp-admin/includes/user.php';
foreach (get_users(['meta_key' => 'last_name', 'meta_value' => 'Tegelijk']) as $u) wp_delete_user($u->ID);
foreach ([$id, $id2] as $x) foreach ($orders($x) as $o) $o->delete(true);
$p->delete(true);
$wpdb->delete($wpdb->prefix . 'woocommerce_api_keys', ['key_id' => $key_id]);
$clean(); delete_option('ssc_settings');
$filled ? update_option('ssc_backfill', $filled) : delete_option('ssc_backfill');
echo "$good goed, $bad fout\n";
if ($bad) exit(1);
