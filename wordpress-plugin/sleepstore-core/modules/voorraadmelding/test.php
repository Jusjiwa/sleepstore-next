<?php
$sell = T::product('48', ['stock_status' => 'outofstock']);
$id = $sell->get_id();
$in = ['productId' => $id, 'phone' => '868 1234', 'consent' => true];
$post = fn(array $b) => T::site('POST', '/stock-alert', [], $b);
$count = fn(string $w = '1=1') => (int) $wpdb->get_var('SELECT COUNT(*) FROM ' . SSC_Store::t('alert') . " WHERE $w");
T::same('aanmelden', ['ok' => true], $post($in)->get_data());
T::same('nog eens aanmelden geeft hetzelfde antwoord', ['ok' => true], $post(['phone' => '+597 8681234'] + $in)->get_data());
T::same('en één rij', 1, $count());
T::same('zonder toestemming', 'ssc_consent', $post(['consent' => 'ja'] + $in)->get_data()['code']);
T::same('fout nummer', 'ssc_phone', $post(['phone' => '12'] + $in)->get_data()['code']);
T::same('vaste lijn', 'ssc_phone', $post(['phone' => '468000'] + $in)->get_data()['code']);
T::same('onbekend product', 'ssc_product', $post(['productId' => 999999] + $in)->get_data()['code']);
T::same('zonder handtekening', 401, T::site('POST', '/stock-alert', [], $in, false)->get_status());
$has = T::product('10');
T::same('op voorraad', 'ssc_in_stock', $post(['productId' => $has->get_id()] + $in)->get_data()['code']);

// Variaties
$var = new WC_Product_Variable(); $var->set_name('Hoeslaken'); $var->set_status('publish');
$a = new WC_Product_Attribute(); $a->set_name('maat'); $a->set_options(['160', '180']); $a->set_visible(true); $a->set_variation(true);
$var->set_attributes([$a]); $var->save();
$mk = function (string $m) use ($var) { $v = new WC_Product_Variation(); $v->set_parent_id($var->get_id()); $v->set_attributes(['maat' => $m]); $v->set_regular_price('40'); $v->set_stock_status('outofstock'); $v->save(); return $v; };
$v1 = $mk('160'); $v2 = $mk('180'); WC_Product_Variable::sync($var->get_id());
T::same('variatie', ['ok' => true], $post(['productId' => $var->get_id(), 'variationId' => $v1->get_id()] + $in)->get_data());
T::same('alle maten', ['ok' => true], $post(['productId' => $var->get_id(), 'phone' => '8701111'] + $in)->get_data());
T::same('variatie van een ander product', 'ssc_product', $post(['productId' => $id, 'variationId' => $v1->get_id()] + $in)->get_data()['code']);
$pid = $var->get_id();
as_unschedule_all_actions('ssc_alert_run');
$v2->set_stock_status('instock'); $v2->save();
T::ok('voorraad binnen plant een ronde', as_next_scheduled_action('ssc_alert_run', [$pid], 'sleepstore-core'));
do_action('ssc_alert_run', $pid);
T::same('alleen wie alle maten wilde', ['5978701111'], array_column(T::$sent, 0));
T::same('sjabloon en link', ['back_in_stock', ['Hoeslaken']], [T::$sent[0][1] ?? '', T::$sent[0][2] ?? []]);
T::ok('link zonder schuine streep vooraan', !str_starts_with(T::$sent[0][3] ?? '/', '/'));
T::same('maat 160 wacht nog', 1, $count("status='waiting' AND product_id=$pid"));
do_action('ssc_alert_run', $pid);
T::same('niet nog eens', 1, count(T::$sent));

// Volgorde, rondes van 20 en stoppen als het weer op is
T::$sent = [];
for ($i = 0; $i < 24; $i++) SSC_Alerts::add(['productId' => $id, 'phone' => '87200' . str_pad((string) $i, 2, '0', STR_PAD_LEFT), 'consent' => true], 'site');
do_action('ssc_alert_run', $id);
T::same('uitverkocht: niemand', 0, count(T::$sent));
$sell->set_stock_status('instock'); $sell->save();
SSC_Store::save(['month_usd' => 100.0]);
do_action('ssc_alert_run', $id);
T::same('eerste ronde 20', 20, count(T::$sent));
T::same('eerste aanmelding eerst', '5978681234', T::$sent[0][0]);
$sell->set_stock_status('outofstock'); $sell->save();
do_action('ssc_alert_run', $id);
T::same('weer uitverkocht: stoppen', 20, count(T::$sent));
$sell->set_stock_status('instock'); $sell->save();
$out = T::parallel(4, "add_action('ssc_fake_message', function(){echo 'x';}); SSC_Alerts::run($id);");
T::same('vier rondes tegelijk: elk één bericht', 5, substr_count(implode('', $out), 'x'));
T::same('iedereen gehad', 0, $count("status<>'sent' AND product_id=$id"));

// Limiet bereikt, en opnieuw aanmelden na een bericht
$sell->set_stock_status('outofstock'); $sell->save();
T::same('opnieuw aanmelden', ['ok' => true], $post($in)->get_data());
$wpdb->query('UPDATE ' . SSC_Store::t('alert') . " SET created=created+5 WHERE phone='5978681234'");
$sell->set_stock_status('instock'); $sell->save();
SSC_Store::save(['month_usd' => 0.0]); T::$sent = [];
do_action('ssc_alert_run', $id);
T::same('limiet bereikt: blijft wachten', [0, 1], [count(T::$sent), $count("status='waiting' AND product_id=$id")]);
SSC_Store::save(['month_usd' => 100.0]);
do_action('ssc_alert_run', $id);
T::same('daarna alsnog', 1, count(T::$sent));

// Halverwege gestopt
$wpdb->query('UPDATE ' . SSC_Store::t('alert') . " SET status='queued', tried=1 WHERE phone='5978681234' AND product_id=$id");
SSC_Alerts::daily();
T::same('bericht was al weg: niet opnieuw', 'sent', $wpdb->get_var('SELECT status FROM ' . SSC_Store::t('alert') . " WHERE phone='5978681234' AND product_id=$id"));

// Land dat WhatsApp van ons niet mag krijgen
$sell->set_stock_status('outofstock'); $sell->save();
$post(['phone' => '+32 470 12 34 56'] + $in);
$sell->set_stock_status('instock'); $sell->save();
do_action('ssc_alert_run', $id);
T::same('ander land: zelf versturen', 1, $count("status='manual'"));
ob_start(); SSC_Alerts::admin(); $html = ob_get_clean();
T::ok('lijst met knop', str_contains($html, 'https://wa.me/32470123456?text='));
T::same('vergeten', '1 aanmeldingen verwijderd.', SSC_Alerts::forget('+32470123456'));

foreach ([['2026-12-30T14:00Z', '2026-12-30T14:00Z'], ['2026-12-30T03:00Z', '2026-12-30T11:00Z'], ['2026-12-30T01:00Z', '2026-12-30T11:00Z'], ['2026-12-31T00:00Z', '2026-12-31T11:00Z'], ['2026-12-30T10:59Z', '2026-12-30T11:00Z'], ['2026-12-30T23:59Z', '2026-12-30T23:59Z']] as [$x, $y]) T::same("overdag $x", gmdate('c', strtotime($y)), gmdate('c', SSC_Alerts::daytime(strtotime($x))));

// December lijst
delete_option('ssc_leads_last');
$leads = $wpdb->prefix . 'sleepstore_leads';
$wpdb->query("CREATE TABLE IF NOT EXISTS $leads (id bigint AUTO_INCREMENT PRIMARY KEY, first_name varchar(80), phone varchar(20), product_sku varchar(64), consent_text text, status varchar(20), created_at datetime)");
$sell->set_sku('ORTHI'); $sell->set_stock_status('outofstock'); $sell->save();
$wpdb->query("INSERT INTO $leads (first_name,phone,product_sku,consent_text,status,created_at) VALUES ('A','+5978709999','ORTHI','ok','active','2026-12-01 10:00:00'),('B','+5978709998','WEG','ok','active','2026-12-01 10:00:00'),('C','+5978709997','ORTHI','ok','unsubscribed','2026-12-01 10:00:00')");
T::ok('overnemen', str_starts_with(SSC_Alerts::import_leads(), '1 nieuw overgenomen, 1 overgeslagen'));
T::ok('nog eens doet niets', str_starts_with(SSC_Alerts::import_leads(), '0 nieuw overgenomen'));
(new ReflectionMethod('SSC_WhatsApp', 'apply_stop'))->invoke(null, ['from' => '5978709999', 'text' => ['body' => 'STOP']]);
$wpdb->query("INSERT INTO $leads (first_name,phone,product_sku,consent_text,status,created_at) VALUES ('A','+5978709999','ORTHI','ok','active','2026-12-02 10:00:00'),('D','+5978709996','ORTHI','ok','active','2026-12-02 10:00:00')");
T::ok('na STOP komt het nummer niet terug, een nieuwe klant wel', str_starts_with(SSC_Alerts::import_leads(), '1 nieuw overgenomen, 1 overgeslagen'));
delete_option('ssc_leads_last');
T::ok('ook niet als alles opnieuw wordt gelezen', str_starts_with(SSC_Alerts::import_leads(), '0 nieuw overgenomen'));
delete_option('ssc_leads_last');
$wpdb->query("DROP TABLE $leads");
