<?php
/**
 * Zet op de testkopie de kussenprijzen van 2 januari 2027 (besluit eigenaar), zodat de site daar hetzelfde laat zien als straks live.
 *
 *   cd public_html && wp eval-file /pad/prijzen.php
 *
 * Kijkt eerst of elke variatie bij het goede kussen hoort. Klopt er één niet, dan verandert er niets. Drukt de oude prijzen af.
 */
if (!defined('ABSPATH')) exit(1);
$host = strtolower((string) parse_url((string) get_option('home'), PHP_URL_HOST));
if (!in_array(wp_get_environment_type(), ['staging', 'local'], true) || preg_match('/(^|\.)sleepstore\.sr$/', $host)) exit("STOP: dit is geen testkopie.\n");
if (!class_exists('SleepStore_Testkopie') || SleepStore_Core::is_live()) exit("STOP: het slot ontbreekt, of Core denkt dat dit de echte winkel is.\n");

// variatie => [woord in de naam van het kussen, aantal, prijs in dollars; 0 = niet meer te koop]
$want = [
    23194 => ['OrthiFlex', 1, 89], 23195 => ['OrthiFlex', 2, 178],
    19122 => ['Memory Foam', 1, 58], 19123 => ['Memory Foam', 2, 104], 23199 => ['Memory Foam', 4, 0],
    23196 => ['3D Sense', 1, 48], 23197 => ['3D Sense', 2, 91], 23198 => ['3D Sense', 4, 173],
];
$found = [];
foreach ($want as $id => [$name, $n]) {
    $v = wc_get_product($id);
    $parent = $v instanceof WC_Product_Variation ? wc_get_product($v->get_parent_id()) : null;
    if (!$parent || !str_contains($parent->get_name(), $name) || !preg_match("/(^|\D)$n (hoofd)?kussens?\b/", implode(' ', $v->get_variation_attributes(false)) . ' ' . wc_get_formatted_variation($v, true, false))) exit("STOP: variatie $id is niet $n × $name. Er is niets gewijzigd.\n");
    $found[$id] = $v;
}
foreach ($want as $id => [$name, $n, $usd]) {
    $v = $found[$id];
    $old = "gewoon {$v->get_regular_price()}, actie " . ($v->get_sale_price() ?: 'geen') . ", {$v->get_status()}";
    if ($usd) {
        $v->set_regular_price((string) $usd);
        $v->set_sale_price('');
        $v->set_date_on_sale_from(null);
        $v->set_date_on_sale_to(null);
    } else $v->set_status('private');
    $v->save();
    $v = wc_get_product($id);
    echo "$id $name ×$n: $old, nu " . ($usd ? 'te betalen ' . wc_get_price_including_tax($v) . ((float) wc_get_price_including_tax($v) === (float) $usd ? '' : " LET OP: verwacht $usd") : ($v->get_status() === 'private' ? 'uit' : 'LET OP: nog aan')) . "\n";
}
foreach (array_unique(array_map(fn($v) => $v->get_parent_id(), $found)) as $id) WC_Product_Variable::sync($id);
