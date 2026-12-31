<?php
/**
 * Bezoekt de winkel van buitenaf, zoals een klant en zoals de site, en voegt de uitkomst toe aan het bestand in SSC_METING.
 *   SSC_METING=/pad/meting.json wp --skip-plugins --skip-themes eval-file web.php
 * Zonder plugins, dus ook bruikbaar als SleepStore Core kapot is. Leest alleen; plaatst geen bestelling.
 */
if (!defined('ABSPATH') || !getenv('SSC_METING')) exit(1);
global $wpdb;

$get = function (string $url, array $headers = [], ?string $post = null): array {
    // Het extra stukje in het adres houdt de cache van de server erbuiten.
    if (!$headers) $url .= (str_contains($url, '?') ? '&' : '?') . 'ssc_meting=' . time();
    $c = curl_init($url);
    curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 5, CURLOPT_TIMEOUT => 45, CURLOPT_HTTPHEADER => $headers, CURLOPT_USERAGENT => 'SleepStore Core bijwerken']);
    if (getenv('SSC_LOKAAL')) curl_setopt($c, CURLOPT_PROXY, '');
    if ($post !== null) curl_setopt($c, CURLOPT_POSTFIELDS, $post);
    $body = (string) curl_exec($c);
    return [(int) curl_getinfo($c, CURLINFO_RESPONSE_CODE), $body];
};
$page = function (string $url) use ($get): string {
    [$code, $body] = $get($url);
    $broken = $code < 200 || $code >= 400 || $body === '' || preg_match('/critical error on this website|kritieke fout op deze (web)?site|Fatal error<\/b>/i', $body);
    return $code . ($broken ? ' kapot' : ' goed');
};

$web = ['homepage' => $page(home_url('/')), 'inlogscherm' => $page(wp_login_url()), 'WordPress REST' => $page(rest_url())];
foreach (['shop', 'cart', 'checkout', 'myaccount'] as $name) {
    if ($id = (int) get_option("woocommerce_{$name}_page_id")) $web["pagina $name"] = $page(home_url("/?page_id=$id"));
}
if ($id = (int) $wpdb->get_var("SELECT ID FROM $wpdb->posts WHERE post_type = 'product' AND post_status = 'publish' ORDER BY ID LIMIT 1")) $web['een product'] = $page(home_url("/?post_type=product&p=$id"));
$web['producten voor de site'] = $page(home_url('/?rest_route=/wc/store/v1/products&per_page=1'));

// Zonder sleutel hoort de plugin te weigeren, met sleutel hoort hij te zeggen welke versie er draait.
$web['zonder sleutel'] = (string) $get(home_url('/?rest_route=/sleepstore/v1/checkout/resolve'), ['Content-Type: application/json'], '{}')[0];
$out = json_decode((string) @file_get_contents(getenv('SSC_METING')), true) ?: [];
if (defined('SLEEPSTORE_CORE_SECRET') && strlen(SLEEPSTORE_CORE_SECRET) >= 32) {
    $ts = (string) time();
    [$code, $body] = $get(rest_url('sleepstore/v1/health'), ["X-SSC-Timestamp: $ts", 'X-SSC-Signature: ' . hash_hmac('sha256', "$ts\nGET\n/sleepstore/v1/health\n", SLEEPSTORE_CORE_SECRET)]);
    $out['draait'] = $code === 200 ? (string) (json_decode($body, true)['version'] ?? '') : "antwoord $code";
}
$out['web'] = $web;
file_put_contents(getenv('SSC_METING'), wp_json_encode($out));
