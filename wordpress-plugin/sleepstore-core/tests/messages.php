<?php
// Draait mee met modules/test.php (naam: berichten).
$staff = T::customer('shop_manager');
wp_set_current_user($staff);
SSC_Store::save(['send' => [], 'template_names' => [], 'stock_send' => true, 'review_ask' => false, 'review_url' => '', 'month_usd' => 100.0]);
if (!function_exists('wcpdf_get_document')) {
    // Stand in voor de factuurplugin: het nummer komt op de bestelling te staan zodra hij echt wordt gemaakt.
    function wcpdf_get_document($type, $order, $init = false) { if (!empty($GLOBALS['ssc_pdf_stuk'])) throw new Error('stuk'); if ($init && $order->get_meta('_wcpdf_invoice_number') === '') { $order->update_meta_data('_wcpdf_invoice_number', (string) ($GLOBALS['ssc_pdf_nr'] = ($GLOBALS['ssc_pdf_nr'] ?? 0) + 1)); $order->save_meta_data(); } return new class($order) { public function __construct(private $o) {} public function exists() { return $this->o->get_meta('_wcpdf_invoice_number') !== ''; } public function get_filename() { return 'factuur ' . $this->o->get_order_number() . '.pdf'; } public function get_pdf() { return $GLOBALS['ssc_pdf'] ?? '%PDF-1.4 proef'; } }; }
}
$u = T::customer();
SSC_Store::set_customer($u, ['phone' => '5978680101', 'phone_at' => time()]);
$make = function (string $phone, int $user, string $status, bool $site = true) { $o = new WC_Order(); $o->set_customer_id($user); $o->add_product(T::product('48'), 1); $o->set_billing_phone($phone); if ($site) { $o->update_meta_data('_ssh_source', 'proef'); $o->update_meta_data('_ssh_fulfilment', 'pickup'); } $o->calculate_totals(); $o->save(); $o->set_status($status); if (in_array($status, ['processing', 'completed'], true)) $o->set_date_paid(time()); $o->save(); return $o; };
$send = fn(WC_Order $o, string $kind, array $more = []) => SSC_Messages::send($more + ['order' => (string) $o->get_id(), 'kind' => $kind, 'key' => wp_generate_uuid4()]);

// Wat er te kiezen is
$new = $make('8680101', $u, 'on-hold'); $done = $make('8680101', $u, 'completed'); $shop = $make('8680101', $u, 'completed', false); $off = $make('8680101', $u, 'cancelled');
T::same('onbetaald', ['order_received'], array_keys(SSC_Messages::choices($new)));
T::same('in behandeling', ['order_paid', 'order_ready', 'invoice'], array_keys(SSC_Messages::choices($make('8680101', $u, 'processing'))));
T::same('afgerond', ['order_ready', 'invoice', 'review_ask'], array_keys(SSC_Messages::choices($done)));
T::same('uit de winkel: geen link naar de nieuwe site, ophalen of bezorgen onbekend', ['invoice', 'review_ask'], array_keys(SSC_Messages::choices($shop)));
T::same('geannuleerd', [], SSC_Messages::choices($off));

// Bezorgen of ophalen: ook bij de december site en de gewone winkel
$ship = function (string $method, string $meta = '') use ($make, $u) { $o = $make('8680101', $u, 'processing', false); if ($method) { $i = new WC_Order_Item_Shipping(); $i->set_method_id($method); $o->add_item($i); } if ($meta) $o->update_meta_data('_ssd_fulfilment', $meta); $o->save(); return wc_get_order($o->get_id()); };
T::same('bezorgen of ophalen', ['delivery', 'pickup', 'delivery', ''], array_map(['SSC_WhatsApp', 'fulfilment'], [$ship('flat_rate'), $ship('local_pickup'), $ship('', 'delivery'), $ship('')]));
T::ok('bezorgen in de tekst', str_contains(SSC_WhatsApp::order_params($ship('flat_rate'), 'order_ready')[0][1], 'bezorgen'));

// Sturen en opnieuw sturen
T::$sent = [];
$key = wp_generate_uuid4();
$send($new, 'order_received', ['key' => $key]);
T::same('verstuurd, ook als vanzelf uit staat', ['5978680101', 'order_received'], array_slice(T::$sent[0], 0, 2));
$send($new, 'order_received', ['key' => $key]);
T::same('dubbel klikken geeft één bericht', 1, count(T::$sent));
T::throws('nog een keer, maar niet bewust', 'ssc_again', fn() => $send($new, 'order_received', ['again' => '0']));
$send($new, 'order_received');
T::same('opnieuw sturen kan', 2, count(T::$sent));
T::throws('past niet bij de bestelling', 'ssc_kind', fn() => $send($new, 'order_paid'));
T::throws('onbekend soort', 'ssc_kind', fn() => $send($new, 'code'));
T::throws('sleutel ontbreekt', 'ssc_fields', fn() => $send($new, 'order_received', ['key' => 'x']));
T::throws('vast nummer', 'ssc_phone', fn() => $send($make('410101', 0, 'on-hold'), 'order_received'));
T::same('in het logboek', 2, (int) $wpdb->get_var('SELECT COUNT(*) FROM ' . SSC_Store::t('log') . " WHERE type='staff_message' AND staff_id=$staff"));

// Factuur
$doc = null;
add_action('ssc_fake_message', function ($to, $kind, $params, $button, $d) use (&$doc) { $doc = $d; }, 10, 5);
$send($done, 'invoice');
T::ok('PDF gaat mee', str_starts_with($doc['data'] ?? '', '%PDF') && str_ends_with($doc['name'], '.pdf'));
$guest = $make('8680102', 0, 'processing');
T::throws('nummer niet bevestigd: eerst nakijken', 'ssc_sure', fn() => $send($guest, 'invoice'));
T::throws('nummer wijzigde na het nakijken', 'ssc_sure', fn() => $send($guest, 'invoice', ['sure' => '5978680199']));
$send($guest, 'invoice', ['sure' => '5978680102']);
$other = $make('8680101', T::customer(), 'processing');
T::throws('nummer bevestigd door een ander telt niet', 'ssc_sure', fn() => $send($other, 'invoice'));
$GLOBALS['ssc_pdf'] = '<html>fout'; $before = count(T::$sent);
T::throws('kapotte PDF gaat niet weg', 'ssc_no_pdf', fn() => $send($done, 'invoice'));
T::same('en er ging niets weg', $before, count(T::$sent));
unset($GLOBALS['ssc_pdf']);

// Recensie met de hand: alleen met toestemming
T::throws('zonder toestemming niet', 'ssc_consent', fn() => $send($done, 'review_ask'));
SSC_Store::set_customer($u, ['wa_ok' => time()]);
$send($done, 'review_ask');
T::ok('telt als gevraagd', (int) get_user_meta($u, '_ssc_review_asked', true) > time() - 10);

// Zo gaat de factuur echt naar Meta: eerst de PDF klaarzetten, dan het bericht met het id
$up = new ReflectionMethod('SSC_WhatsApp', 'upload'); $up->setAccessible(true);
$call = null; $answer = ['response' => ['code' => 200], 'body' => '{"id":"123456"}', 'headers' => [], 'cookies' => []];
$catch = function ($p, $a, $url) use (&$call, &$answer) { $call = [$url, $a]; return $answer; };
add_filter('pre_http_request', $catch, 10, 3);
T::same('id van Meta', '123456', $up->invoke(null, ['name' => "fac\"tuur\r\n1.pdf", 'data' => '%PDF-1']));
T::ok('PDF in het verzoek, naam zonder rare tekens', str_ends_with($call[0], '/media') && str_contains($call[1]['body'], "\r\n\r\n%PDF-1\r\n--") && str_contains($call[1]['body'], 'filename="fac_tuur__1.pdf"'));
$answer['response']['code'] = 400;
$answer['body'] = '{"error":{"code":190}}';
T::same('Meta weigert de PDF', ['ok' => false, 'code' => 'http_4xx', 'meta' => 190], $up->invoke(null, ['name' => 'a.pdf', 'data' => '%PDF-1']));
$answer['response']['code'] = 503;
T::same('Meta even weg', 'network', $up->invoke(null, ['name' => 'a.pdf', 'data' => '%PDF-1'])['code']);
remove_filter('pre_http_request', $catch, 10);

// Blok bij de bestelling
$box = function (WC_Order $o) { remove_all_actions('admin_footer'); ob_start(); SSC_Messages::box($o); $a = ob_get_clean(); ob_start(); do_action('admin_footer'); return [$a, ob_get_clean()]; };
[$a, $b] = $box($done);
T::ok('geen formulier in het formulier van WooCommerce', !str_contains($a, '<form') && substr_count($b, 'value="ssc_message_send"') === 3);
T::ok('geschiedenis van deze bestelling', substr_count($a, '<li>') === 2 && !str_contains($a, 'Bestelling ontvangen'));
[, $b] = $box($guest);
T::ok('vinkje bij onbevestigd nummer', str_contains($b, 'name="sure"') && str_contains($b, '+5978680102 nagekeken') && str_contains($b, 'https://wa.me/5978680102?text='));
[, $b] = $box($new);
T::ok('regeleinden blijven in de link', str_contains($b, '%0A%0ATe%20betalen') && str_contains($b, '%0A%0Ahttps%3A%2F%2F'));

// Schakelaars, namen en limieten
SSC_Messages::save_switch(['send' => ['order_paid', 'review_ask', 'code', 'verzonnen']]);
T::same('schakelaars', [['order_paid'], false, true], [SSC_Store::setting('send'), SSC_Store::setting('stock_send'), SSC_Store::setting('review_ask')]);
foreach (['Met Hoofdletters', 'a b', '../x', 'naam"'] as $bad) T::throws("naam $bad", 'ssc_name', fn() => SSC_Messages::save_name(['kind' => 'invoice', 'name' => $bad]));
SSC_Messages::save_name(['kind' => 'invoice', 'name' => 'sleepstore_factuur_2']);
T::same('eigen naam', ['sleepstore_factuur_2', 'sleepstore_factuur'], [SSC_WhatsApp::template_name('invoice'), SSC_WhatsApp::template_name('invoice', false)]);
SSC_Messages::save_name(['kind' => 'invoice', 'name' => '']);
T::same('leeg is weer standaard', 'sleepstore_factuur', SSC_WhatsApp::template_name('invoice'));
T::throws('limiet zonder getal', 'ssc_field', fn() => SSC_Messages::save_limits(['month_usd' => 'veel']));
$lim = array_fill_keys(array_keys(SSC_Messages::LIMITS), '5');
T::throws('nul codes per uur', 'ssc_field', fn() => SSC_Messages::save_limits(['code_hour' => '0'] + $lim));
$was = get_option('ssc_settings'); SSC_Messages::save_limits(['month_usd' => '0'] + $lim);
T::same('maandlimiet mag nul zijn', 0.0, (float) SSC_Store::setting('month_usd')); update_option('ssc_settings', $was);
foreach (array_keys(SSC_Messages::KINDS) as $k) T::ok("sjabloon bestaat: $k", SSC_WhatsApp::template_name($k) !== '');

// Aantallen
SSC_Store::run('DELETE FROM ' . SSC_Store::t('message'));
foreach (['sent', 'delivered', 'read', 'failed', 'error', 'reserved'] as $s) $wpdb->insert(SSC_Store::t('message'), ['channel' => 'wa', 'kind' => 'code', 'status' => $s, 'cost' => 1000000, 'created' => time()]);
$wpdb->insert(SSC_Store::t('message'), ['channel' => 'mail', 'kind' => 'code', 'status' => 'sent', 'created' => time()]);
$r = SSC_Messages::stats('kind', time() - 60)['code'];
T::same('verstuurd, aangekomen, gelezen, mislukt', [4, 2, 1, 2], array_map('intval', [$r->n, $r->aan, $r->gelezen, $r->mis]));
T::same('per maand', [gmdate('Y-m', time() - 3 * HOUR_IN_SECONDS)], array_keys(SSC_Messages::stats('month', time() - 60)));

// STOP haalt ook aanmeldingen zonder account weg; een ander nummer blijft staan
foreach (['5978680110', '5978680111'] as $p) $wpdb->insert(SSC_Store::t('alert'), ['product_id' => 1, 'phone' => $p, 'consent' => 'ja', 'created' => time()]);
do_action('ssc_stop', '5978680110');
T::same('stop en aanmeldingen', ['5978680111'], $wpdb->get_col('SELECT phone FROM ' . SSC_Store::t('alert')));
SSC_Store::save(['send' => [], 'stock_send' => true, 'review_ask' => false]);
SSC_Store::run('DELETE FROM ' . SSC_Store::t('message'));

// In behandeling is betaald: dan gaat het bericht. Afgerond is al meegenomen of bezorgd: dan niet (meer)
SSC_Store::save(['send' => ['order_paid']]);
$auto = function (string $status, array $meta) use ($make, $u) {
    as_unschedule_all_actions('ssc_order_message');
    $o = $make('8680101', $u, 'on-hold'); foreach ($meta as $k => $v) $o->update_meta_data($k, $v);
    $o->set_date_paid(time()); $o->set_status($status); $o->save();
    return count(as_get_scheduled_actions(['hook' => 'ssc_order_message', 'status' => 'pending']));
};
$pos = ['_sspos_transaction_id' => wp_generate_uuid4()];
T::same('bericht na betalen: kassa en mee, kassa en bezorgen, bank meteen afgerond, bank', [0, 1, 0, 1], [$auto('completed', $pos), $auto('processing', $pos), $auto('completed', []), $auto('processing', [])]);
as_unschedule_all_actions('ssc_order_message');
$hand = $make('8680101', $u, 'on-hold'); $hand = wc_get_order($hand->get_id()); $hand->update_status('processing'); // zoals in het scherm, zonder zelf een betaaldatum te zetten
T::same('met de hand op In behandeling', 1, count(as_get_scheduled_actions(['hook' => 'ssc_order_message', 'args' => [$hand->get_id(), 'order_paid', 1], 'status' => 'pending'])));
T::$sent = []; SSC_WhatsApp::send_order($hand->get_id(), 'order_paid'); SSC_WhatsApp::send_order($hand->get_id(), 'order_paid');
T::same('één keer', 1, count(T::$sent));
wc_get_order($hand->get_id())->update_status('completed'); SSC_WhatsApp::send_order($hand->get_id(), 'order_paid');
T::same('niet nog eens bij Afgerond', [1, 1], [count(T::$sent), count(as_get_scheduled_actions(['hook' => 'ssc_order_message', 'args' => [$hand->get_id(), 'order_paid', 1], 'status' => 'pending']))]);
as_unschedule_all_actions('ssc_order_message');

// Hoe de klant hem krijgt
$sr = fn(string $t) => strtotime("$t -03:00");
$y = (int) gmdate('Y') + 1; while (gmdate('w', strtotime("$y-01-09 UTC")) !== '6') $y++; // een jaar met zaterdag 9 januari
T::same('zaterdag in Suriname', ['zaterdag 9 januari', 'zaterdag 9 januari', 'zaterdag 16 januari', 'zaterdag 16 januari', ''], array_map(['SSC_WhatsApp', 'saturday'], [$sr("$y-01-03 09:00"), $sr("$y-01-08 23:30"), $sr("$y-01-09 00:10"), $sr("$y-01-09 23:30"), time() - 30 * DAY_IN_SECONDS]));
$stocked = T::product('48', ['manage_stock' => true, 'stock_quantity' => 1, 'backorders' => 'notify']); $coming = T::product('48', ['manage_stock' => true, 'stock_quantity' => 0, 'backorders' => 'notify']);
$flag = T::product('48'); $flag->set_stock_status('onbackorder'); $flag->save();
$order = function (array $products, string $how) use ($u) { $o = new WC_Order(); $o->set_customer_id($u); $o->set_billing_phone('8680101'); $o->set_payment_method('bacs'); foreach ($products as $p) $o->add_product(wc_get_product($p->get_id()), 1); $o->update_meta_data('_ssh_source', 'sleepstore_next'); $o->update_meta_data('_ssh_fulfilment', $how); $o->calculate_totals(); $o->save(); $o->update_status('on-hold'); return $o->get_id(); };
$next = function (int $id) { $o = wc_get_order($id); if (!$o->is_paid()) $o->update_status('processing'); return SSC_WhatsApp::order_params(wc_get_order($id), 'order_paid')[0][1]; };
$sat = SSC_WhatsApp::saturday(time());
[$one, $two] = [$order([$stocked], 'pickup'), $order([$stocked], 'pickup')];
T::same('laatste stuk, ophalen', 'Je kunt hem ophalen in Hermitage Mall, Unit 54.', $next($one));
T::same('iemand was eerder: alsnog pre order', 'Hij is nog niet op voorraad. We sturen je een bericht zodra hij binnen is.', $next($two));
T::same('bezorgen', "We bezorgen hem $sat.", $next($order([T::product('48')], 'delivery')));
T::same('alles pre order', array_fill(0, 2, 'Hij is nog niet op voorraad. We sturen je een bericht zodra hij binnen is.'), [$next($order([$coming], 'pickup')), $next($order([$flag, $coming], 'delivery'))]);
T::same('deels pre order', ['Een deel kun je ophalen in Hermitage Mall, Unit 54. De rest is nog niet op voorraad. We sturen je een bericht zodra die binnen is.', "Een deel bezorgen we $sat. De rest is nog niet op voorraad. We sturen je een bericht zodra die binnen is."], [$next($order([T::product('48'), $coming], 'pickup')), $next($order([T::product('48'), $flag], 'delivery'))]);
$wait = $order([$flag], 'pickup'); $flag->set_stock_status('instock'); $flag->save();
T::same('binnengekomen voor de betaling', 'Je kunt hem ophalen in Hermitage Mall, Unit 54.', $next($wait));
$last = T::product('48', ['manage_stock' => true, 'stock_quantity' => 1]); [$one, $two] = [$order([$last], 'pickup'), $order([$last], 'pickup')]; $next($one);
T::same('betaald maar op: niets beloven', 'Op je bestelpagina zie je hoe je hem ontvangt.', $next($two));
$late = wc_get_order($order([T::product('48')], 'delivery')); $late->update_status('processing'); $late->set_date_paid(time() - 30 * DAY_IN_SECONDS); $late->save();
T::same('zaterdag al voorbij', 'Op je bestelpagina zie je hoe je hem ontvangt.', $next($late->get_id()));

// Factuur: er zodra er betaald is, één nummer
$nr = fn(int $id) => SSC_Store::fresh_order($id)->get_meta('_wcpdf_invoice_number');
$view = new ReflectionMethod('SleepStore_Core', 'order_view');
$id = $order([T::product('48')], 'pickup');
T::same('nog niet betaald: geen factuur', ['', false], [$nr($id), $view->invoke(null, wc_get_order($id))['hasInvoice']]);
$stale = wc_get_order($id); wc_get_order($id)->update_status('processing'); $first = $nr($id);
T::ok('in behandeling: factuur', $first !== '' && $view->invoke(null, wc_get_order($id))['hasInvoice']);
$stale->get_meta_data(); $stale->set_status('processing'); SleepStore_Core::make_invoice($id, $stale); // een oude kopie: eerst was er nog geen nummer
T::same('tweede verzoek geen nieuw nummer, en het object kent hem', [$first, $first], [$nr($id), $stale->get_meta('_wcpdf_invoice_number')]);
wc_get_order($id)->update_status('completed'); T::same('afgerond: hetzelfde nummer', $first, $nr($id));
$till = new WC_Order(); $till->add_product(T::product('48'), 1); $till->set_created_via('sleepstore-pos'); $till->calculate_totals(); $till->set_status('completed'); $till->save();
T::ok('kassa meteen afgerond: factuur', $nr($till->get_id()) !== '');
$GLOBALS['ssc_pdf_stuk'] = true; $id = $order([T::product('48')], 'pickup'); wc_get_order($id)->update_status('processing'); unset($GLOBALS['ssc_pdf_stuk']);
T::same('factuurplugin stuk: betaling gaat door', ['processing', ''], [wc_get_order($id)->get_status(), $nr($id)]);
SSC_Store::save(['send' => []]);

// Vanuit de kassa
$api = function (string $m, $id, ?array $body = null) { $q = new WP_REST_Request($m, "/wc-sleepstore/v1/orders/$id/messages"); if ($body !== null) { $q->set_body(wp_json_encode($body)); $q->set_header('Content-Type', 'application/json'); } return rest_do_request($q); };
$tap = fn(WC_Order $o, string $kind, array $more = []) => $api('POST', $o->get_id(), $more + ['kind' => $kind, 'key' => wp_generate_uuid4(), 'employee' => 'Naomi']);
$code = fn(WP_REST_Response $r) => $r->get_status() . ' ' . ($r->get_data()['code'] ?? 'goed');
foreach ([[0, 401], [$u, 403]] as [$who, $want]) { wp_set_current_user($who); T::same("rechten $want", [$want, $want], [$api('GET', $new->get_id())->get_status(), $tap($new, 'order_received')->get_status()]); }
wp_set_current_user($staff);
T::same('bestaat niet', '404 ssc_not_found', $code($api('GET', 999999)));
T::$sent = [];
$v = $api('GET', $new->get_id())->get_data();
T::same('scherm', [true, ['display' => SSC_Phone::display('5978680101'), 'digits' => '5978680101', 'confirmed' => true, 'ok' => true], ['order_received'], []], [$v['on'], $v['phone'], array_column($v['choices'], 'kind'), $v['history']]);
$c = $v['choices'][0];
T::ok('tekst en link, nog nooit gestuurd', str_contains($c['text'], $new->get_order_number()) && str_contains($c['link'], 'wa.me/5978680101') && $c['last'] === null && !$c['file'] && !$c['check']);
T::ok('geen rekeningnummer of ordersleutel in de tekst', !preg_match('/11709898|11709928|11709936|wc_order/', $c['text']));
$key = wp_generate_uuid4();
$r = $tap($new, 'order_received', ['key' => $key]);
T::same('verstuurd met naam', [200, true, 'Hoe je betaalt', 'Naomi', 'wa', 'sent'], [$r->get_status(), $r->get_data()['sent'], $r->get_data()['label'], $r->get_data()['history'][0]['by'], $r->get_data()['history'][0]['channel'], $r->get_data()['history'][0]['status']]);
T::same('zelfde venster nog eens: gewoon goed, één bericht', ['200 goed', 1], [$code($tap($new, 'order_received', ['key' => $key])), count(T::$sent)]);
$r = $tap($new, 'order_received');
T::ok('tweede keer vraagt eerst', $code($r) === '409 ssc_again' && strtotime($r->get_data()['data']['last'] ?? '') > time() - 60);
T::same('"false" als tekst is geen ja', '409 ssc_again', $code($tap($new, 'order_received', ['again' => 'false'])));
T::same('bewust nog een keer', ['200 goed', 2], [$code($tap($new, 'order_received', ['again' => true])), count(T::$sent)]);
foreach (['zonder naam' => ['employee' => ' '], 'zonder sleutel' => ['key' => '']] as $what => $with) T::same($what, '400 ssc_fields', $code($tap($new, 'order_received', $with)));
T::same('past niet', '409 ssc_kind', $code($tap($new, 'order_paid')));
T::same('vast nummer', ['422 ssc_phone', null, false], [$code($tap($land = $make('410101', 0, 'on-hold'), 'order_received')), ($p = $api('GET', $land->get_id())->get_data()['phone'])['digits'], $p['ok']]);
T::same('factuur aan onbevestigd nummer', ['409 ssc_sure', '200 goed'], [$code($tap($guest, 'invoice')), $code($tap($guest, 'invoice', ['sure' => '5978680102']))]);
for ($i = 0; $i < SSC_Messages::PER_DAY - 2; $i++) $tap($new, 'order_received', ['again' => true]);
T::same('hooguit 10 per dag per bestelling', ['429 ssc_limit', 10], [$code($tap($new, 'order_received', ['again' => true])), count(array_filter(T::$sent, fn($m) => $m[1] === 'order_received'))]);
T::same('een andere bestelling kan nog', '200 goed', $code($tap($make('8680101', $u, 'on-hold'), 'order_received')));
T::same('recensie zonder toestemming: alleen zelf sturen', [false, true], (function () use ($api, $make) { $c = array_column($api("GET", $make('8680103', 0, 'completed')->get_id())->get_data()["choices"], null, 'kind')['review_ask']; return [$c['canSend'], str_starts_with((string) $c['link'], 'https://wa.me/')]; })());
$GLOBALS['ssc_pdf'] = 'kapot'; T::same('kapotte factuur', '422 ssc_no_pdf', $code($tap($done, 'invoice'))); unset($GLOBALS['ssc_pdf']);
$two = $make('8680101', $u, 'on-hold');
$out = T::parallel(4, "try { SSC_Messages::by_staff(wc_get_order({$two->get_id()}), 'order_received', wp_generate_uuid4(), 'Naomi', false); echo 'weg'; } catch (SSC_Error \$e) { echo \$e->slug; }"); sort($out);
T::same('vier medewerkers tegelijk: één bericht', ['ssc_again', 'ssc_again', 'ssc_again', 'weg'], $out);
T::same('onbekend soort recensie zonder account', '403 ssc_consent', $code($tap($make('8680103', 0, 'completed'), 'review_ask')));

// Kassabon bij een aankoop in de winkel, factuur bij de rest
$till = $make('8680101', $u, 'completed', false); $till->update_meta_data('_sspos_transaction_id', wp_generate_uuid4()); $till->save();
T::same('kassabon', ['receipt', 'review_ask'], array_keys(SSC_Messages::choices($till)));
T::same('kassabon gaat weg als PDF', ['200 goed', true], [$code($tap($till, 'receipt')), str_starts_with($doc['data'] ?? '', '%PDF')]);

// Sturen en opnieuw sturen raakt betaling, voorraad en status nooit
$stock = T::product('48', ['manage_stock' => true, 'stock_quantity' => 7]);
$snap = function (WC_Order $o) use ($stock) { $o = wc_get_order($o->get_id()); return [$o->get_status(), (string) $o->get_date_paid(), $o->get_transaction_id(), $o->get_payment_method(), $o->get_total(), (string) $o->get_date_modified(), $o->get_data_store()->get_stock_reduced($o->get_id()), wc_get_product($stock->get_id())->get_stock_quantity(), count(wc_get_order_notes(['order_id' => $o->get_id()])), array_map(fn($m) => [$m->key, $m->value], $o->get_meta_data()), SSC_Points::sums((int) $o->get_customer_id())['total'] ?? 0]; };
foreach ([['on-hold', false], ['processing', false], ['completed', false], ['completed', true]] as [$status, $kassa]) {
    $o = new WC_Order(); $o->set_customer_id($u); $o->set_billing_phone('8680101'); $o->add_product($stock, 1);
    if ($kassa) $o->update_meta_data('_sspos_transaction_id', wp_generate_uuid4()); else { $o->update_meta_data('_ssh_source', 'sleepstore_next'); $o->update_meta_data('_ssh_fulfilment', 'delivery'); $o->set_payment_method('bacs'); }
    $o->calculate_totals(); $o->save(); $o->update_status('on-hold');
    if ($status !== 'on-hold') { $o->payment_complete(); $o->update_status($status); }
    SSC_Points::flush();
    foreach (array_keys(SSC_Messages::choices($o)) as $kind) {
        $was = $snap($o);
        T::same("sturen en opnieuw sturen $kind bij $status", ['200 goed', '200 goed'], [$code($tap($o, $kind)), $code($tap($o, $kind, ['again' => true]))]);
        SSC_Points::flush();
        T::same("$kind bij $status verandert niets aan de bestelling", $was, $snap($o));
    }
}

// Iets is op: nooit meer vragen om te betalen
$gone = $make('8680101', $u, 'on-hold'); $gone->add_product(T::product('48', ['manage_stock' => true, 'stock_quantity' => 0]), 1); $gone->save(); $gone->get_data_store()->set_stock_reduced($gone->get_id(), false);
T::same('uitverkocht', [['order_soldout'], '200 goed'], [array_keys(SSC_Messages::choices($gone)), $code($tap($gone, 'order_soldout'))]);

// WhatsApp weigert of geeft geen antwoord
$answer = ['ok' => false, 'code' => 'network'];
$fake = function () use (&$answer) { return $answer; };
add_filter('ssc_fake_result', $fake);
$o = $make('8680101', $u, 'on-hold');
$key = wp_generate_uuid4();
T::same('geen antwoord', ['502 ssc_send', true], [$code($r = $tap($o, 'order_received', ['key' => $key])), $r->get_data()['data']['retry']]);
T::same('mislukt telt niet als gestuurd', null, $api('GET', $o->get_id())->get_data()['choices'][0]['last']);
$answer = ['ok' => false, 'code' => 'http_400'];
T::same('geweigerd: nog eens heeft geen zin', false, $tap($o, 'order_received', ['key' => $key])->get_data()['data']['retry']);
$answer = ['ok' => true, 'id' => 'fake.goed'];
T::same('zelfde venster lukt daarna', '200 goed', $code($tap($o, 'order_received', ['key' => $key])));

// Over een openstaande betaling: WhatsApp, en anders mail. Nooit twee keer hetzelfde
$mails = [];
$spy = function ($p, $a) use (&$mails) { if (str_starts_with($a['message'], '<div style="font-family:Arial')) $mails[] = [is_array($a['to']) ? $a['to'][0] : $a['to'], $a['subject'], $a['message']]; return true; };
add_filter('pre_wp_mail', $spy, 20, 2);
as_unschedule_all_actions('ssc_notify');
$open = function (string $phone, string $mail = 'klant@example.test') use ($make) { $o = $make($phone, 0, 'on-hold'); $o->update_meta_data('_ssh_source', 'sleepstore_next'); $o->set_payment_method('bacs'); $o->set_billing_email($mail); $o->save(); return $o; };
$o = $open('8680120'); T::$sent = [];
T::same('via WhatsApp, een keer', [true, true, 1, 0], [SSC_Messages::notify($o, 'payment_reminder', '1'), SSC_Messages::notify($o, 'payment_reminder', '1'), count(T::$sent), count($mails)]);
$o = $open('410101');
T::same('vast nummer: per mail, een keer', [true, true, 1], [SSC_Messages::notify($o, 'payment_reminder', '1'), SSC_Messages::notify($o, 'payment_reminder', '1'), count($mails)]);
T::ok('mail met bestelnummer en link, zonder rekeningnummer', $mails[0][0] === 'klant@example.test' && str_contains($mails[0][1], $o->get_order_number()) && str_contains($mails[0][2], '/bestelling/' . $o->get_id()) && !str_contains($mails[0][2], '117099'));
T::same('geen nummer en geen mail', false, SSC_Messages::notify($open('410101', ''), 'payment_reminder', '1'));
$answer = ['ok' => false, 'code' => 'network']; $o = $open('8680121');
T::same('geen antwoord: straks nog eens', [null, 1], [SSC_Messages::notify($o, 'payment_reminder', '1'), count($mails)]);
T::same('duurt het te lang, dan per mail', [true, 2], [SSC_Messages::notify($o, 'payment_reminder', '1', true), count($mails)]);
$answer = ['ok' => false, 'code' => 'http_4xx', 'meta' => 131026];
T::same('geweigerd: meteen per mail', [true, 3], [SSC_Messages::notify($open('8680122'), 'payment_reminder', '1'), count($mails)]);
$answer = ['ok' => true, 'id' => 'fake.laat']; $o = $open('8680123');
SSC_Messages::notify($o, 'order_soldout', '5');
SSC_Store::run('UPDATE ' . SSC_Store::t('message') . " SET status='failed' WHERE wamid='fake.laat'");
do_action('ssc_message_failed', 'fake.laat');
$jobs = as_get_scheduled_actions(['hook' => 'ssc_notify', 'status' => 'pending', 'per_page' => 50]);
T::same('later toch niet aangekomen: mail staat klaar', [[$o->get_id(), 'order_soldout', '5', 1, true]], array_values(array_map(fn($j) => $j->get_args(), $jobs)));
SSC_Messages::run_queue($o->get_id(), 'order_soldout', '5', 1, true);
T::same('en gaat weg', 4, count($mails));
$o->update_status('processing'); SSC_Messages::run_queue($o->get_id(), 'payment_reminder', '6');
T::same('intussen betaald: geen herinnering meer', 4, count($mails));
$o = $open('410101', ''); SSC_Messages::run_queue($o->get_id(), 'payment_reminder', '1');
T::ok('niet te bereiken: notitie om te bellen', wc_get_order($o->get_id())->get_meta('_ssc_unreachable') === '1' && str_contains(wc_get_order_notes(['order_id' => $o->get_id()])[0]->content, 'Bel de klant'));
as_unschedule_all_actions('ssc_notify');
remove_filter('ssc_fake_result', $fake);

// Bijna op: één mail per maand, niet bij elk bericht
delete_option('ssc_budget_mail'); $mails = [];
SSC_Store::save(['month_usd' => 0.01]);
$wpdb->insert(SSC_Store::t('message'), ['channel' => 'wa', 'kind' => 'invoice', 'status' => 'sent', 'cost' => 8000, 'created' => time()]);
$warn = new ReflectionMethod('SSC_WhatsApp', 'warn_budget'); $warn->setAccessible(true); $warn->invoke(null); $warn->invoke(null);
T::ok('80 procent: één mail', count($mails) === 1 && str_contains($mails[0][1], '80 procent'));
delete_option('ssc_budget_mail');
remove_filter('pre_wp_mail', $spy, 20);
SSC_Store::save(['month_usd' => 100.0]);
SSC_Store::run('DELETE FROM ' . SSC_Store::t('message'));
wp_set_current_user(0);
