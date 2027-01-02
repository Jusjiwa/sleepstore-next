<?php
/**
 * Reservekopie van de losse gegevens van SleepStore Core (instellingen, koersen, klantkenmerken) als JSON in SSC_BESTAND.
 * Bewust geen SQL: een kopie van wp_options of wp_usermeta terugzetten zou de hele winkel raken.
 */
if (!defined('ABSPATH') || !getenv('SSC_BESTAND')) exit(1);
global $wpdb;
$all = [
    'opties' => $wpdb->get_results("SELECT option_name, option_value, autoload FROM $wpdb->options WHERE option_name LIKE 'ssc\\_%' OR option_name LIKE 'pws\\_%'", ARRAY_A),
    'klanten' => $wpdb->get_results("SELECT user_id, meta_key, meta_value FROM $wpdb->usermeta WHERE meta_key LIKE '\\_ssc\\_%'", ARRAY_A),
];
if ($wpdb->last_error || !$all['opties'] || !file_put_contents(getenv('SSC_BESTAND'), json_encode($all, JSON_THROW_ON_ERROR | JSON_INVALID_UTF8_SUBSTITUTE))) exit(1);
