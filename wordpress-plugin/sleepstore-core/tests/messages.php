<?php
// Draait mee met modules/test.php (naam: berichten).
$staff = T::customer('shop_manager');
wp_set_current_user($staff);
SSC_Store::save(['send' => [], 'template_names' => [], 'stock_send' => true, 'review_ask' => false, 'review_url' => '', 'month_usd' => 100.0]);
if (!function_exists('wcpdf_get_document')) {
    // Stand in voor de factuurplugin.
    function wcpdf_get_document($type, $order, $init = false) { return new class($order) { public function __construct(private $o) {} public function get_filename() { return 'factuur ' . $this->o->get_order_number() . '.pdf'; } public function get_pdf() { return $GLOBALS['ssc_pdf'] ?? '%PDF-1.4 proef'; } }; }
}
$u = T::customer();
SSC_Store::set_customer($u, ['phone' => '5978680101', 'phone_at' => time()]);
$make = function (string $phone, int $user, string $status, bool $site = true) { $o = new WC_Order(); $o->set_customer_id($user); $o->add_product(T::product('48'), 1); $o->set_billing_phone($phone); if ($site) { $o->update_meta_data('_ssh_source', 'proef'); $o->update_meta_data('_ssh_fulfilment', 'pickup'); } $o->calculate_totals(); $o->save(); $o->set_status($status); if (in_array($status, ['processing', 'completed'], true)) $o->set_date_paid(time()); $o->save(); return $o; };
$send = fn(WC_Order $o, string $kind, array $more = []) => SSC_Messages::send($more + ['order' => (string) $o->get_id(), 'kind' => $kind, 'key' => wp_generate_uuid4()]);

// Wat er te kiezen is
$new = $make('8680101', $u, 'on-hold'); $done = $make('8680101', $u, 'completed'); $shop = $make('8680101', $u, 'completed', false); $off = $make('8680101', $u, 'cancelled');
T::same('onbetaald', ['order_received', 'order_ready'], array_keys(SSC_Messages::choices($new)));
T::same('afgerond', ['order_paid', 'order_ready', 'invoice', 'review_ask'], array_keys(SSC_Messages::choices($done)));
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
T::throws('dubbel klikken geeft één bericht', 'ssc_send', fn() => $send($new, 'order_received', ['key' => $key]));
$send($new, 'order_received');
T::same('opnieuw sturen kan', 2, count(T::$sent));
T::throws('past niet bij de bestelling', 'ssc_kind', fn() => $send($new, 'order_paid'));
T::throws('onbekend soort', 'ssc_kind', fn() => $send($new, 'code'));
T::throws('sleutel ontbreekt', 'ssc_kind', fn() => $send($new, 'order_received', ['key' => 'x']));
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
T::ok('geen formulier in het formulier van WooCommerce', !str_contains($a, '<form') && substr_count($b, 'value="ssc_message_send"') === 4);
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
wp_set_current_user(0);
