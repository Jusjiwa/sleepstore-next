<?php
update_option('ssc_points_start', time() - 700 * DAY_IN_SECONDS);
$sum = fn(int $u) => SSC_Points::sums($u)['total'];
$ready = fn(int $u) => SSC_Points::sums($u)['available'];
$rows = fn(int $order) => (int) $wpdb->get_var('SELECT COUNT(*) FROM ' . SSC_Store::t('points') . " WHERE order_id=$order");
$pillow = T::product('48'); $duvet = T::product('124.99');
$order = function (int $user, array $lines, int $days = 0, string $status = 'processing', float $ship = 0, string $code = '') {
    $o = new WC_Order(); $o->set_customer_id($user);
    foreach ($lines as [$p, $q]) $o->add_product($p, $q);
    if ($ship) { $s = new WC_Order_Item_Shipping(); $s->set_total($ship); $o->add_item($s); }
    $o->calculate_totals();
    if ($code) { $r = $o->apply_coupon($code); if (is_wp_error($r)) throw new Exception($r->get_error_message()); }
    $o->save();
    $o->set_status($status);
    if ($days) $o->set_date_paid(time() - $days * DAY_IN_SECONDS);
    $o->save();
    SSC_Points::flush();
    return $o;
};
$refund = function (WC_Order $o, float $amount, array $lines = []) { $r = wc_create_refund(['order_id' => $o->get_id(), 'amount' => $amount, 'line_items' => $lines]); if (is_wp_error($r)) throw new Exception($r->get_error_message()); SSC_Points::flush(); return $r; };

$u = T::customer();
$o = $order($u, [[$duvet, 1]], 0, 'on-hold', 10);
T::same('niet betaald: geen punten', 0, $sum($u));
$o->set_status('processing'); $o->save(); SSC_Points::flush();
T::same('betaald: 124 punten, zonder verzendkosten en naar beneden', 124, $sum($u));
T::same('nog niet te gebruiken', 0, $ready($u));
for ($i = 0; $i < 10; $i++) { do_action('woocommerce_update_order', $o->get_id()); SSC_Points::flush(); }
$o->set_status('completed'); $o->save(); SSC_Points::flush();
T::same('tien keer hetzelfde signaal', [124, 1], [$sum($u), $rows($o->get_id())]);
$out = T::parallel(8, "SSC_Points::sync({$o->get_id()});");
T::same('tegelijk geboekt', 124, $sum($u));
$refund($o, 24.99);
T::same('deel terugbetaald', 100, $sum($u));
$refund($o, 10);
T::same('nog een deel', 90, $sum($u));
$o = wc_get_order($o->get_id()); $o->set_status('cancelled'); $o->save(); SSC_Points::flush();
T::same('geannuleerd', 0, $sum($u));
$o->set_status('completed'); $o->save(); SSC_Points::flush();
T::same('toch weer betaald', 90, $sum($u));
wc_get_order($o->get_id()); // dit verzoek kent hem als betaald; een ander annuleert hem nu
T::parallel(1, "remove_action('shutdown', ['SSC_Points', 'flush'], 5); \$o = wc_get_order({$o->get_id()}); \$o->set_status('cancelled'); \$o->save();");
SSC_Points::sync($o->get_id());
T::same('leest de bestelling vers', 0, $sum($u));
$o = SSC_Store::fresh_order($o->get_id()); $o->set_status('completed'); $o->save(); SSC_Points::flush();
$o->delete(true); SSC_Points::flush();
T::same('verwijderd', 0, $sum($u));

// Verzendkosten terug kost geen punten
$u = T::customer(); $o = $order($u, [[$pillow, 1]], 0, 'processing', 10);
$ship = array_key_first($o->get_items('shipping'));
$refund($o, 10, [$ship => ['qty' => 0, 'refund_total' => 10]]);
T::same('verzendkosten terug', 48, $sum($u));

// Gast en later koppelen
$g = $order(0, [[$pillow, 2]], 20, 'completed');
T::same('gast krijgt niets', 0, $rows($g->get_id()));
$a = T::customer(); $b = T::customer();
$g->set_customer_id($a); $g->save(); SSC_Points::flush();
T::same('later gekoppeld', [96, 96], [$sum($a), $ready($a)]);
$g->set_customer_id($b); $g->save(); SSC_Points::flush();
T::same('tweede account krijgt niets', [96, 0], [$sum($a), $sum($b)]);
$old = $order(0, [[$pillow, 1]], 400, 'completed'); $old->set_customer_id($b); $old->save(); SSC_Points::flush();
T::same('ouder dan 12 maanden koppelen', 0, $sum($b));
$staff = T::customer('shop_manager'); $order($staff, [[$pillow, 1]], 20);
T::same('medewerker spaart niet', 0, $sum($staff));
update_option('ssc_points_start', time() - DAY_IN_SECONDS);
$c = T::customer(); $order($c, [[$pillow, 1]], 5);
T::same('betaald voor de start', 0, $sum($c));
update_option('ssc_points_start', time() - 700 * DAY_IN_SECONDS);

// Inwisselen
$u = T::customer(); $order($u, [[$pillow, 5]], 20, 'completed');
T::same('240 punten klaar', 240, $ready($u));
$key = 'aaaaaaaa-bbbb-cccc-dddd-000000000001';
$r = SSC_Points::redeem($u, $key);
T::same('zelfde verzoek, zelfde code', $r['code'], SSC_Points::redeem($u, $key)['code']);
T::same('140 over', 140, $r['available']);
$cp = new WC_Coupon($r['code']);
T::same('coupon', ['fixed_cart', '5', 1, 0], [$cp->get_discount_type(), wc_format_decimal($cp->get_amount(), false, true), $cp->get_usage_limit(), $cp->get_usage_count()]);
T::ok('niets wat de kassa weigert', !(float) $cp->get_minimum_amount() && !$cp->get_email_restrictions() && !$cp->get_exclude_sale_items() && !$cp->get_excluded_product_ids());
T::ok('12 maanden geldig', abs($cp->get_date_expires()->getTimestamp() - strtotime('+12 months')) < 60);
SSC_Points::redeem($u, "$key-b");
T::throws('te weinig punten', 'ssc_points', fn() => SSC_Points::redeem($u, "$key-c"));
T::throws('slechte sleutel', 'ssc_key', fn() => SSC_Points::redeem($u, 'kort'));
wp_delete_post($cp->get_id(), true); wp_cache_flush();
T::same('afgebroken na boeken: coupon komt alsnog', true, (new WC_Coupon(SSC_Points::redeem($u, $key)['code']))->get_id() > 0);

$v = T::customer(); $order($v, [[$pillow, 3]], 20, 'completed');
$out = T::parallel(20, "try { echo SSC_Points::redeem($v, 'gelijktijdig-verzoek-'.getmypid())['code']; } catch (SSC_Error \$e) { echo \$e->slug; }");
T::same('20 tegelijk met 144 punten: één code', 1, count(preg_grep('/^SS-/', $out)));
T::same('saldo klopt', 44, $sum($v));
$w = T::customer(); $order($w, [[$pillow, 5]], 20, 'completed');
$out = T::parallel(10, "echo SSC_Points::redeem($w, 'steeds-dezelfde-sleutel')['code'];");
T::same('10 keer hetzelfde verzoek tegelijk', [1, 140], [count(array_unique($out)), $sum($w)]);

// Bestelling met code
$code = $r['code'];
$o = $order($u, [[$pillow, 2]], 0, 'processing', 0, $code);
T::same('korting telt niet mee voor punten', 40 + 91, $sum($u));
T::same('code werkt één keer', true, is_wp_error((function () use ($pillow, $code) { $x = new WC_Order(); $x->add_product($pillow, 1); $x->calculate_totals(); $x->save(); return $x->apply_coupon($code); })()));
$refund($o, (float) $o->get_total());
T::same('alles terug: punten van de code ook', 40 + 100, $sum($u));
$o = wc_get_order($o->get_id()); $o->save(); SSC_Points::flush();
T::same('en maar één keer', 140, $sum($u));
wp_cache_flush();
T::ok('code vervallen', (new WC_Coupon($code))->get_date_expires()->getTimestamp() < time());

// Onder nul mag: eerst inwisselen, dan terugbrengen
$n = T::customer(); $o = $order($n, [[$pillow, 3]], 20, 'completed'); SSC_Points::redeem($n, 'negatief-saldo-sleutel');
$refund($o, 144);
T::same('onder nul', [-100, 0], [$sum($n), $ready($n)]);

// Gebruiken bij afrekenen, via dezelfde route als de site
$admin = T::customer('administrator'); $me = get_current_user_id();
$site = function (int $user, array $lines, string $use, array $more = []) use ($admin) {
    wp_set_current_user($admin);
    $r = new WP_REST_Request('POST', '/wc/v3/orders');
    $r->set_header('Content-Type', 'application/json');
    $r->set_body(wp_json_encode($more + ['customer_id' => $user, 'status' => 'on-hold', 'payment_method' => 'bacs', 'set_paid' => false,
        'line_items' => array_map(fn($l) => ['product_id' => $l[0]->get_id(), 'quantity' => $l[1]], $lines),
        'shipping_lines' => [['method_id' => 'flat_rate', 'method_title' => 'Bezorgen', 'total' => '10']],
        'meta_data' => [['key' => '_ssh_source', 'value' => 'sleepstore_next'], ['key' => '_ssh_checkout_id', 'value' => wp_generate_uuid4()], ['key' => '_ssc_points_use', 'value' => $use]]]));
    $res = rest_do_request($r); SSC_Points::flush(); wp_set_current_user(0);
    return $res;
};
$status = function (int $id, string $to) { $o = wc_get_order($id); $o->set_status($to); $o->save(); SSC_Points::flush(); return $o; };
$loose = fn() => (int) $wpdb->get_var('SELECT COUNT(*) FROM ' . SSC_Store::t('points') . ' WHERE order_id=0 AND type=\'spent\'');
$p = T::customer(); $order($p, [[$pillow, 8]], 20, 'completed'); // 384 punten
T::same('te gebruiken in hele stappen', 300, SSC_Points::usable($p));
$r = $site($p, [[$pillow, 2]], '300'); $d = $r->get_data(); $id = (int) ($d['id'] ?? 0);
T::same('bestelling met 15 dollar korting', [201, 91.0, 15.0, 'spaarpunten', 'on-hold'], [$r->get_status(), (float) $d['total'], (float) $d['discount_total'], $d['coupon_lines'][0]['code'] ?? '', $d['status'] ?? '']);
T::same('punten eraf', [84, 300, 0], [$sum($p), SSC_Points::used($id), $loose()]);
$status($id, 'processing'); $status($id, 'completed');
T::same('betaald: korting en verzendkosten sparen niet', 84 + 81, $sum($p));
$status($id, 'cancelled');
T::same('geannuleerd: punten terug', [384, 0], [$sum($p), SSC_Points::used($id)]);
$status($id, 'cancelled'); SSC_Points::daily();
T::same('en maar één keer', 384, $sum($p));
T::ok('terughalen kan', SSC_Points::can_restore(wc_get_order($id)));
$status($id, 'on-hold');
T::same('weer actief: weer eraf', [84, 300], [$sum($p), SSC_Points::used($id)]);
$o = wc_get_order($id); $o->calculate_totals(); $o->save();
T::same('opnieuw uitrekenen houdt de korting', 91.0, (float) $o->get_total());
$o->recalculate_coupons(); $o->save(); SSC_Points::flush();
T::same('ook via de coupons', [91.0, 84], [(float) wc_get_order($id)->get_total(), $sum($p)]);
$o = wc_get_order($id); $o->remove_coupon('spaarpunten'); $o->save(); SSC_Points::flush();
T::same('korting eraf gehaald: punten terug', 384, $sum($p));

$r = $site($p, [[$pillow, 2]], '300'); $id = $r->get_data()['id']; $status($id, 'processing');
$refund(wc_get_order($id), 20);
T::same('deel terug: punten blijven gebruikt', 300, SSC_Points::used($id));
$refund(wc_get_order($id), 71);
T::same('alles terug: punten terug, gespaarde eraf', [384, 0], [$sum($p), SSC_Points::used($id)]);
$r = $site($p, [[$pillow, 2]], '300'); wc_get_order($r->get_data()['id'])->delete(true); SSC_Points::flush();
T::same('verwijderd: punten terug', 384, $sum($p));
$r = $site($p, [[$pillow, 2]], '300'); wc_get_order($r->get_data()['id'])->delete(); SSC_Points::flush();
T::same('prullenbak: punten terug', 384, $sum($p));

$err = fn($r) => [$r->get_status(), $r->get_data()['code'] ?? '', $r->get_data()['data']['usable'] ?? $r->get_data()['data']['max'] ?? null];
$count = fn() => count(wc_get_orders(['limit' => -1, 'return' => 'ids', 'type' => 'shop_order']));
$had = $count(); $small = T::product('10');
T::same('te veel punten', [409, 'ssc_points', 300], $err($site($p, [[$pillow, 2]], '400')));
T::same('nooit gratis', [409, 'ssc_points_max', 100], $err($site($p, [[$small, 1]], '200')));
T::same('te klein voor korting', [409, 'ssc_points_max', 0], $err($site($p, [[T::product('5'), 1]], '100')));
foreach (['150', '-100', '1e2', '100.0', ' 100', '0'] as $bad) T::same("vreemd aantal $bad", [400, 'ssc_points_order'], array_slice($err($site($p, [[$pillow, 2]], $bad)), 0, 2));
T::same('gast', [400, 'ssc_points_order'], array_slice($err($site(0, [[$pillow, 2]], '100')), 0, 2));
T::same('met nog een coupon', [400, 'ssc_points_order'], array_slice($err($site($p, [[$pillow, 2]], '100', ['coupon_lines' => [['code' => 'x']]])), 0, 2));
T::same('niets besteld, niets afgeschreven', [$had, 384, 0], [$count(), $sum($p), $loose()]);
T::same('zonder punten verzonnen code', 400, (function () use ($admin, $pillow) { wp_set_current_user($admin); $r = new WP_REST_Request('POST', '/wc/v3/orders'); $r->set_body_params(['line_items' => [['product_id' => $pillow->get_id(), 'quantity' => 1]], 'coupon_lines' => [['code' => 'spaarpunten']]]); $s = rest_do_request($r)->get_status(); wp_set_current_user(0); return $s; })());
$mods = (array) SSC_Store::setting('modules');
SSC_Store::save(['modules' => ['punten' => false] + $mods]);
T::same('punten staan uit', [503, 'ssc_off'], array_slice($err($site($p, [[$pillow, 2]], '100')), 0, 2));
SSC_Store::save(['modules' => $mods]);
$order($staff, [[$pillow, 9]], 20, 'completed');
T::same('medewerker', [409, 'ssc_points', 0], $err($site($staff, [[$pillow, 2]], '100')));
// WooCommerce weigert de bestelling zelf
T::ok('bestelling mislukt', $site($p, [[$pillow, 2]], '100', ['line_items' => [['product_id' => 99999999, 'quantity' => 1]]])->get_status() >= 400);
T::same('mislukt: niets afgeschreven', [384, 0], [$sum($p), $loose()]);
$no = fn($v, $c) => $c->get_code() === 'spaarpunten' ? false : $v; add_filter('woocommerce_coupon_is_valid', $no, 99, 2);
T::same('korting mislukt: geen bestelling', 400, $site($p, [[$pillow, 2]], '100')->get_status()); remove_filter('woocommerce_coupon_is_valid', $no, 99);
T::same('en de punten terug', [384, 0], [$sum($p), $loose()]);
// Server stopte na het reserveren
$wpdb->insert(SSC_Store::t('points'), ['user_id' => $p, 'type' => 'spent', 'points' => -300, 'unique_key' => 'u:weg', 'coupon' => 'spaarpunten', 'note' => '', 'available_at' => time(), 'created' => time() - 1000]);
T::same('afgebroken poging houdt niets vast', 201, $site($p, [[$pillow, 2]], '300')->get_status());
T::same('opgeruimd', [84, 0], [$sum($p), $loose()]);

// Samen met vanzelf vervallen en terughalen (modules/annuleren)
$h = T::customer(); $order($h, [[$pillow, 8]], 20, 'completed'); // 384
update_option('ssc_expire_from', time() - 30 * DAY_IN_SECONDS);
SSC_Store::save(['expire_live' => true, 'send' => [], 'month_usd' => 100.0]);
$id = (int) $site($h, [[$pillow, 2]], '300')->get_data()['id'];
$noon = intdiv(time() - 3 * HOUR_IN_SECONDS, DAY_IN_SECONDS) * DAY_IN_SECONDS + 15 * HOUR_IN_SECONDS;
$expire = function (int $id) use ($noon) { $o = wc_get_order($id); $o->set_date_created($noon - 8 * DAY_IN_SECONDS); $o->update_meta_data('_ssc_reminded_at', (string) ($noon - 2 * DAY_IN_SECONDS)); $o->save(); SSC_Expire::run($noon); SSC_Points::flush(); as_unschedule_all_actions('ssc_notify'); return wc_get_order($id)->get_status(); };
$pay = function (string $path, int $id, array $more = []) { $r = T::site('POST', $path, [], $more + ['order' => $id, 'key' => wc_get_order($id)->get_order_key()]); SSC_Points::flush(); return $r->get_status(); };
$pdf = ['file' => base64_encode("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer << /Root 1 0 R >>\n%%EOF\n")];
T::same('vervallen: punten terug', ['cancelled', 384], [$expire($id), $sum($h)]);
T::same('terughalen zonder bewijs kost nog niets', [200, 384], [$pay('/payment/restore', $id), $sum($h)]);
T::same('met bewijs: weer actief en punten eraf', [201, 'on-hold', 84, 300], [$pay('/payment/proof', $id, $pdf), wc_get_order($id)->get_status(), $sum($h), SSC_Points::used($id)]);
$id = (int) $site($h2 = (function () use ($order, $pillow) { $c = T::customer(); $order($c, [[$pillow, 8]], 20, 'completed'); return $c; })(), [[$pillow, 2]], '300')->get_data()['id'];
$expire($id); $site($h2, [[$pillow, 2]], '300');
T::same('punten intussen gebruikt: niet terug te halen', [409, 84], [$pay('/payment/restore', $id), $sum($h2)]);
SSC_Store::save(['expire_live' => false]);

// Winkelcode en online
$q = T::customer(); $order($q, [[$pillow, 5]], 20, 'completed'); // 240
$c1 = SSC_Points::redeem($q, 'winkelcode-sleutel-1')['code']; $c2 = SSC_Points::redeem($q, 'winkelcode-sleutel-2');
T::ok('korte code', (bool) preg_match('/^SS-[A-Z2-9]{4}-[A-Z2-9]{4}$/', $c1));
T::same('ongebruikte codes tellen online mee', [40, 200, 'open'], [$sum($q), $c2['usable'], $c2['status']]);
T::same('winkelcode werkt niet online', 400, $site(0, [[$pillow, 1]], '', ['coupon_lines' => [['code' => $c1]]])->get_status());
$r = $site($q, [[$pillow, 2]], '100');
T::same('oudste code terug naar punten', [201, 40, 100], [$r->get_status(), $sum($q), SSC_Points::usable($q)]);
T::same('teruggezette code niet meer in het overzicht', [$c2['code']], array_column(SSC_Points::overview($q)['coupons'], 'code'));
wp_cache_flush();
$x = new WC_Order(); $x->add_product($pillow, 1); $x->calculate_totals(); $x->save();
T::ok('teruggezette code werkt niet meer', is_wp_error($x->apply_coupon($c1)));
// De kassa had hem net gecontroleerd toen hij werd teruggezet
$it = new WC_Order_Item_Coupon(); $it->set_code(strtolower($c1)); $it->set_discount(5); $x->add_item($it); $x->set_status('completed'); $x->save(); SSC_Points::flush();
T::same('toch gebruikt: kost alsnog 100', 40, $sum($q));
T::same('code 2 eerst terug, dan afgeschreven', 0, SSC_Points::usable($q));
$x->set_status('cancelled'); $x->save(); SSC_Points::flush(); SSC_Points::daily();
T::same('en terug bij annuleren', 100, SSC_Points::usable($q));
T::ok('terughalen kan niet met uitgegeven punten', (function () use ($site, $status, $q, $pillow, $r) { $id = $r->get_data()['id']; $status($id, 'cancelled'); $n = $site($q, [[$pillow, 2]], '200')->get_status(); return $n === 201 && !SSC_Points::can_restore(wc_get_order($id)); })());

// Tegelijk
$m = T::customer(); $order($m, [[$pillow, 5]], 20, 'completed'); // 240
$code2 = "wp_set_current_user($admin); \$r = new WP_REST_Request('POST', '/wc/v3/orders'); \$r->set_body_params(['customer_id' => $m, 'status' => 'on-hold', 'line_items' => [['product_id' => {$pillow->get_id()}, 'quantity' => 2]], 'meta_data' => [['key' => '_ssh_source', 'value' => 'sleepstore_next'], ['key' => '_ssh_checkout_id', 'value' => wp_generate_uuid4()], ['key' => '_ssc_points_use', 'value' => '200']]]); echo rest_do_request(\$r)->get_status();";
$out = T::parallel(8, $code2);
T::same('acht bestellingen tegelijk, één met punten', [1, 40], [count(array_keys($out, '201')), $sum($m)]);
$m2 = T::customer(); $order($m2, [[$pillow, 5]], 20, 'completed'); $uuid = wp_generate_uuid4();
$out = T::parallel(6, str_replace(['=> ' . $m . ',', 'wp_generate_uuid4()'], ['=> ' . $m2 . ',', "'$uuid'"], $code2));
T::same('zes keer dezelfde poging', [1, 40], [count(array_keys($out, '201')), $sum($m2)]);
$s = SleepStore_Core::session_of($m2);
$d = T::site('GET', '/me/points', ['customer' => $m2, 'v' => $s['sessionVersion']])->get_data();
T::same('overzicht', [0, 'spent', -200], [$d['usable'], $d['history'][0]['type'], $d['history'][0]['points']]);
T::ok('met bestelnummer', $d['history'][0]['order'] !== '');
$mid = (int) wc_get_orders(['customer_id' => $m2, 'status' => 'on-hold', 'limit' => 1, 'return' => 'ids'])[0];
$d = T::site('GET', "/me/orders/$mid", ['customer' => $m2, 'v' => $s['sessionVersion']])->get_data();
T::same('in de bestelling', [200, 10.0], [$d['pointsUsed'], (float) $d['discount']]);
T::same('ook in de lijst', [200, 1], (fn($x) => [$x['pointsUsed'], count($x['lines'])])(array_column(T::site('GET', '/me/orders', ['customer' => $m2, 'v' => $s['sessionVersion']])->get_data(), null, 'id')[$mid]));

// De site viel uit tussen aanmaken en bevestigen: na een uur komen de punten terug
$m3 = T::customer(); $order($m3, [[$pillow, 5]], 20, 'completed');
wp_set_current_user($admin);
$hid = (function () use ($m3, $pillow) { $r = new WP_REST_Request('POST', '/wc/v3/orders'); $r->set_body_params(['customer_id' => $m3, 'status' => 'pending', 'payment_method' => 'bacs', 'line_items' => [['product_id' => $pillow->get_id(), 'quantity' => 2]], 'meta_data' => [['key' => '_ssh_source', 'value' => 'sleepstore_next'], ['key' => '_ssc_points_use', 'value' => '200']]]); return rest_do_request($r)->get_data()['id']; })();
$was = $sum($m3); $wpdb->query("UPDATE {$wpdb->prefix}wc_orders SET date_updated_gmt='" . gmdate('Y-m-d H:i:s', time() - 3700) . "' WHERE id=$hid"); wp_cache_flush();
SSC_Unpaid::sweep(); SSC_Points::flush();
T::same('niet afgemaakt: punten terug', [40, 240], [$was, $sum($m3)]);

// Verlaten concept van de kassa: WooCommerce wist het na een dag
$c3 = SSC_Points::redeem($m3, 'verlaten-concept-0001')['code'];
$draft = (function () use ($c3, $pillow) { $r = new WP_REST_Request('POST', '/wc/v3/orders'); $r->set_body_params(['status' => 'checkout-draft', 'created_via' => 'sleepstore-pos', 'line_items' => [['product_id' => $pillow->get_id(), 'quantity' => 1]], 'coupon_lines' => [['code' => $c3]]]); return rest_do_request($r)->get_data()['id']; })();
$cv = fn() => array_column(SSC_Points::overview($m3)['coupons'], null, 'code')[$c3];
T::ok('concept houdt de code vast, met tijd', $cv()['used'] && $cv()['usedAt'] > time() - 60);
$wpdb->query("UPDATE {$wpdb->prefix}wc_orders SET date_updated_gmt='" . gmdate('Y-m-d H:i:s', time() - 90000) . "' WHERE id=$draft"); wp_cache_flush();
do_action('woocommerce_cleanup_draft_orders');
T::same('concept gewist: code weer vrij', [false, false, 0, 'open'], [(bool) wc_get_order($draft), $cv()['used'], $cv()['usedAt'], $cv()['status']]);
$paid = $order(0, [[$pillow, 1]], 0, 'completed', 0, $c3); $paid->delete(true);
T::same('betaalde bestelling gewist: code blijft gebruikt', true, $cv()['used']);
wp_set_current_user($me);

// Vervallen
$e = T::customer(); $order($e, [[$pillow, 1]], 370, 'completed');
$wpdb->query('UPDATE ' . SSC_Store::t('points') . " SET created=created-1 WHERE user_id=$e");
$had = $sum($e);
$f = T::customer(); $order($f, [[$pillow, 1]], 350, 'completed');
SSC_Points::daily(); SSC_Points::daily();
T::same('ouder dan een jaar', 0, $sum($e)); T::same('binnen een jaar blijft', 48, $sum($f));
$wpdb->query('UPDATE ' . SSC_Store::t('points') . ' SET available_at=available_at-' . 20 * DAY_IN_SECONDS . " WHERE user_id=$f");
SSC_Points::daily(); SSC_Points::daily();
T::same('vervallen, één keer', 0, $sum($f));

// Met de hand, en routes
T::throws('zonder reden', 'ssc_note', fn() => SSC_Points::manual((string) $u, 5, '', 1));
SSC_Points::manual((string) $u, 5, 'excuus voor late levering', 1);
T::same('met de hand', 145, $sum($u));
$s = SleepStore_Core::session_of($u);
$d = T::site('GET', '/me/points', ['customer' => $u, 'v' => $s['sessionVersion']])->get_data();
T::same('eigen overzicht', [145, 2], [$d['total'], count($d['coupons'])]);
T::same('zonder geldige sessie', 401, T::site('GET', '/me/points', ['customer' => $u, 'v' => 99])->get_status());
T::ok('niets van een ander', !str_contains(wp_json_encode(T::site('GET', '/me/points', ['customer' => $v, 'v' => 1])->get_data()), $code));
$d = T::site('POST', '/me/points/redeem', ['customer' => $u, 'v' => 1], ['key' => 'via-de-site-0000001']);
T::same('inwisselen via de site', [200, 45], [$d->get_status(), $d->get_data()['total'] ?? null]);
ob_start(); SSC_Points::ledger($u); SSC_Points::admin(); $html = ob_get_clean();
T::ok('beheer', str_contains($html, 'excuus voor late levering'));
$sums = $wpdb->get_results('SELECT order_id, COUNT(DISTINCT user_id) n FROM ' . SSC_Store::t('points') . " WHERE type IN ('earned','correction') GROUP BY order_id HAVING n>1");
T::same('nooit twee accounts op één bestelling', [], $sums);

// Aan de kassa: dezelfde verzoeken als sleepstore-pos stuurt
wp_set_current_user(get_users(['role' => 'administrator', 'number' => 1])[0]->ID);
$wc = function (string $method, string $path, array $body = []) { $r = new WP_REST_Request($method, "/wc/v3$path"); $method === 'GET' ? $r->set_query_params($body) : $r->set_body_params($body); $x = rest_do_request($r); SSC_Help::flush_shop(); SSC_Points::flush(); return $x; };
$till = T::product('48', ['manage_stock' => true, 'stock_quantity' => 50]);
$stock = function () use ($till) { wp_cache_flush(); return wc_get_product($till->get_id())->get_stock_quantity(); };
$line = fn(int $q = 1) => [['product_id' => $till->get_id(), 'quantity' => $q]];

// Eén code op meer kassa's tegelijk. WooCommerce telt het gebruik pas na de controle en liet er zonder slot meer door.
$u = T::customer(); SSC_Points::manual((string) $u, 600, 'proef', 0);
foreach (['gewoon' => "\$r = new WP_REST_Request('POST', '/wc/v3/orders'); \$r->set_body_params(['status' => 'checkout-draft', 'created_via' => 'sleepstore-pos', 'line_items' => [['product_id' => %d, 'quantity' => 1]], 'coupon_lines' => [['code' => '%s']]]); echo rest_do_request(\$r)->get_status() < 300 ? 'ja' : 'nee';",
    'companion' => "\$o = wc_create_order(['status' => 'checkout-draft', 'created_via' => 'sleepstore-pos']); \$o->add_product(wc_get_product(%d), 1); \$o->save(); echo is_wp_error(\$o->apply_coupon('%s')) ? 'nee' : 'ja';"] as $how => $php) {
    $code = SSC_Points::redeem($u, wp_generate_uuid4())['code'];
    $out = T::parallel(8, 'wp_set_current_user(' . get_current_user_id() . ');' . sprintf($php, $till->get_id(), $code));
    wp_cache_flush();
    T::same("acht kassa's, één code, $how", [1, 7, 1], [count(array_keys($out, 'ja')), count(array_keys($out, 'nee')), (new WC_Coupon($code))->get_usage_count()]);
}
$code = SSC_Points::redeem($u, wp_generate_uuid4(), 0, 'Ria')['code'];
T::same('medewerker van de kassa bewaard', 'Kassa: Ria', $wpdb->get_var($wpdb->prepare('SELECT note FROM ' . SSC_Store::t('points') . ' WHERE coupon=%s', strtolower($code))));
$draft = $wc('POST', '/orders', ['status' => 'checkout-draft', 'line_items' => $line(), 'coupon_lines' => [['code' => $code]]])->get_data()['id'];
wp_cache_flush();
T::same('concept houdt de code vast', 1, (new WC_Coupon($code))->get_usage_count());
$wc('DELETE', "/orders/$draft"); wp_cache_flush();
T::same('concept weg: code weer vrij', 0, (new WC_Coupon($code))->get_usage_count());

// Codes van klanten niet te vinden zonder de hele code
$plain = new WC_Coupon(); $plain->set_code('zomer' . wp_rand()); $plain->set_amount(5); $plain->save();
$codes = fn(array $q) => array_column($wc('GET', '/coupons', $q + ['per_page' => 100])->get_data(), 'code');
T::same('codes van klanten niet in de lijst', [$plain->get_code()], $codes([]));
T::same('ook niet bij zoeken', [], $codes(['search' => 'ss-']));
T::same('hele code werkt', [strtolower($code)], $codes(['code' => strtolower($code)]));

// Een bestelling van de site met punten, afgerekend aan de kassa
foreach (['korting blijft' => true, 'korting eraf' => false] as $what => $stay) {
    $u = T::customer(); SSC_Points::manual((string) $u, 500, 'proef', 0);
    $start = $stock();
    $o = $wc('POST', '/orders', ['status' => 'on-hold', 'customer_id' => $u, 'payment_method' => 'bacs', 'line_items' => $line(2), 'meta_data' => [['key' => '_ssh_source', 'value' => 'sleepstore_next'], ['key' => '_ssh_checkout_id', 'value' => wp_generate_uuid4()], ['key' => '_ssc_points_use', 'value' => '300']]])->get_data();
    $id = $o['id'];
    T::same("$what: besteld", [81.0, 200, $start], [(float) $o['total'], $sum($u), $stock()]);
    T::same("$what: kassa ziet de punten", ['used' => 300, 'discount' => 15.0], $wc('GET', "/orders/$id")->get_data()['sleepstore']['points']);
    $wc('PUT', "/orders/$id", ['status' => 'pending']);
    T::same("$what: even op wachten op betaling", [200, $start], [$sum($u), $stock()]);
    $tx = [['key' => '_sspos_transaction_id', 'value' => wp_generate_uuid4()]];
    $r = $wc('PUT', "/orders/$id", ['line_items' => [['id' => $o['line_items'][0]['id'], 'quantity' => 0], ...$line(3)], 'coupon_lines' => $stay ? [['code' => 'spaarpunten']] : [], 'meta_data' => $tx]);
    T::same("$what: regels vervangen", [200, $stay ? 129.0 : 144.0, $stay ? 200 : 500, $start], [$r->get_status(), (float) $r->get_data()['total'], $sum($u), $stock()]);
    $done = ['status' => 'completed', 'customer_id' => 0, 'payment_method' => 'pos', 'meta_data' => $tx];
    $wc('PUT', "/orders/$id", $done); $r = $wc('PUT', "/orders/$id", $done);
    $worth = $stay ? 129 : 144;
    T::same("$what: afgerekend", [$u, $start - 3, ($stay ? 200 : 500) + $worth, $worth], [$r->get_data()['customer_id'], $stock(), $sum($u), SSC_Points::worth(wc_get_order($id))]);
}
$r = $wc('PUT', "/orders/$id", ['customer_id' => $b = T::customer(), 'meta_data' => $tx]);
T::same('andere klant kiezen mag', $b, $r->get_data()['customer_id']);
$own = $wc('POST', '/orders', ['status' => 'checkout-draft', 'created_via' => 'sleepstore-pos', 'customer_id' => $b, 'line_items' => $line(), 'meta_data' => $tx])->get_data()['id'];
T::same('eigen bon van de kassa: klant eraf mag', 0, $wc('PUT', "/orders/$own", ['status' => 'completed', 'customer_id' => 0])->get_data()['customer_id']);
T::same('spaarpunten op een bestelling zonder punten', 400, $wc('PUT', "/orders/$own", ['coupon_lines' => [['code' => 'spaarpunten']]])->get_status());
$fake = new WC_Coupon(); $fake->set_code('spaarpunten'); $fake->set_amount(5); $fake->save();
T::same('gewone coupon met onze naam werkt niet', 400, $wc('POST', '/orders', ['line_items' => $line(), 'coupon_lines' => [['code' => 'spaarpunten']]])->get_status());
$fake->delete(true);
wp_set_current_user(0);
