<?php
/**
 * Zet op de testkopie de klok van één proefbestelling vooruit, zodat je niet dagen hoeft te wachten.
 *
 *   wp eval-file klok.php herinner 24130    alsof het dag 6 is: de herinnering gaat uit
 *   wp eval-file klok.php verval 24130      alsof de laatste dag voorbij is: de bestelling vervalt en is terug te halen
 *   wp eval-file klok.php opruimen 24130    alsof hij een uur op pending staat: de site maakte hem niet af
 *
 * Alleen een bestelling van de nieuwe site met een proefadres (SLEEPSTORE_TEST_MAIL, of example.com). Andere bestellingen doen niet mee.
 * Het echt annuleren staat alleen tijdens dit commando aan; de kopie zelf blijft op meekijken staan.
 */
if (!defined('ABSPATH')) exit(1);
[$what, $id] = [$args[0] ?? '', (int) ($args[1] ?? 0)];
$host = strtolower((string) parse_url((string) get_option('home'), PHP_URL_HOST));
if (!in_array(wp_get_environment_type(), ['staging', 'local'], true) || preg_match('/(^|\.)sleepstore\.sr$/', $host)) exit("STOP: dit is geen testkopie.\n");
if (!class_exists('SleepStore_Testkopie') || SleepStore_Core::is_live()) exit("STOP: het slot ontbreekt, of Core denkt dat dit de echte winkel is.\n");
if (!in_array($what, ['herinner', 'verval', 'opruimen'], true) || !$id) exit("Gebruik: klok.php herinner|verval|opruimen <bestelnummer>\n");
$o = SSC_Store::fresh_order($id);
if (!$o || $o->get_meta('_ssh_source') !== 'sleepstore_next') exit("STOP: geen bestelling van de nieuwe site.\n");
$mail = strtolower($o->get_billing_email());
$test = defined('SLEEPSTORE_TEST_MAIL') ? array_map('trim', explode(',', strtolower(SLEEPSTORE_TEST_MAIL))) : [];
if (!in_array($mail, $test, true) && !preg_match('/@example\.(com|test)$/', $mail)) exit("STOP: geen proefadres bij deze bestelling.\n");

if ($what === 'opruimen') {
    global $wpdb;
    $old = gmdate('Y-m-d H:i:s', time() - 2 * HOUR_IN_SECONDS);
    $wpdb->update($wpdb->prefix . 'wc_orders', ['date_updated_gmt' => $old], ['id' => $id]);
    $wpdb->update($wpdb->posts, ['post_modified_gmt' => $old, 'post_modified' => get_date_from_gmt($old)], ['ID' => $id]);
    wp_cache_flush();
    SSC_Unpaid::sweep();
} else {
    $digits = SSC_Phone::normalize((string) $o->get_billing_phone())['digits'] ?? '';
    if ($digits === '') exit("STOP: zet een telefoonnummer bij de bestelling.\n");
    if (!defined('SLEEPSTORE_WA_ONLY')) define('SLEEPSTORE_WA_ONLY', $digits);
    if (!SSC_WhatsApp::may_send($digits)) exit("STOP: dit nummer staat niet in SLEEPSTORE_WA_ONLY.\n");
    add_filter('option_ssc_settings', fn($s) => ['expire_live' => true] + (array) $s);
    add_filter('option_ssc_expire_from', fn() => time() - 30 * DAY_IN_SECONDS);
    add_filter('ssc_order_held', fn($held, $x) => $held || $x->get_id() !== $id, 10, 2);
    $o->set_date_created(time() - ($what === 'herinner' ? 6 : 9) * DAY_IN_SECONDS);
    if ($what === 'verval') $o->update_meta_data('_ssc_reminded_at', (string) (time() - 2 * DAY_IN_SECONDS));
    else $o->delete_meta_data('_ssc_reminded_at');
    $o->save();
    $did = SSC_Expire::run(SSC_Alerts::daytime(time()));
    echo 'gedaan: ', wp_json_encode($did), "\n";
}
$o = SSC_Store::fresh_order($id);
echo "bestelling $id: ", $o->get_status(), ', reden ', $o->get_meta('_ssh_cancel_reason') ?: 'geen', ', herinnerd ', $o->get_meta('_ssc_reminded_at') ? 'ja' : 'nee', "\n";
if ($what !== 'opruimen' && SSC_Proof::live($id)) echo "Let op: er hangt een bewijs bij, dus de klok staat stil.\n";
if ($what !== 'opruimen' && SSC_Expire::at_till($o)) echo "Let op: de kassa houdt hem vast, dus de klok staat stil.\n";
