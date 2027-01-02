<?php
/**
 * Meet hoe SleepStore Core er nu voor staat en schrijft dat als JSON naar het bestand in SSC_METING. Verandert zelf niets.
 * Geen klantgegevens: alleen aantallen en namen van tabellen en routes. Hoort bij bijwerken.sh.
 *   SSC_METING=/pad/meting.json wp eval-file meting.php
 */
if (!defined('ABSPATH') || !getenv('SSC_METING')) exit(1);
if (!class_exists('SleepStore_Core')) { fwrite(STDERR, "SleepStore Core is niet geladen.\n"); exit(1); }
global $wpdb;

$file = (new ReflectionClass('SleepStore_Core'))->getFileName();
$out = ['versie' => get_file_data($file, ['v' => 'Version'])['v'], 'thuis' => home_url(), 'fouten' => []];

foreach ($wpdb->get_col($wpdb->prepare('SHOW TABLES LIKE %s', $wpdb->esc_like($wpdb->prefix . 'ssc_') . '%')) as $table) {
    $out['tabellen'][substr($table, strlen($wpdb->prefix))] = (int) $wpdb->get_var("SELECT COUNT(*) FROM `$table`");
}
$out['klantgegevens'] = (int) $wpdb->get_var("SELECT COUNT(*) FROM $wpdb->usermeta WHERE meta_key LIKE '\\_ssc\\_%'");
$out['instellingen'] = md5(serialize(get_option('ssc_settings')) . get_option('pws_usd_to_srd') . get_option('pws_usd_to_eur'));

foreach (rest_get_server()->get_routes('sleepstore/v1') as $path => $handlers) {
    foreach ($handlers as $h) foreach (array_keys($h['methods']) as $m) $out['routes'][] = "$m $path";
}

// Elke tab van het scherm één keer openen als beheerder. Wat een tab tekent gooien we weg.
$admin = get_users(['role' => 'administrator', 'number' => 1, 'fields' => 'ID']);
wp_set_current_user((int) ($admin[0] ?? 0));
require_once ABSPATH . 'wp-admin/includes/admin.php';
foreach (array_keys(SSC_Admin::TABS) as $tab) {
    $_GET['tab'] = $tab;
    ob_start();
    try {
        if (has_action("ssc_tab_$tab")) { SSC_Admin::page(); $out['tabs'][] = $tab; }
    } catch (Throwable $e) {
        $out['fouten'][] = "tab $tab: " . get_class($e) . ' in ' . basename($e->getFile()) . ':' . $e->getLine();
    }
    ob_end_clean();
}
file_put_contents(getenv('SSC_METING'), wp_json_encode($out));
