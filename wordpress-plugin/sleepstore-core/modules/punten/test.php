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
$_GET['punten'] = (string) $u; ob_start(); SSC_Points::admin(); $html = ob_get_clean();
T::ok('beheer', str_contains($html, 'excuus voor late levering'));
$sums = $wpdb->get_results('SELECT order_id, COUNT(DISTINCT user_id) n FROM ' . SSC_Store::t('points') . " WHERE type IN ('earned','correction') GROUP BY order_id HAVING n>1");
T::same('nooit twee accounts op één bestelling', [], $sums);
