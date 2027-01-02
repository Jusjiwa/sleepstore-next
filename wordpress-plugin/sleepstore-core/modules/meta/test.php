<?php
T::same('zonder sleutels uit', 'off', SSC_Meta::mode());
define('SLEEPSTORE_META_DATASET_ID', '123456'); define('SLEEPSTORE_META_TOKEN', 'geheim-proef-token');
T::same('testkopie zonder testcode blijft uit', 'off', SSC_Meta::mode());
add_filter('ssc_is_live', '__return_true'); T::same('echte winkel met sleutels', 'live', SSC_Meta::mode()); remove_filter('ssc_is_live', '__return_true');
define('SLEEPSTORE_META_TEST_CODE', 'TEST1');
T::same('met testcode', 'test', SSC_Meta::mode());

$posts = []; $answer = ['code' => 200, 'body' => ['events_received' => 1]];
$http = function ($pre, $args, $url) use (&$posts, &$answer) {
    if (!str_contains($url, 'graph.facebook.com')) return $pre;
    $posts[] = [$url, $args];
    if ($answer === null) return new WP_Error('http_request_failed', 'cURL error 28');
    return ['headers' => [], 'body' => wp_json_encode($answer['body']), 'response' => ['code' => $answer['code'], 'message' => ''], 'cookies' => [], 'filename' => null];
};
add_filter('pre_http_request', $http, 10, 3);
$last = function () use (&$posts) { return json_decode(end($posts)[1]['body'], true)['data'][0] ?? null; };
$sent = function () use (&$posts) { return count($posts); };
$p = T::product('48');
$make = function (array $meta = [], string $status = 'processing') use ($p) {
    $o = new WC_Order(); $o->add_product($p, 2);
    $s = new WC_Order_Item_Shipping(); $s->set_total(10); $o->add_item($s);
    $o->set_address(['first_name' => 'Anita', 'last_name' => 'Proef', 'address_1' => 'Geheimstraat 1', 'email' => 'Anita@Example.test', 'phone' => '868 0101'], 'billing');
    foreach ($meta + ['_ssh_source' => 'sleepstore_next', '_ssh_consent' => 'granted', '_ssh_fbp' => 'fb.1.1.2', '_ssh_client_ip' => '203.0.113.5', '_ssh_user_agent' => 'Proef/1.0', '_wc_order_attribution_session_entry' => 'https://www.sleepstore.sr/kussens?naam=anita'] as $k => $v) $o->update_meta_data($k, $v);
    $o->calculate_totals(); $o->save(); $o->set_status('on-hold'); $o->save();
    if ($status !== 'on-hold') { $o->set_status($status); $o->save(); }
    return $o->get_id();
};
$planned = fn(int $id, int $try = 1) => (bool) as_has_scheduled_action('ssc_meta_purchase', [$id, $try], 'sleepstore-core');
$meta = fn(int $id) => (string) wc_get_order($id)->get_meta('_ssc_meta_purchase');

// Besteld op de site, betaald aan de kassa: telt als verkoop van de site. Een bon van de kassa zelf niet.
$id = $make([], 'on-hold'); $o = wc_get_order($id); $o->update_meta_data('_sspos_transaction_id', 'bon-1'); $o->set_payment_method('pos'); $o->set_status('completed'); $o->save();
$till = $make(['_ssh_source' => '', '_sspos_transaction_id' => 'bon-2'], 'completed');
T::same('aan de kassa betaald', [true, false], [$planned($id), $planned($till)]);

$id = $make([], 'on-hold');
T::same('bestellen is geen Purchase', [false, 'unpaid', 0], [$planned($id), SSC_Meta::send($id), $sent()]);
$o = wc_get_order($id); $o->set_status('processing'); $o->save(); $o->set_date_paid(time() - DAY_IN_SECONDS); $o->save();
T::same('betaald: staat klaar', true, $planned($id));
T::same('testcode: niet als gemeld vastleggen', ['test', ''], [SSC_Meta::send($id), $meta($id)]);
$e = $last();
T::same('event', ['Purchase', "purchase-$id", 'website', 'https://www.sleepstore.sr/kussens'], [$e['event_name'], $e['event_id'], $e['action_source'], $e['event_source_url']]);
T::ok('tijd van de betaling, niet van nu', abs($e['event_time'] - (time() - DAY_IN_SECONDS)) < 60);
T::same('waarde in dollars', ['USD', 106, [(string) $p->get_id()], 2], [$e['custom_data']['currency'], $e['custom_data']['value'], $e['custom_data']['content_ids'], $e['custom_data']['num_items']]);
T::same('mail en nummer gehasht', [[hash('sha256', 'anita@example.test')], [hash('sha256', '5978680101')]], [$e['user_data']['em'], $e['user_data']['ph']]);
$raw = end($posts)[1]['body'];
T::ok('geen naam, adres, mail of nummer', !preg_match('/anita|proef"|geheimstraat|868 ?0101/i', $raw));
T::ok('sleutel niet in adres of inhoud', !str_contains(end($posts)[0] . $raw, 'geheim-proef-token'));

// Hierna zoals in de echte winkel
add_filter('ssc_meta_mode', fn() => 'live');
T::ok('echt gemeld', str_starts_with(SSC_Meta::send($id), 'sent:') && str_starts_with($meta($id), 'sent:'));
$n = $sent(); SSC_Meta::send($id); $o = wc_get_order($id); $o->set_status('completed'); $o->save(); SSC_Meta::send($id, 2);
T::same('nooit twee keer', $n, $sent());

// Een ander proces meldde hem net, dit verzoek heeft nog de oude kopie
$x = $make(); wc_get_order($x); T::parallel(1, "\$o = wc_get_order($x); \$o->update_meta_data('_ssc_meta_purchase', 'sent:1'); \$o->save();");
$n = $sent(); T::same('ook dan niet twee keer', ['done', $n], [SSC_Meta::send($x), $sent()]);

foreach (['denied', 'unset', ''] as $c) { $x = $make(['_ssh_consent' => $c]); $n = $sent(); SSC_Meta::send($x); T::same("toestemming '$c'", [$n, 'skipped:consent'], [$sent(), $meta($x)]); }
$n = $sent();
$k = $make(['_ssh_source' => '']); T::same('andere winkel', ['skip', false], [SSC_Meta::send($k), $planned($k)]);
$x = $make(); $o = wc_get_order($x); $o->set_date_paid(time() - 8 * DAY_IN_SECONDS); $o->save(); SSC_Meta::send($x); T::same('te oud voor Meta', 'skipped:old', $meta($x));
$x = $make(); $o = wc_get_order($x); $o->set_status('cancelled'); $o->save(); T::same('geannuleerd voor het melden', ['unpaid', ''], [SSC_Meta::send($x), $meta($x)]);
T::same('niets verstuurd', $n, $sent());
$x = $make(); wc_create_refund(['order_id' => $x, 'amount' => 48]); SSC_Meta::send($x); T::same('na een deel terug', 58, $last()['custom_data']['value']);

// Meta doet het niet
$answer = null; $x = $make(); SSC_Meta::send($x); T::same('geen antwoord: later opnieuw', [true, ''], [$planned($x, 2), $meta($x)]);
SSC_Meta::send($x, SSC_Meta::TRIES); T::same('opgeven na zes keer', 'failed:network', $meta($x));
$answer = ['code' => 400, 'body' => ['error' => ['code' => 190]]]; $y = $make(); SSC_Meta::send($y); T::same('sleutel verlopen: niet blijven proberen', [false, 'failed:http_400_190'], [$planned($y, 2), $meta($y)]);
$answer = ['code' => 200, 'body' => ['events_received' => 1]];
as_unschedule_all_actions('ssc_meta_purchase'); SSC_Meta::daily();
T::same('dagelijks opnieuw, alleen wat mislukte', [true, true, false], [$planned($x), $planned($y), $planned($id)]);
T::ok('en dan goed', str_starts_with(SSC_Meta::send($y), 'sent:'));
ob_start(); SSC_Meta::admin(); T::ok('scherm zonder sleutel', !str_contains(ob_get_clean(), 'geheim'));
as_unschedule_all_actions('ssc_meta_purchase');
remove_filter('pre_http_request', $http, 10); remove_all_filters('ssc_meta_mode');
