<?php
foreach (['39' => 3900, '0.93' => 93, '0,93' => 93, '38.050' => 3805, '0' => null, '' => null, '-1' => null, '1.234' => null, 'abc' => null, '39 ' => 3900, '1e3' => null] as $in => $want) T::same("koers '$in'", $want, SSC_Rates::parse((string) $in));
// Prijzen uit de opdracht: PHP round(dollars × koers, 0).
foreach ([14900, 16900, 4800, 8900, 9900, 10900, 5000, 10000, 15000, 33400, 1, 50, 990] as $c) foreach ([3900, 89, 92, 93, 3805] as $r) {
    T::same("omrekenen $c × $r", (int) floor(($c * $r + 5000) / 10000), SSC_Rates::convert($c, $r));
}
T::same('334 dollar in SRD', 13026, SSC_Rates::convert(33400, 3900));
T::same('124 dollar in euro bij 0,93', 115, SSC_Rates::convert(12400, 93));
T::same('halve naar boven', 45, SSC_Rates::convert(5000, 89));

$was = get_option('active_plugins');
$map = WP_PLUGIN_DIR . '/woocommerce-srd-display -and-notes'; // met spatie, zoals op de echte winkel
$oud = basename($map) . '/' . SSC_Rates::LEGACY;
T::same('oude plugin staat uit', false, SSC_Rates::legacy_active());
update_option('active_plugins', array_merge($was, [$oud]));
T::same('wel in de lijst, bestand weg', false, SSC_Rates::legacy_active());
mkdir($map); touch("$map/" . SSC_Rates::LEGACY);
T::same('oude plugin herkend, ook met spatie in de map', true, SSC_Rates::legacy_active());
unlink("$map/" . SSC_Rates::LEGACY); rmdir($map); update_option('active_plugins', $was);
delete_option('pws_usd_to_srd'); delete_option('pws_usd_to_eur'); delete_option('ssc_rates');
T::same('zonder koers geen verzonnen koers', null, SSC_Rates::current());
T::same('route zonder koers', 503, T::site('GET', '/rates')->get_status());
$o = new WC_Order(); $o->save();
T::same('bestelling zonder koers krijgt niets', '', $o->get_meta('_ssh_rate_srd'));
update_option('pws_usd_to_srd', '39'); update_option('pws_usd_to_eur', '0.93'); // zoals de oude plugin opslaat
T::same('leest de oude plugin', ['srd' => 3900, 'eur' => 93], SSC_Rates::current());
$d = T::site('GET', '/rates')->get_data();
T::same('route geeft getallen', [39, 0.93], [$d['srd'], $d['eur']]);
T::same('route zonder handtekening', 401, T::site('GET', '/rates', [], null, false)->get_status());
SSC_Rates::set('39,5', '0,92', false, 1);
T::same('wijziging komt ook bij de oude plugin aan', ['39.50', '0.92'], [get_option('pws_usd_to_srd'), get_option('pws_usd_to_eur')]);
T::throws('grote sprong vraagt bevestiging', 'ssc_rate_jump', fn() => SSC_Rates::set('3,95', '0,92', false, 1));
T::throws('onzin geweigerd', 'ssc_rate', fn() => SSC_Rates::set('veel', '0,92', true, 1));
T::same('na weigering ongewijzigd', 3950, SSC_Rates::current()['srd']);
T::same('geschiedenis', 4, (int) $wpdb->get_var('SELECT COUNT(*) FROM ' . SSC_Store::t('log') . " WHERE type='rate'"));
delete_option('pws_usd_to_srd'); delete_option('pws_usd_to_eur');
T::same('oude plugin verwijderd: reservekopie', ['srd' => 3950, 'eur' => 92], SSC_Rates::current());
SSC_Rates::set('39', '0,93', false, 1);

$p = T::product('124');
$o = new WC_Order(); $o->add_product($p, 1); $o->calculate_totals(); $o->save();
$o = wc_get_order($o->get_id());
T::same('koers vastgelegd', ['39.00', '0.93'], [$o->get_meta('_ssh_rate_srd'), $o->get_meta('_ssh_rate_eur')]);
SSC_Rates::set('45', '0,95', false, 1);
$o->set_status('processing'); $o->save();
T::same('latere wijziging raakt de bestelling niet', ['srd' => 4836, 'eur' => 115], SSC_Rates::order_amounts(wc_get_order($o->get_id())));
SSC_Rates::set('39', '0,93', false, 1);
$s = new WC_Order(); $s->update_meta_data('_ssh_rate_srd', '40'); $s->save();
T::same('koers die de site meestuurt telt niet', '39.00', $s->get_meta('_ssh_rate_srd'));
$k = wc_create_order(['created_via' => 'sleepstore-pos']);
T::same('kassa houdt eigen koers', '', wc_get_order($k->get_id())->get_meta('_ssh_rate_srd'));
$m = new WC_Order(); $m->update_meta_data('_ssd_source', 'december'); $m->save();
T::same('december houdt eigen koers', '', $m->get_meta('_ssh_rate_srd'));
ob_start(); do_action('woocommerce_email_after_order_table', $o, false, false, null); $mail = ob_get_clean();
T::ok('mail toont omgerekend bedrag', str_contains($mail, 'SRD 4.836 of €115'));
ob_start(); do_action('woocommerce_admin_order_totals_after_total', $o->get_id()); $adm = ob_get_clean();
T::ok('beheer toont omgerekend bedrag', str_contains($adm, 'SRD 4.836'));
T::ok('prijs met SRD', str_contains(SSC_Rates::price_html('$124', $p), 'SRD 4.836'));
