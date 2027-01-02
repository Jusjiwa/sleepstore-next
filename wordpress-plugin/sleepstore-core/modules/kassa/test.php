<?php
$u = T::customer();
SSC_Store::set_customer($u, ['phone' => '5978680001', 'phone_at' => time()]);
$do = function (string $m, string $path, array $q = [], ?array $body = null) { $r = new WP_REST_Request($m, "/wc-sleepstore/v1$path"); $r->set_query_params($q); if ($body !== null) { $r->set_body(wp_json_encode($body)); $r->set_header('Content-Type', 'application/json'); } return rest_do_request($r); };
wp_set_current_user(0);
foreach ([['GET', '/rates'], ['GET', '/customer'], ['GET', "/customers/$u/points"], ['POST', "/customers/$u/points/redeem"], ['POST', '/stock-alert']] as [$m, $path]) T::same("zonder sleutel $path", 401, $do($m, $path)->get_status());
wp_set_current_user($u);
T::same('klant mag dit niet', 403, $do('GET', '/rates')->get_status());
wp_set_current_user(T::customer('shop_manager'));
SSC_Rates::set('39', '0,93', true, 0);
T::same('koersen', [39, 0.93], array_slice(array_values($do('GET', '/rates')->get_data()), 0, 2));
$d = $do('GET', '/customer', ['phone' => '868 0001'])->get_data();
T::same('klant gevonden', [true, $u], [$d['found'], $d['id']]);
T::same('onbekend nummer', ['found' => false], $do('GET', '/customer', ['phone' => '8680002'])->get_data());
T::same('te weinig punten', 409, $do('POST', "/customers/$u/points/redeem", [], ['key' => 'kassa-sleutel-000001'])->get_status());
SSC_Points::manual((string) $u, 100, 'proef', 0);
$r = $do('POST', "/customers/$u/points/redeem", [], ['key' => 'kassa-sleutel-000001'])->get_data();
T::ok('code aan de kassa', str_starts_with($r['code'] ?? '', 'SS-'));
$p = T::product('48', ['stock_status' => 'outofstock']);
T::same('voorraadbericht aan de kassa', ['ok' => true], $do('POST', '/stock-alert', [], ['productId' => $p->get_id(), 'phone' => '8680001', 'consent' => true])->get_data());
T::same('bron kassa', 'kassa', $wpdb->get_var('SELECT source FROM ' . SSC_Store::t('alert') . " WHERE product_id={$p->get_id()}"));

wp_set_current_user(0);
// Zo herkennen we een aankoop in de winkel
$o = new WC_Order(); $o->set_customer_id($u); $o->set_created_via('sleepstore-pos'); $o->save();
$o2 = new WC_Order(); $o2->set_customer_id($u); $o2->save();
$list = array_column(T::site('GET', '/me/orders', ['customer' => $u, 'v' => SleepStore_Core::session_of($u)['sessionVersion']])->get_data(), 'source', 'id');
T::same('winkel of online', ['kassa', 'webshop'], [$list[$o->get_id()] ?? '', $list[$o2->get_id()] ?? '']);
$o->delete(true); $o2->delete(true);
if (!function_exists('sspos_create_order')) { echo "companion.php ontbreekt: bestellingen van de kassa niet getest\n"; return; }
wp_set_current_user(T::customer('shop_manager'));
// Bestelling van de kassa met klant en code, via de companion uit sleepstore-pos
$pillow = T::product('48');
$make = function (string $key) use ($do, $u, $pillow, $r) { $q = new WP_REST_Request('POST', '/wc-sspos/v1/orders'); $q->set_body(wp_json_encode(['sspos_transaction_id' => $key, 'status' => 'completed', 'customer_id' => $u, 'line_items' => [['product_id' => $pillow->get_id(), 'quantity' => 2]], 'coupon_lines' => [['code' => $r['code']]]])); $q->set_header('Content-Type', 'application/json'); return rest_do_request($q); };
$key = wp_generate_uuid4(); $a = $make($key); $b = $make($key);
T::same('bestelling één keer', [201, 200, true], [$a->get_status(), $b->get_status(), $a->get_data()['order_id'] === $b->get_data()['order_id']]);
SSC_Points::flush();
T::same('punten voor de winkelaankoop, na korting', 91, SSC_Points::sums($u)['total']);
T::same('code op', 400, $make(wp_generate_uuid4())->get_status());
wp_set_current_user(0);
