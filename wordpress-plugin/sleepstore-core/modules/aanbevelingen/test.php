<?php
$a = T::product('50', ['name' => 'Dekbed']); $b = T::product('48', ['name' => 'Kussen']);
$log = fn(array $e) => T::site('POST', '/reco-log', [], ['events' => $e]);
$ev = fn($type, $from = null, $to = null, $place = 'cart') => ['type' => $type, 'place' => $place, 'from' => $from ?? $a->get_id(), 'to' => $to ?? $b->get_id()];
$n = fn() => array_map('intval', (array) $wpdb->get_row('SELECT COUNT(*) r, COALESCE(SUM(shown),0) s, COALESCE(SUM(added),0) a FROM ' . SSC_Store::t('reco'), ARRAY_N));
T::same('getoond en toegevoegd', 200, $log([$ev('shown'), $ev('shown'), $ev('added')])->get_status());
T::same('opgeteld in één regel', [1, 2, 1], $n());
$log([$ev('bought'), $ev('shown', null, 99999999), $ev('shown', $a->get_id(), $a->get_id()), $ev('shown', null, null, 'elders'), $ev('shown', '1 OR 1=1'), 'x', $ev('shown', -1)]);
T::same('onzin telt niet', [1, 2, 1], $n());
T::same('lege vraag', 200, T::site('POST', '/reco-log', [], ['events' => 'x'])->get_status());
T::same('zonder handtekening', 401, T::site('POST', '/reco-log', [], ['events' => []], false)->get_status());
$log(array_fill(0, 50, $ev('shown'))); T::same('hooguit 20 per keer', [1, 22, 1], $n());
T::parallel(6, 'SSC_Reco::add(["events" => [["type" => "shown", "place" => "product", "from" => ' . $a->get_id() . ', "to" => ' . $b->get_id() . ']]]);');
T::same('tegelijk', [2, 28, 1], $n());

$make = function (string $status) use ($a, $b) { $o = new WC_Order(); $o->add_product($a, 1); $i = $o->get_item($o->add_product($b, 2)); $i->update_meta_data('_ssc_reco', 'cart:' . $a->get_id()); $i->save(); $o->calculate_totals(); $o->save(); $o->set_status($status); $o->save(); return wc_get_order($o->get_id()); };
$cart = function () { foreach (SSC_Reco::report() as $r) if ($r['place'] === 'Winkelmand') return [$r['from'], $r['to'], $r['shown'], $r['added'], $r['sold'], (float) $r['usd']]; };
$make('on-hold'); T::same('onbetaald telt niet als verkocht', ['Dekbed', 'Kussen', 22, 1, 0, 0.0], $cart());
$o = $make('processing'); T::same('betaald', ['Dekbed', 'Kussen', 22, 1, 2, 96.0], $cart());
$item = array_values($o->get_items())[1]->get_id();
wc_create_refund(['order_id' => $o->get_id(), 'amount' => 48, 'line_items' => [$item => ['qty' => 1, 'refund_total' => 48]]]);
T::same('deel terug', [1, 48.0], array_slice($cart(), 4));
ob_start(); SSC_Reco::admin(); T::ok('scherm', str_contains(ob_get_clean(), 'Dekbed'));
