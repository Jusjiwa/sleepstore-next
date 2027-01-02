<?php
update_option('woocommerce_manage_stock', 'yes');
$mails = []; $grab = function ($r, $a) use (&$mails) { $mails[] = $a; return true; }; add_filter('pre_wp_mail', $grab, 20, 2);
$warned = function () use (&$mails) { return count(array_filter($mails, fn($m) => str_contains($m['subject'], 'niet alles is er'))); };
$p = T::product('10', ['name' => 'Laatste kussen', 'manage_stock' => true, 'stock_quantity' => 1]);
$n = fn($x = null) => (int) wc_get_product(($x ?? $p)->get_id())->get_stock_quantity();
$make = function (string $from, int $qty = 1, $what = null, string $pay = 'bacs') use ($p) {
    $o = new WC_Order(); $o->add_product(wc_get_product(($what ?? $p)->get_id()), $qty); $o->set_payment_method($pay);
    if ($from === 'site') $o->update_meta_data('_ssh_source', 'sleepstore_next'); elseif ($from === 'kassa') $o->set_created_via('sleepstore-pos');
    $o->calculate_totals(); $o->save(); $o->set_status('on-hold'); $o->save(); return $o->get_id();
};
$to = function (int $id, string $s) { $o = wc_get_order($id); $o->set_status($s); $o->save(); };
$short = fn(int $id) => SSC_Stock::short(wc_get_order($id));

$a = $make('site'); $b = $make('site'); $c = $make('site');
T::same('drie in de wacht: voorraad blijft', 1, $n());
T::same('nog leverbaar', [], $short($b));
$to($c, 'cancelled'); T::same('onbetaald geannuleerd', 1, $n());
$to($a, 'processing'); T::same('eerste betaald', [0, 0], [$n(), $warned()]);
T::same('de ander kan niet meer', ['Laatste kussen'], $short($b));
T::same('betaald: alles er', [], $short($a));
$to($b, 'processing'); T::same('tweede betaald: waarschuwing', [-1, 1], [$n(), $warned()]);
T::ok('notitie', str_contains(wp_json_encode(array_column(wc_get_order_notes(['order_id' => $b]), 'content')), '1 \u00d7 Laatste kussen'));
T::ok('mail noemt geen klant', !str_contains(end($mails)['message'], '@'));
T::same('op het overzicht', 1, count(SSC_Unpaid::todo()));
$to($b, 'completed'); T::same('afgerond: niet nog eens', [-1, 1, 0], [$n(), $warned(), count(SSC_Unpaid::todo())]);
$to($b, 'processing'); wc_update_product_stock(wc_get_product($p->get_id()), 5, 'increase');
T::same('aangevuld: melding weg', [4, 0], [$n(), count(SSC_Unpaid::todo())]);
$to($b, 'cancelled'); T::same('betaald geannuleerd: terug', 5, $n());
$to($c, 'processing'); T::same('geannuleerd en toch betaald', 4, $n());

// Regel wijzigen zolang hij niet betaald is
require_once WC_ABSPATH . 'includes/admin/wc-admin-functions.php';
$d = $make('site'); $o = wc_get_order($d); $i = current($o->get_items()); $i->set_quantity(3); $i->save();
wc_maybe_adjust_line_item_product_stock($i); T::same('regel gewijzigd in de wacht', 4, $n());
$to($d, 'processing'); T::same('betaald: het nieuwe aantal eraf', 1, $n());
$o = wc_get_order($d); $i = current($o->get_items()); $i->set_quantity(2); $i->save();
wc_maybe_adjust_line_item_product_stock($i); T::same('regel gewijzigd na betaling', 2, $n());

// De rest blijft zoals het was
$k = $make('kassa'); T::same('kassa boekt meteen af', 1, $n());
$w = $make('oud'); T::same('oude site ook', 0, $n());
$before = $warned(); $make('kassa'); T::same('kassa onder nul: geen melding', [-1, $before], [$n(), $warned()]);
$pre = T::product('10', ['name' => 'Pre order', 'manage_stock' => true, 'stock_quantity' => 0, 'backorders' => 'notify']);
$e = $make('site', 2, $pre); T::same('nabestellen telt als leverbaar', [], $short($e));
$to($e, 'processing'); T::same('en geeft geen melding', [-2, $before], [$n($pre), $warned()]);
$x = T::product('10', ['name' => 'Zonder aantallen']); $f = $make('site', 3, $x); T::same('zonder voorraadbeheer', [], $short($f));
$x->set_stock_status('outofstock'); $x->save(); T::same('uitverkocht gezet', ['Zonder aantallen'], $short($f));
$x->delete(true); T::same('product weg', 1, count($short($f)));
$two = T::product('10', ['name' => 'Twee over', 'manage_stock' => true, 'stock_quantity' => 2]);
$o = wc_get_order($make('site', 1, $two)); $o->add_product($two, 2); $o->save();
T::same('twee regels uit dezelfde voorraad', ['Twee over'], $short($o->get_id()));

// Al afgeboekt voordat deze module aan ging
$o = wc_get_order($make('site', 1, $two)); wc_reduce_stock_levels($o); $o->get_data_store()->set_stock_reduced($o->get_id(), true);
$to($o->get_id(), 'processing'); T::same('niet dubbel afgeboekt', 1, $n($two));

// Twee tegelijk betaald, laatste stuk
$last = T::product('10', ['name' => 'Eén over', 'manage_stock' => true, 'stock_quantity' => 1]);
$ids = [$make('site', 1, $last), $make('site', 1, $last)];
T::parallel(6, '$o = wc_get_order(' . $ids[0] . '); $o->get_items(); $o->set_status("processing"); $o->save();');
wp_cache_flush(); T::same('zes keer tegelijk op betaald gezet: één keer eraf', 0, $n($last));
wp_cache_flush(); $to($ids[1], 'processing');
T::same('precies één melding voor de tweede', 1, count(array_filter(SSC_Unpaid::todo(), fn($t) => str_contains($t[1], 'Eén over'))));

// De kassa rekent hem af terwijl de winkel hem op betaald zet
$three = T::product('10', ['name' => 'Drie over', 'manage_stock' => true, 'stock_quantity' => 3]); $id = $make('site', 1, $three);
$o = wc_get_order($id); $o->set_status('pending'); $o->update_meta_data('_sspos_transaction_id', 'bon-3'); $o->save();
T::same('op de bon: voorraad blijft', 3, $n($three));
T::parallel(6, '$o = wc_get_order(' . $id . '); $o->get_items(); $o->set_payment_method("pos"); $o->set_status(getmypid() % 2 ? "processing" : "completed"); $o->save();');
wp_cache_flush(); T::same('kassa en winkel tegelijk: één keer eraf', 2, $n($three));

// Zoals de site het doet: eerst pending, en na controle van het totaal on-hold
$site = T::product('10', ['name' => 'Via de site', 'manage_stock' => true, 'stock_quantity' => 3]);
wp_set_current_user(get_users(['role' => 'administrator', 'number' => 1])[0]->ID);
WC()->mailer();
$mails = []; $to_who = function () use (&$mails) { $x = array_map(fn($m) => (is_array($m['to']) ? implode(',', $m['to']) : $m['to']) === 'klant@example.test' ? 'klant' : 'winkel', $mails); sort($x); return $x; };
$r = new WP_REST_Request('POST', '/wc/v3/orders'); $r->set_body_params(['status' => 'pending', 'payment_method' => 'bacs', 'billing' => ['email' => 'klant@example.test'], 'line_items' => [['product_id' => $site->get_id(), 'quantity' => 1]], 'meta_data' => [['key' => '_ssh_source', 'value' => 'sleepstore_next']]]);
$id = rest_do_request($r)->get_data()['id'];
T::same('pending: geen voorraad en geen mail', [3, []], [$n($site), $to_who()]);
$r = new WP_REST_Request('PUT', "/wc/v3/orders/$id"); $r->set_body_params(['status' => 'on-hold']); rest_do_request($r); rest_do_request($r);
T::same('on-hold: geen voorraad, één mail aan klant en winkel', [3, ['klant', 'winkel']], [$n($site), $to_who()]);
// Halverwege blijven steken: na een uur geannuleerd, zonder bericht, en alleen wat nooit is geplaatst
$stuck = function (array $more = []) use ($site) {
    $r = new WP_REST_Request('POST', '/wc/v3/orders'); $r->set_body_params($more + ['status' => 'pending', 'payment_method' => 'bacs', 'billing' => ['email' => 'klant@example.test'], 'line_items' => [['product_id' => $site->get_id(), 'quantity' => 1]], 'meta_data' => [['key' => '_ssh_source', 'value' => 'sleepstore_next']]]);
    return rest_do_request($r)->get_data()['id'];
};
$age = fn(int ...$ids) => $wpdb->query('UPDATE ' . $wpdb->prefix . "wc_orders SET date_updated_gmt='" . gmdate('Y-m-d H:i:s', time() - 3700) . "' WHERE id IN (" . implode(',', $ids) . ')');
$st = fn(int $id) => SSC_Store::fresh_order($id)->get_status();
$set = function (int $id, string $s, array $meta = []) { $o = SSC_Store::fresh_order($id); foreach ($meta as $k => $v) $o->update_meta_data($k, $v); $o->set_status($s); $o->save(); };
SSC_Unpaid::sweep();
$half = $stuck(); $young = $stuck(); $shop = $stuck(['meta_data' => []]); $till = $stuck(); $back = $stuck();
$set($till, 'pending', ['_ssc_till_at' => (string) time()]);
$set($back, 'on-hold'); $set($back, 'pending'); // de kassa zet een geplaatste bestelling even terug
$age($half, $shop, $till, $back); wp_cache_flush(); $mails = [];
T::same('alleen de halve is opgeruimd', [1, 'cancelled', 'pending', 'pending', 'pending', 'pending'], [SSC_Unpaid::sweep(), $st($half), $st($young), $st($shop), $st($till), $st($back)]);
T::same('reden, geen mail, niet terug te halen', ['unfinished', [], false], [SSC_Store::fresh_order($half)->get_meta('_ssh_cancel_reason'), $to_who(), SSC_Expire::expired(SSC_Store::fresh_order($half))]);
T::same('tweede ronde doet niets', 0, SSC_Unpaid::sweep());
$set($half, 'on-hold'); $age($half); wp_cache_flush();
T::same('toch nog geplaatst: telt weer gewoon mee', [0, 'on-hold', ''], [SSC_Unpaid::sweep(), $st($half), SSC_Store::fresh_order($half)->get_meta('_ssh_cancel_reason')]);
wp_set_current_user(0);
remove_filter('pre_wp_mail', $grab, 20);
