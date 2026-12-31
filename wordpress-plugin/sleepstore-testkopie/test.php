<?php
// Draaien in de proefwinkel op localhost, met het slot in mu-plugins: wp eval-file test.php
if (!class_exists('SleepStore_Testkopie')) { echo "Slot is niet geladen.\n"; exit(1); }
if (parse_url(get_option('home'), PHP_URL_HOST) !== 'localhost') { echo "Alleen op localhost.\n"; exit(1); }
define('SLEEPSTORE_TEST_MAIL', 'test@example.org');
define('SLEEPSTORE_WA_ONLY', '+597 800 0001');
$fout = 0; $n = 0;
$ok = function (string $wat, bool $goed) use (&$fout, &$n) { $n++; if (!$goed) { $fout++; echo "FOUT  $wat\n"; } };
// Vangnet: wat het slot doorlaat, stopt hier. De test verstuurt dus nooit echt iets.
$door = null;
$vang = function ($p) use (&$door) { $door = !is_wp_error($p); return is_wp_error($p) ? $p : ['response' => ['code' => 299], 'body' => '', 'headers' => [], 'cookies' => []]; };
global $wp_filter;
$http = function (string $url, array $a = []) use (&$door, $vang) { $door = null; add_filter('pre_http_request', $vang, PHP_INT_MAX); wp_remote_post($url, $a); remove_filter('pre_http_request', $vang, PHP_INT_MAX); return $door; };
$wa = fn($to) => ['body' => wp_json_encode(['to' => $to])];
$ok('kassa dicht', $http('https://pos.example.com/api/woo/webhook') === false);
$ok('meta zonder nummer dicht', $http('https://graph.facebook.com/v1/x/messages') === false);
$ok('meta klant dicht', $http('https://graph.facebook.com/v1/x/messages', $wa('5978999999')) === false);
$ok('meta testnummer open', $http('https://graph.facebook.com/v1/x/messages', $wa('+597 8000001')) === true);
$ok('lijst als nummer dicht', $http('https://graph.facebook.com/v1/x/messages', ['body' => wp_json_encode(['to' => ['5978000001', '5978999999']])]) === false);
$ok('lijkt op wordpress dicht', $http('https://api.wordpress.org.example.com/') === false);
$ok('updates open', $http('https://api.wordpress.org/plugins/') === true);
$ok('eigen winkel open', $http(home_url('/wp-cron.php')) === true);

$ee = fn($to, $pad = '/v4/emails/transactional') => $http("https://api.elasticemail.com$pad", ['body' => wp_json_encode(['Recipients' => $to, 'Content' => ['From' => 'winkel@example.org']])]);
$ok('elastic testadres open', $ee(['To' => ['Test <test@example.org>']]) === true);
$ok('elastic klant dicht', $ee(['To' => ['klant@example.com']]) === false);
$ok('elastic klant in bcc dicht', $ee(['To' => ['test@example.org'], 'BCC' => ['klant@example.com']]) === false);
$ok('elastic genest adres dicht', $ee(['To' => ['test@example.org', ['Email' => 'klant@example.com']]]) === false);
$ok('elastic zonder ontvanger dicht', $ee([]) === false && $http('https://api.elasticemail.com/v4/emails/transactional') === false);
$ok('elastic massamail en contacten dicht', $ee(['To' => ['test@example.org']], '/v4/emails') === false && $ee(['To' => ['test@example.org']], '/v4/contacts') === false);

add_filter('wp_mail_from', fn() => 'winkel@example.org'); // wordpress@localhost keurt PHPMailer af
$weg = null; // null = tegengehouden voor PHPMailer; anders de ontvangers die overblijven
add_action('phpmailer_init', function ($m) use (&$weg) { $weg = array_keys($m->getAllRecipientAddresses()); $m->clearAllRecipients(); }, PHP_INT_MAX);
$mail = function (...$a) use (&$weg) { $weg = null; wp_mail(...$a); return $weg; };
$ok('klantmail dicht', $mail('klant@example.com', 'x', 'x') === null);
$ok('afzender merkt niets', wp_mail('klant@example.com', 'x', 'x') === true);
$ok('testmail open', $mail('Test <Test@example.org>', 'x', 'x') === ['test@example.org']);
$ok('gemengd dicht', $mail('test@example.org, klant@example.com', 'x', 'x') === null);
$ok('bcc dicht', $mail('test@example.org', 'x', 'x', ['Bcc: klant@example.com']) === null);
$ok('cc als tekst dicht', $mail('test@example.org', 'x', 'x', "X-A: b\r\nCc: klant@example.com") === null);
remove_filter('pre_wp_mail', ['SleepStore_Testkopie', 'mail'], PHP_INT_MAX);
$ok('tweede slot zonder pre_wp_mail', $mail('klant@example.com', 'x', 'x') === []);

$echt = ['woocommerce/woocommerce.php', 'pixelyoursite/facebook-pixel-master.php', 'jetpack/jetpack.php', 'jetpack-boost/jetpack-boost.php', 'sleepstorewa/sleepstorewa.php', 'sleepstore-wa/x.php', 'sleepstore-core/sleepstore-core.php', 'sleepstore-warenhuis/x.php'];
$ok('alleen juiste plugins uit', apply_filters('option_active_plugins', $echt) === ['woocommerce/woocommerce.php', 'sleepstore-core/sleepstore-core.php', 'sleepstore-warenhuis/x.php']);
$ok('webhooks dicht', apply_filters('woocommerce_webhook_should_deliver', true) === false);
$ok('niet in google', get_option('blog_public') === '0');
echo "$n controles, $fout fout\n";
exit($fout ? 1 : 0);
