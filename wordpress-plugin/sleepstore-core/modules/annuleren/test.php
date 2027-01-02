<?php
// Alle tijden zijn nagebootst: run() krijgt het moment mee, en de besteldatum wordt teruggezet.
$staff = T::customer('shop_manager');
$D = DAY_IN_SECONDS;
$noon = intdiv(time() - 3 * HOUR_IN_SECONDS, $D) * $D + 15 * HOUR_IN_SECONDS; // vandaag 12 uur in Suriname
update_option('ssc_expire_from', $noon - 60 * $D);
SSC_Store::save(['send' => [], 'month_usd' => 100.0, 'expire_live' => true]);
$make = function (int $days, array $meta = [], string $status = 'on-hold', ?WC_Product $p = null, string $phone = '8123456', string $mail = 'anita@example.test') use ($noon, $D) {
    $o = new WC_Order();
    $o->set_billing_first_name('Anita'); $o->set_billing_phone($phone); $o->set_billing_email($mail);
    $o->add_product($p ?? T::product('48'), 1);
    $o->set_payment_method('bacs');
    foreach ($meta + ['_ssh_source' => 'sleepstore_next', '_ssh_fulfilment' => 'pickup'] as $k => $v) $o->update_meta_data($k, $v);
    $o->calculate_totals(); $o->save(); $o->update_status($status);
    $o->set_date_created($noon - $days * $D); $o->save();
    return $o->get_id();
};
$get = fn(int $id) => wc_get_order($id);
$st = fn(int $id) => wc_get_order($id)->get_status();
$drop = function (int ...$ids) { foreach ($ids as $id) wc_get_order($id)->delete(true); };
$pdf = fn(string $n) => base64_encode("%PDF-1.4\n1 0 obj\n<< /Type /Catalog /N ($n) >>\nendobj\ntrailer << /Root 1 0 R >>\n%%EOF\n");
$post = fn(string $path, int $id, array $more = []) => T::site('POST', $path, [], $more + ['order' => $id, 'key' => wc_get_order($id)->get_order_key()]);
$up = fn(int $id, string $n = 'a') => $post('/payment/proof', $id, ['file' => $pdf($n)]);
$code = fn(WP_REST_Response $r) => $r->get_status() . ' ' . ($r->get_data()['code'] ?? 'goed');
$kinds = fn() => array_column(T::$sent, 1);
$mails = [];
$spy = function ($p, $a) use (&$mails) { $mails[] = $a['subject']; return true; };
add_filter('pre_wp_mail', $spy, 20, 2);
$jobs = function () { foreach (as_get_scheduled_actions(['hook' => 'ssc_notify', 'status' => 'pending', 'per_page' => 99]) as $j) SSC_Messages::run_queue(...$j->get_args()); as_unschedule_all_actions('ssc_notify'); };
as_unschedule_all_actions('ssc_notify');

// Het gewone verloop
T::$sent = [];
$a = $make(5);
T::same('dag 5: niets', [[], [], 'on-hold'], [($r = SSC_Expire::run($noon))['reminded'], $r['cancelled'], $st($a)]);
T::same('dag 6, 4 uur in de nacht: nog niet', ['reminded' => [], 'cancelled' => [], 'would' => []], SSC_Expire::run($noon + $D - 8 * HOUR_IN_SECONDS));
$mails = [];
T::same('dag 6: herinnering', [$a], SSC_Expire::run($noon + $D)['reminded']);
T::same('met de dag waarop hij vervalt', [['payment_reminder', SSC_Module::day($noon + 2 * $D)]], array_map(fn($m) => [$m[1], $m[2][1]], T::$sent));
T::same('de winkel hoort het in één mail', ['1 onbetaalde bestelling vervalt binnenkort'], $mails);
T::same('een uur later niet nog eens', [[], 1], [SSC_Expire::run($noon + $D + 3600)['reminded'], count(T::$sent)]);
T::same('dag 7 telt helemaal mee', ['on-hold', 'on-hold'], [[SSC_Expire::run($noon + 2 * $D), $st($a)][1], [SSC_Expire::run($noon + 2 * $D + 7 * 3600), $st($a)][1]]);
$mails = []; $before = wc_get_product(array_values($get($a)->get_items())[0]->get_product_id())->get_stock_quantity();
T::same('de ochtend erna: vervallen', [[$a], 'cancelled', 'expired'], [SSC_Expire::run($noon + 3 * $D - 2 * 3600)['cancelled'], $st($a), $get($a)->get_meta('_ssh_cancel_reason')]);
T::ok('geen mail van WooCommerce aan de klant', !preg_grep('/annul|cancel/i', array_filter($mails, fn($m) => !str_contains($m, '[')))); // de winkel krijgt hem wel
$jobs();
T::same('bericht aan de klant, één keer', ['payment_reminder', 'order_cancelled'], $kinds());
T::same('daarna gebeurt er niets meer', [[], 2], [SSC_Expire::run($noon + 4 * $D)['cancelled'], count(T::$sent)]);

// Wie nooit mag vervallen
$pre = T::product('48', ['manage_stock' => true, 'stock_quantity' => 0, 'backorders' => 'notify']);
$safe = [
    'december site' => $make(9, ['_ssh_source' => 'sleepstore_december_v1']), 'oude webwinkel' => $make(9, ['_ssh_source' => '']),
    'kassa' => $make(9, ['_sspos_transaction_id' => wp_generate_uuid4()]), 'betaald' => $make(9, [], 'processing'), 'afgerond' => $make(9, [], 'completed'),
    'van voor de start' => $make(61), 'laten staan' => $make(9, ['_ssc_keep' => '1']), 'niet te bereiken' => $make(9, ['_ssc_unreachable' => '1']), 'pre order' => $make(9, [], 'on-hold', $pre),
];
$proof = $make(9); $up($proof); $safe['met betaalbewijs'] = $proof;
$card = $make(9); $o = $get($card); $o->set_payment_method('cod'); $o->save(); $safe['andere betaalwijze'] = $card;
$was = array_map($st, $safe); T::$sent = [];
$r = [SSC_Expire::run($noon), SSC_Expire::run($noon + 2 * $D), SSC_Expire::run($noon + 9 * $D)];
foreach ($safe as $what => $id) T::same("$what blijft", [$was[$what], false], [$st($id), in_array($id, array_merge(...array_map(fn($x) => array_merge(...array_values($x)), $r)), true)]);
T::same('en krijgt geen bericht', [], T::$sent);
$drop(...array_values($safe));

// Kopie van de winkel: alleen bestellingen van proefnummers, en in de echte winkel iedereen
$c1 = $make(6); $c2 = $make(6, [], 'on-hold', null, '8777002');
$copy = fn(string $live) => json_decode(T::parallel(1, "define('SLEEPSTORE_WA_ONLY', '8777002'); add_filter('ssc_is_live', '$live'); add_filter('ssc_order_held', '__return_true'); echo wp_json_encode(array_map(function (\$id) { \$m = new ReflectionMethod('SSC_Expire', 'counts'); \$m->setAccessible(true); return \$m->invoke(null, wc_get_order(\$id)); }, [$c1, $c2]));")[0]);
T::same('kopie: alleen het proefnummer', [false, true], $copy('__return_false'));
T::same('echte winkel: allebei', [true, true], $copy('__return_true'));
$drop($c1, $c2);

// Alleen meekijken
SSC_Store::save(['expire_live' => false]);
$b = $make(9); T::$sent = [];
T::same('meekijken: zegt wat er zou gebeuren en doet niets', [[$b], [], 'on-hold', [], '', false], [($r = SSC_Expire::run($noon))['would'], $r['reminded'], $st($b), T::$sent, $get($b)->get_meta('_ssc_reminded_at'), SSC_Expire::will_expire($get($b))]);
SSC_Store::save(['expire_live' => true]);
T::same('aangezet op dag 9: eerst herinneren', [[$b], []], [($r = SSC_Expire::run($noon))['reminded'], $r['cancelled']]);
T::same('de dag erna nog niet, daarna wel', [[], [$b]], [SSC_Expire::run($noon + $D)['cancelled'], SSC_Expire::run($noon + 2 * $D)['cancelled']]);

// Bewijs, afkeuren en weghalen
$jobs(); $c = $make(6); SSC_Expire::run($noon); T::$sent = [];
$p = $up($c)->get_data();
T::same('bewijs na de herinnering houdt hem vast', 'on-hold', [SSC_Expire::run($noon + 2 * $D), $st($c)][1]);
SSC_Proof::reject($p['proof']['id'], 'amount', $staff);
$jobs();
T::same('afgekeurd: bericht met de reden', [['proof_rejected', 'het bedrag klopt niet']], array_map(fn($m) => [$m[1], $m[2][1]], T::$sent));
T::same('en minstens 3 dagen de tijd, met een nieuwe herinnering', [[], [$c], [], [$c]], [SSC_Expire::run($noon + $D)['reminded'], SSC_Expire::run($noon + 2 * $D)['reminded'], SSC_Expire::run($noon + 3 * $D)['cancelled'], SSC_Expire::run($noon + 4 * $D)['cancelled']]);
$d = $make(6); SSC_Expire::run($noon);
$p = $up($d)->get_data(); $post('/payment/proof/remove', $d, ['proof' => $p['proof']['id'], 'token' => $p['token']]);
T::same('zelf weggehaald: eerst weer een herinnering', [[$d], []], [($r = SSC_Expire::run($noon + 3 * $D))['reminded'], $r['cancelled']]);
$drop($d);

// Uitverkocht, en niet te bereiken
T::$sent = [];
$e = $make(6, [], 'on-hold', T::product('48', ['manage_stock' => true, 'stock_quantity' => 0]));
$f = $make(6, [], 'on-hold', null, '410101', '');
SSC_Expire::run($noon);
T::same('uitverkocht: niet meer vragen om te betalen', ['order_soldout'], $kinds());
T::ok('niet te bereiken: bellen', $get($f)->get_meta('_ssc_unreachable') === '1');
SSC_Expire::run($noon + 2 * $D);
T::same('alleen wie bericht kreeg vervalt', ['cancelled', 'on-hold'], [$st($e), $st($f)]);
$drop($e, $f);

// WhatsApp geeft geen antwoord: nooit annuleren zonder bericht, na 3 uur per mail
$no = fn() => ['ok' => false, 'code' => 'network'];
add_filter('ssc_fake_result', $no);
$g = $make(6); $mails = [];
T::same('geen antwoord', [[], ''], [SSC_Expire::run($noon)['reminded'], $get($g)->get_meta('_ssc_reminded_at')]);
T::same('na 4 uur per mail', [[$g], true], [SSC_Expire::run($noon + 4 * 3600)['reminded'], (bool) preg_grep('/betaalbewijs/', $mails)]);
remove_filter('ssc_fake_result', $no); $drop($g);

// Eén kapotte bestelling houdt de rest niet tegen
$h = $make(6); $i = $make(6);
$boom = function ($v, $o) use ($h) { if ($o->get_id() === $h) throw new RuntimeException('kapot'); return $v; };
add_filter('woocommerce_order_get_billing_phone', $boom, 10, 2);
T::same('kapotte bestelling', [$i], SSC_Expire::run($noon)['reminded']);
remove_filter('woocommerce_order_get_billing_phone', $boom); $drop($h, $i);

// Terughalen. Hier tellen de echte dagen, dus vervalt hij vandaag
$expire = function (int $id) use ($noon, $D) { $o = wc_get_order($id); $o->update_meta_data('_ssc_reminded_at', (string) ($noon - 2 * $D)); $o->save(); SSC_Expire::run($noon); as_unschedule_all_actions('ssc_notify'); return wc_get_order($id)->get_meta('_ssh_cancel_reason') === 'expired'; };
$k = $make(8); T::ok('vervallen', $expire($k));
$v = $post('/payment/view', $k)->get_data();
T::same('terughalen kan tot en met 7 dagen', ['cancelled', ['can' => true, 'until' => gmdate('Y-m-d', time() - 3 * HOUR_IN_SECONDS + 7 * $D)], false], [$v['state'], $v['restore'], $v['restoring']]);
T::same('niet met de link van de betaler', '404 ssc_not_found', $code(T::site('POST', '/payment/restore', [], ['order' => $k, 'code' => SSC_Proof::payer_code($get($k))])));
$v = $post('/payment/restore', $k)->get_data();
T::same('teruggehaald: nog geannuleerd, wacht op bewijs', [true, 'cancelled', true], [$v['restoring'], $st($k), $v['canUpload']]);
T::same('nog eens tikken mag', '200 goed', $code($post('/payment/restore', $k)));
$mails = [];
T::same('bewijs maakt hem weer actief', [true, 'on-hold', ''], [$up($k)->get_data()['restored'], $st($k), $get($k)->get_meta('_ssh_cancel_reason')]);
T::same('zonder mail aan de klant', [], preg_grep('/ontvangen|received/i', $mails));
$row = SSC_Proof::of($k); SSC_Proof::reject((int) end($row)->id, 'missing', $staff); as_unschedule_all_actions('ssc_notify');
SSC_Store::run('UPDATE ' . SSC_Store::t('proof') . ' SET checked=%d WHERE order_id=%d', $noon - 9 * $D, $k);
T::ok('bewijs afgekeurd: vervalt weer', $expire($k));
T::same('een tweede keer terughalen kan niet', [null, '409 ssc_restore_late'], [$post('/payment/view', $k)->get_data()['restore'], $code($post('/payment/restore', $k))]);

// Na het terughalen 3 dagen om een bewijs te sturen
$late = $make(8); $expire($late); $post('/payment/restore', $late);
$o = $get($late); $o->update_meta_data('_ssh_restored', (string) (time() - 3 * $D - 60)); $o->save();
T::same('na 3 dagen zonder bewijs is terughalen voorbij', [false, null, false, 'cancelled'], [($v = $post('/payment/view', $late)->get_data())['restoring'], $v['restore'], $up($late, 'na 3 dagen')->get_data()['restored'], $st($late)]);
$drop($late);

// Een medewerker zet hem op betaald terwijl de uurtaak hem al bekeek
$pay = $make(8, ['_ssc_reminded_at' => (string) ($noon - 2 * $D)]); $seen = 0;
$paid = function ($held, $o) use ($pay, &$seen) { if ($o->get_id() === $pay && ++$seen === 2) SSC_Store::fresh_order($pay)->update_status('processing'); return $held; };
add_filter('ssc_order_held', $paid, 10, 2);
T::same('net betaald: blijft betaald, geen bericht', [[], 'processing', []], [SSC_Expire::run($noon)['cancelled'], $st($pay), as_get_scheduled_actions(['hook' => 'ssc_notify', 'status' => 'pending'])]);
remove_filter('ssc_order_held', $paid); $drop($pay);

$close = function (int $id, int $ago) use ($D) { $o = wc_get_order($id); $o->update_meta_data('_ssc_closed_at', (string) (time() - $ago * $D)); $o->save(); };
$l = $make(8); $expire($l); $close($l, 7);
T::same('dag 7 na vervallen: kan nog', true, $post('/payment/view', $l)->get_data()['restore']['can']);
$close($l, 8);
T::same('dag 8: te laat', [null, '409 ssc_restore_late'], [$post('/payment/view', $l)->get_data()['restore'], $code($post('/payment/restore', $l))]);
$mails = []; $r = $up($l, 'laat');
T::same('bewijs kan nog wel: blijft geannuleerd, de winkel krijgt mail', [201, false, 'cancelled', 1], [$r->get_status(), $r->get_data()['restored'], $st($l), count(preg_grep('/geannuleerde bestelling/', $mails))]);

$hand = $make(8, [], 'cancelled');
T::same('door een medewerker geannuleerd: niet terug te halen', [null, '409 ssc_restore_late'], [$post('/payment/view', $hand)->get_data()['restore'], $code($post('/payment/restore', $hand))]);
$one = T::product('48', ['name' => 'Laatste kussen', 'manage_stock' => true, 'stock_quantity' => 1]);
$m = $make(8, [], 'on-hold', $one); $expire($m); wc_update_product_stock($one, 0);
$r = $post('/payment/restore', $m);
T::same('intussen uitverkocht', ['409 ssc_restore_soldout', ['Laatste kussen'], false], [$code($r), $r->get_data()['data']['soldOut'] ?? null, $post('/payment/view', $m)->get_data()['restore']['can']]);

// Met spaarpunten: terug bij vervallen, er weer af bij terughalen. Zijn ze intussen uitgegeven, dan kan terughalen niet
$u = T::customer(); SSC_Points::manual((string) $u, 300, 'proef', 0);
$buy = function () use ($u, $noon, $D) {
    wp_set_current_user(T::customer('administrator'));
    $q = new WP_REST_Request('POST', '/wc/v3/orders');
    $q->set_body_params(['customer_id' => $u, 'status' => 'on-hold', 'payment_method' => 'bacs', 'billing' => ['phone' => '8123456', 'email' => 'p@example.test'], 'line_items' => [['product_id' => T::product('48')->get_id(), 'quantity' => 1]],
        'meta_data' => [['key' => '_ssh_source', 'value' => 'sleepstore_next'], ['key' => '_ssh_fulfilment', 'value' => 'pickup'], ['key' => '_ssc_points_use', 'value' => '200']]]);
    $d = rest_do_request($q)->get_data(); wp_set_current_user(0);
    $o = wc_get_order($d['id'] ?? 0); $o->set_date_created($noon - 8 * $D); $o->save(); SSC_Points::flush();
    return $o->get_id();
};
$left = function () use ($u) { SSC_Points::flush(); return SSC_Points::usable($u); };
$w = $buy(); $steps = [$left()];
$o = $get($w); $o->update_meta_data('_ssh_currency', 'SRD'); $o->save();
T::same('betaalscherm: punten, account en munt', [['used' => 200, 'discount' => '10.00'], true, 'SRD'], [($v = $post('/payment/view', $w)->get_data())['points'], $v['account'], $v['currency']]);
$expire($w); $steps[] = $left();
$post('/payment/restore', $w); $steps[] = $left();
$up($w, 'punten'); $steps[] = $left();
T::same('punten: gebruikt, terug bij vervallen, pas weer eraf als hij actief is', [100, 300, 300, 100, 'on-hold'], [...$steps, $st($w)]);
SSC_Points::manual((string) $u, 100, 'proef', 0); // 200 over
$w = $buy(); $expire($w); $left(); $w2 = $buy();
T::same('punten intussen elders gebruikt', [0, '409 ssc_restore_points', false], [$left(), $code($post('/payment/restore', $w)), $post('/payment/view', $w)->get_data()['restore']['can']]);
$drop($w, $w2);

// Een bewijs via WhatsApp dat nog nergens bij hangt, houdt de bestelling van die afzender vast
$z = $make(8, ['_ssc_reminded_at' => (string) ($noon - 2 * $D)], 'on-hold', null, '8777001');
$wpdb->insert(SSC_Store::t('inbox'), ['wamid' => 'w1', 'sender' => '5978777001', 'status' => 'new', 'media' => '1', 'created' => time()]);
T::same('bewijs onderweg: niet vervallen', 'on-hold', [SSC_Expire::run($noon), $st($z)][1]);
SSC_Store::run('DELETE FROM ' . SSC_Store::t('inbox'));
T::same('weggegooid: wel', [$z], SSC_Expire::run($noon)['cancelled']);

// Laten staan, door een medewerker
$n = $make(6); SSC_Expire::run($noon);
SSC_Expire::keep($n, true, $staff);
T::same('laten staan', 'on-hold', [SSC_Expire::run($noon + 5 * $D), $st($n)][1]);
SSC_Expire::keep($n, false, $staff);
T::same('weer meelopen begint met een herinnering', [[$n], []], [($r = SSC_Expire::run($noon + 5 * $D))['reminded'], $r['cancelled']]);
T::throws('alleen bestellingen van de nieuwe site', 'ssc_order', fn() => SSC_Expire::keep(999999, true, $staff));

// De klant staat aan de kassa
$api = function (string $m, string $path, array $body = [], array $q = []) use ($staff) {
    wp_set_current_user($staff);
    $r = new WP_REST_Request($m, $path); $r->set_query_params($q);
    if ($m !== 'GET') { $r->set_body(wp_json_encode($body)); $r->set_header('Content-Type', 'application/json'); }
    $res = rest_do_request($r); wp_set_current_user(0);
    return $res;
};
$hold = fn(int $id, array $more = []) => $api('POST', "/wc-sleepstore/v1/orders/$id/hold", $more + ['employee' => 'Naomi']);
$meta = fn(int $id) => array_map(fn($m) => [$m->key, $m->value], $get($id)->get_meta_data());
$old = function (int $id) use ($D) { $o = wc_get_order($id); $o->update_meta_data('_ssc_till_at', (string) (time() - $D - 1)); $o->save(); };
$q = new WP_REST_Request('POST', "/wc-sleepstore/v1/orders/$n/hold");
T::same('hold zonder sleutel', 401, rest_do_request($q)->get_status());
$drop($n); T::$sent = [];
$s1 = $make(8);
T::same('hold op een gewone bestelling van de site', ['site' => true, 'reopened' => false, 'soldOut' => [], 'proof' => null, 'expired' => false, 'points' => null], $hold($s1)->get_data());
T::same('aan de kassa: geen herinnering', [[], []], [SSC_Expire::run($noon)['reminded'], T::$sent]);
$old($s1);
T::same('een dag later loopt de klok weer, met eerst een herinnering', [$s1], SSC_Expire::run($noon)['reminded']);
$hold($s1);
T::same('herinnerd en dan aan de kassa: vervalt niet', 'on-hold', [SSC_Expire::run($noon + 2 * $D), $st($s1)][1]);
$old($s1); $r = SSC_Expire::run($noon + 3 * $D);
T::same('daarna niet meteen weg: eerst een nieuwe herinnering', [[$s1], [], 'on-hold'], [$r['reminded'], $r['cancelled'], $st($s1)]);
$hold($s1);
T::same('naam van de medewerker: alleen wat in een naam past', ["Zoë O'Neil (2)", 'Naomi httpsx.example', 40, ''], [SSC_Module::staff_name(" Zoë O'Neil (2) "), SSC_Module::staff_name("<b>Naomi</b> https://x.example\u{202E}"), mb_strlen(SSC_Module::staff_name(str_repeat('é', 90))), SSC_Module::staff_name(['a'])]);
T::same('geld op de bank gezien terwijl de klant aan de kassa staat: eerst vragen', ['ssc_till', 'on-hold'], [(function () use ($s1, $staff) { try { SSC_Proof::paid($s1, $staff); return ''; } catch (SSC_Error $e) { return $e->slug; } })(), $st($s1)]);
$up($s1, 'kassa');
T::same('kassa ziet het bewijs', 'new', $hold($s1)->get_data()['proof']['status']);
T::same('en in de gewone bestelling van WooCommerce', ['new', false], [($v = $api('GET', "/wc/v3/orders/$s1")->get_data()['sleepstore'])['proof']['status'], $v['expired']]);
T::ok('niet in een lijst', !array_key_exists('sleepstore', $api('GET', '/wc/v3/orders', [], ['per_page' => 1])->get_data()[0]));
$row = SSC_Proof::of($s1); SSC_Proof::reject((int) end($row)->id, 'amount', $staff); as_unschedule_all_actions('ssc_notify');
T::same('afgekeurd bewijs', 'rejected', $hold($s1)->get_data()['proof']['status']);
$wpdb->insert(SSC_Store::t('inbox'), ['wamid' => 'w2', 'sender' => '5978123456', 'status' => 'new', 'media' => '1', 'created' => time()]);
T::same('misschien een bewijs via WhatsApp', ['status' => 'maybe', 'at' => null], $hold($s1)->get_data()['proof']);
SSC_Store::run('DELETE FROM ' . SSC_Store::t('inbox'));
$o = $get($s1); $o->payment_complete();
T::same('intussen betaald: niet nog een keer', ['409 ssc_paid', null], [$code($hold($s1)), $api('GET', "/wc/v3/orders/$s1")->get_data()['sleepstore']['proof']]);
T::same('zonder medewerker', '400 ssc_fields', $code($hold($s1, ['employee' => ' '])));
T::same('onbekend', '404 ssc_not_found', $code($hold(999999)));
$dec = $make(8, ['_ssh_source' => '', '_ssd_source' => 'sleepstore_december_v1']); $was = $meta($dec);
T::same('andere bestelling: niets mee te doen', [['site' => false], $was, null], [$hold($dec)->get_data(), $meta($dec), $api('GET', "/wc/v3/orders/$dec")->get_data()['sleepstore']]);

$s2 = $make(8); $expire($s2); $r = $hold($s2); $was = $meta($s2);
T::same('vervallen: eerst vragen, er verandert niets', ['409 ssc_expired', null, [], 'cancelled', false], [$code($r), $r->get_data()['data']['proof'], $r->get_data()['data']['soldOut'], $st($s2), in_array('_ssc_till_at', array_column($was, 0), true)]);
T::same('"true" als tekst is geen ja', '409 ssc_expired', $code($hold($s2, ['reopen' => 'true'])));
$post('/payment/restore', $s2); $mails = [];
T::same('weer open', [true, false, 'on-hold', ''], [($r = $hold($s2, ['reopen' => true])->get_data())['reopened'], $r['expired'], $st($s2), $get($s2)->get_meta('_ssh_cancel_reason')]);
T::same('zonder mail, ook niet aan de winkel', [], $mails);
T::same('nog eens: al open', ['200 goed', false], [$code($r = $hold($s2, ['reopen' => true])), $r->get_data()['reopened']]);
$old($s2);
T::same('niet betaald: eerst een herinnering, daarna vervallen', [[$s2], [$s2]], [SSC_Expire::run($noon)['reminded'], SSC_Expire::run($noon + 2 * $D)['cancelled']]);
T::same('de klant kan die niet nog eens terughalen', null, $post('/payment/view', $s2)->get_data()['restore']);
// Aan de kassa betaald: andere betaalwijze, en het betaalscherm blijft werken
$till = $make(8); $hold($till); $o = $get($till); $o->set_payment_method('pos'); $o->update_meta_data('_sspos_transaction_id', wp_generate_uuid4()); $o->save(); $o->update_status('completed');
T::same('aan de kassa betaald: betaling ontvangen', ['200 goed', 'paid', false, '409 ssc_paid', '409 ssc_proof_closed'], [$code($r = $post('/payment/view', $till)), $r->get_data()['state'], $r->get_data()['canUpload'], $code($hold($till)), $code($up($till, 'kassa betaald'))]);
$drop($till);
$s3 = $make(8, [], 'cancelled');
T::same('door een medewerker geannuleerd: blijft dicht', ['409 ssc_cancelled', 'cancelled'], [$code($hold($s3, ['reopen' => true])), $st($s3)]);

// Annuleren of betaalbewijs uit: vasthouden geeft geen fout, en er gaat niets open
$mods = (array) SSC_Store::setting('modules'); $s6 = $make(8); $s7 = $make(8); $expire($s7);
foreach (['annuleren', 'betaalbewijs'] as $m) {
    SSC_Store::save(['modules' => [$m => false] + $mods]);
    T::same("vasthouden met $m uit", ['200 goed', 'on-hold', '409 ssc_cancelled', 'cancelled'], [$code($hold($s6)), $st($s6), $code($hold($s7, ['reopen' => true])), $st($s7)]);
}
SSC_Store::save(['modules' => $mods, 'expire_live' => true]); update_option('ssc_expire_from', $noon - 60 * $D);
$drop($s6, $s7);

// Medewerker zet een vervallen bestelling met de hand terug, en annuleert hem later zelf
$s4 = $make(8); $expire($s4); $o = $get($s4); $o->update_status('on-hold');
T::same('met de hand terug: niet meer vervallen', '', $get($s4)->get_meta('_ssh_cancel_reason'));
$get($s4)->update_status('cancelled');
T::same('daarna zelf geannuleerd: de klant haalt hem niet terug', null, $post('/payment/view', $s4)->get_data()['restore']);

// Tegelijk annuleren en afrekenen: wie eerst is wint, nooit allebei
for ($i = 0; $i < 2; $i++) {
    $s5 = $make(8, ['_ssc_reminded_at' => (string) ($noon - 2 * $D)]);
    $out = T::parallel(6, "\$a = fn() => SSC_Expire::run($noon); if (mt_rand(0, 1)) \$a(); try { SSC_Expire::till($s5, 'Naomi', false); echo 'vast'; } catch (SSC_Error \$e) { echo \$e->slug; } \$a();");
    T::same('tegelijk: alle antwoorden kloppen met de bestelling', [$st($s5) === 'cancelled' ? 'ssc_expired' : 'vast'], array_values(array_unique($out)));
    $drop($s5);
}
$drop($s1, $s2, $s3, $s4, $dec);
$n = $make(6); SSC_Expire::run($noon + 5 * $D);

// Schermen
wp_set_current_user($staff);
ob_start(); SSC_Expire::page(); $html = ob_get_clean();
T::ok('lijst noemt de bestelling en wat er gebeurt', str_contains($html, '>' . $get($n)->get_order_number() . '<') && str_contains($html, 'Herinnerd, vervalt op') && str_contains($html, 'Staat aan.'));
T::ok('bovenaan te zien', (bool) preg_grep('/vervalt binnenkort/', array_column(apply_filters('ssc_todo', []), 0)));

// Tegelijk: annuleren en een bewijs insturen. Het bewijs wint altijd of de bestelling is dan al vervallen; nooit vervallen mét bewijs zonder mail
$q = $make(8); $o = $get($q); $o->update_meta_data('_ssc_reminded_at', (string) ($noon - 2 * $D)); $o->save();
$out = T::parallel(4, "if (getmypid() % 2) echo count(SSC_Expire::run($noon)['cancelled']); else SSC_Expire::run($noon);");
T::same('vier keer tegelijk: één annulering', ['cancelled', 1], [$st($q), count(array_filter(wc_get_order_notes(['order_id' => $q]), fn($x) => str_contains($x->content, 'Vanzelf vervallen')))]);

// De vorige ronde loopt nog: stil overslaan. En de module uit en aan: weer alleen meekijken, met een nieuwe startdatum
$busy = T::parallel(2, "if (getmypid() % 2 === 0) usleep(300000); try { do_action('ssc_expire'); echo 'goed'; } catch (Throwable \$e) { echo \$e->getMessage(); }");
T::same('twee rondes tegelijk', ['goed', 'goed'], $busy);
$slot = new wpdb(DB_USER, DB_PASSWORD, DB_NAME, DB_HOST);
$slot->get_var($slot->prepare('SELECT GET_LOCK(%s, 5)', 'ssc_' . md5(DB_NAME . $wpdb->prefix . 'expire')));
try { do_action('ssc_expire'); $r = 'stil'; } catch (Throwable $e) { $r = $e->getMessage(); }
T::same('slot bezet', 'stil', $r); $slot->close();
$mods = (array) SSC_Store::setting('modules');
SSC_Store::save(['modules' => ['punten' => false] + $mods]);
T::same('een andere module uit: blijft aan', [true, true], [SSC_Store::setting('expire_live'), (bool) get_option('ssc_expire_from')]);
foreach (['annuleren', 'betaalbewijs'] as $m) {
    SSC_Store::save(['modules' => $mods, 'expire_live' => true]); update_option('ssc_expire_from', 5);
    SSC_Store::save(['modules' => [$m => false] + $mods]);
    T::same("$m uit: terug naar meekijken", [false, false], [SSC_Store::setting('expire_live'), get_option('ssc_expire_from')]);
}
SSC_Store::save(['modules' => $mods]);

foreach ($wpdb->get_col('SELECT file FROM ' . SSC_Store::t('proof')) as $file) SSC_Proof_File::delete($file);
remove_filter('pre_wp_mail', $spy, 20);
as_unschedule_all_actions('ssc_notify');
SSC_Store::save(['expire_live' => false]);
update_option('ssc_expire_from', time());
wp_set_current_user(0);
