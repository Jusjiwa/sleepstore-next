<?php
/**
 * Plugin Name: SleepStore Core
 * Description: De kern van SleepStore naast WooCommerce: klantaccounts voor de site sleepstore.sr, inloggen met een code via WhatsApp of mail, berichten over bestellingen, en losse modules.
 * Version: 0.12.2
 * Requires PHP: 8.1
 * Author: SleepStore N.V.
 *
 * Alleen de site praat met deze routes. Elk verzoek is ondertekend met het gedeelde geheim SLEEPSTORE_CORE_SECRET
 * (wp-config.php), via HMAC SHA256 over tijdstip, methode, pad en body. Zonder geldige handtekening: 401.
 * Klantgegevens gaan nooit naar de browser van een ander: de site vraagt alles op met het klantnummer uit zijn eigen
 * ondertekende sessie, en deze plugin controleert bij elke vraag of de sessieversie nog klopt.
 *
 * Opbouw: includes/ is de gedeelde basis (nummers, tabellen, inloggen, berichten, afrekenen), modules/<naam>/module.php
 * een los onderdeel met een eigen schakelaar. Zie README.md.
 */

if (!defined('ABSPATH')) exit;

foreach (['phone', 'store', 'whatsapp', 'login', 'checkout', 'admin', 'messages'] as $ssc_file) require_once __DIR__ . "/includes/$ssc_file.php";

final class SleepStore_Core {
    const NS = 'sleepstore/v1';
    const MAX_SKEW = 300; // seconden

    public static function init(): void {
        add_action('rest_api_init', [self::class, 'routes']);
        // Voor de mails van WooCommerce (10): hangt daar een factuur aan, dan is het dezelfde.
        foreach (['processing', 'completed'] as $s) add_action("woocommerce_order_status_$s", [self::class, 'make_invoice'], 5, 2);
        // Bestellingen gaan overal via WooCommerce zelf, dus ook met de aparte besteltabellen (HPOS).
        add_action('before_woocommerce_init', fn() => class_exists(\Automattic\WooCommerce\Utilities\FeaturesUtil::class) && \Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility('custom_order_tables', __FILE__, true));
        // Ook na het bijwerken van de bestanden, waar WordPress geen activatie voor kent.
        add_action('init', fn() => get_option('ssc_db') === SSC_Store::DB_VERSION || SSC_Store::install(), 5);
        add_action('init', function () {
            if (!wp_next_scheduled('ssc_daily')) wp_schedule_event(time() + HOUR_IN_SECONDS, 'daily', 'ssc_daily');
        });
        add_action('ssc_daily', [SSC_Store::class, 'cleanup']);
        add_action('ssc_daily', fn() => SSC_Admin::seen('dagtaak'), 99);
        SSC_Store::hooks();
        SSC_WhatsApp::hooks();
        SSC_Checkout::hooks();
        SSC_Admin::hooks();
        require_once __DIR__ . '/modules/hulp.php';
        SSC_Messages::hooks();
        SSC_Module::section('instellingen', 'Echte winkel of testkopie', [self::class, 'live_admin']);
        SSC_Module::action('live', fn(array $p) => self::mark_live(!empty($p['sure'])));
        SSC_Module::todo(fn() => self::is_live() || self::is_local() ? [] : [['SleepStore staat in de stand testkopie', 'Klanten krijgen geen mail en geen WhatsApp van SleepStore, ook geen inlogcode. Is dit de echte winkel, zet dat dan aan.', 'Instellingen', SSC_Admin::url('instellingen')]]);
        foreach (glob(__DIR__ . '/modules/*/module.php') ?: [] as $file) require_once $file;
        // Punten uit: dan liever geen bestelling dan een zonder de beloofde korting.
        add_filter('woocommerce_rest_pre_insert_shop_order_object', fn($order, $req, $creating) => $creating && $order instanceof WC_Order && (string) $order->get_meta('_ssc_points_use') !== '' && !SSC_Store::enabled('punten')
            ? (new SSC_Error('ssc_off', 'Punten gebruiken kan nu niet.', 503))->rest() : $order, 5, 3);
    }

    // Echte winkel of kopie

    /** Kenmerk van deze plek. Op een kloon is minstens één van de drie anders, ook als de hele database meekomt. */
    private static function place(): string {
        return hash('sha256', implode('|', [strtolower((string) wp_parse_url(home_url(), PHP_URL_HOST)), DB_NAME, ABSPATH]));
    }

    private static function is_local(): bool {
        return in_array(wp_parse_url(home_url(), PHP_URL_HOST), ['localhost', '127.0.0.1'], true);
    }

    /**
     * Is dit de echte winkel? Alleen dan gaat er iets naar klanten of naar Meta. Een beheerder zet dit één keer aan op de tab
     * Instellingen. Na een kloon, een verhuizing of een ander adres staat het dus vanzelf weer uit.
     */
    public static function is_live(): bool {
        // Alleen voor de tests in een lokale winkel.
        if (wp_get_environment_type() === 'local' && is_bool($test = apply_filters('ssc_is_live', null))) return $test;
        return hash_equals(self::place(), (string) get_option('ssc_live')) && !in_array(wp_get_environment_type(), ['staging', 'development'], true);
    }

    private static function mark_live(bool $sure): string {
        if (!$sure) throw new SSC_Error('ssc_field', 'Zet eerst het vinkje: dit is niet de testkopie.');
        update_option('ssc_live', self::place(), true);
        SSC_Store::log('live', (string) wp_parse_url(home_url(), PHP_URL_HOST), 0, 'gezet op echte winkel', get_current_user_id());
        return self::is_live() ? 'Dit is nu de echte winkel.' : 'WordPress zegt zelf dat dit een testomgeving is (WP_ENVIRONMENT_TYPE). Er gaat nog niets naar klanten.';
    }

    public static function live_admin(): void {
        $host = esc_html((string) wp_parse_url(home_url(), PHP_URL_HOST));
        if (self::is_live()) {
            echo "<p>Dit is de echte winkel, op $host. Een kopie van deze winkel herkent SleepStore zelf: daar gaat niets naar klanten.</p>";
            return;
        }
        echo "<p>SleepStore ziet $host als een testkopie. Mails van SleepStore gaan alleen naar de proefadressen en aankopen gaan niet naar Meta.</p>"
            . SSC_Module::form('live', '<label><input type="checkbox" name="sure" value="1" required> Ik weet zeker dat dit niet de testkopie is</label>', 'Dit is de echte winkel');
    }

    /** Mag SleepStore naar dit adres mailen? Op een kopie alleen naar SLEEPSTORE_TEST_MAIL uit wp-config.php. */
    private static function may_mail(string $to): bool {
        if (self::is_live() || self::is_local()) return true;
        $only = defined('SLEEPSTORE_TEST_MAIL') ? array_map('trim', explode(',', strtolower((string) SLEEPSTORE_TEST_MAIL))) : [];
        // Eén veld kan meer adressen bevatten: dan moeten ze allemaal op de lijst staan.
        return !array_diff(array_map('trim', explode(',', strtolower($to))), array_filter($only));
    }

    private static function secret(): string {
        return defined('SLEEPSTORE_CORE_SECRET') ? (string) SLEEPSTORE_CORE_SECRET : '';
    }

    public static function site_url(): string {
        return defined('SLEEPSTORE_SITE_URL') ? rtrim((string) SLEEPSTORE_SITE_URL, '/') : 'https://sleepstore.sr';
    }

    /** Controleert X-SSC-Timestamp en X-SSC-Signature. */
    public static function verify(WP_REST_Request $req): bool {
        $secret = self::secret();
        if (strlen($secret) < 32) return false;
        $ts = (string) $req->get_header('x_ssc_timestamp');
        $sig = (string) $req->get_header('x_ssc_signature');
        if (!ctype_digit($ts) || abs(time() - (int) $ts) > self::MAX_SKEW || $sig === '') return false;
        $path = '/' . self::NS . substr($req->get_route(), strlen('/' . self::NS));
        $query = $req->get_query_params();
        ksort($query);
        $qs = http_build_query($query, '', '&', PHP_QUERY_RFC3986);
        $payload = $ts . "\n" . $req->get_method() . "\n" . $path . ($qs !== '' ? '?' . $qs : '') . "\n" . $req->get_body();
        if (!hash_equals(hash_hmac('sha256', $payload, $secret), $sig)) return false;
        SSC_Admin::seen('site');
        return true;
    }

    public static function routes(): void {
        $r = function (string $path, string $method, callable $cb) {
            register_rest_route(self::NS, $path, ['methods' => $method, 'callback' => $cb, 'permission_callback' => [self::class, 'verify']]);
        };
        // Welke versie er echt draait op het web, voor het bijwerken (wordpress-plugin/bijwerken).
        $r('/health', 'GET', fn() => ['version' => get_file_data(__FILE__, ['v' => 'Version'])['v'], 'live' => self::is_live(), 'modules' => array_keys(array_filter((array) SSC_Store::setting('modules')))]);
        $r('/auth/login', 'POST', [self::class, 'login']);
        $r('/auth/reset', 'POST', [self::class, 'reset_request']);
        $r('/auth/reset/confirm', 'POST', [self::class, 'reset_confirm']);
        $r('/auth/logout-all', 'POST', [self::class, 'logout_all']);
        $r('/register', 'POST', [self::class, 'register']);
        $r('/me', 'GET', [self::class, 'me']);
        $r('/me', 'POST', [self::class, 'me_update']);
        $r('/me/orders', 'GET', [self::class, 'orders']);
        $r('/me/orders/(?P<id>\d+)', 'GET', [self::class, 'order']);
        $r('/me/orders/(?P<id>\d+)/invoice', 'GET', [self::class, 'invoice']);

        // Inloggen met een code, zie includes/login.php.
        $login = fn(callable $fn) => self::guarded(function (WP_REST_Request $req) use ($fn) {
            if (!SSC_Store::enabled('login')) throw new SSC_Error('ssc_off', 'Inloggen met een code kan nu niet.', 503);
            return $fn($req);
        });
        $body = fn(WP_REST_Request $req) => (array) $req->get_json_params();
        $r('/auth/methods', 'GET', $login(fn() => ['wa' => SSC_Login::wa_ready(), 'countries' => array_values((array) SSC_Store::setting('countries'))]));
        $r('/auth/start', 'POST', $login(fn($req) => SSC_Login::start_login($body($req))));
        $r('/auth/verify', 'POST', $login(fn($req) => SSC_Login::verify((string) $req->get_param('token'), (string) $req->get_param('code'))));
        $r('/auth/order', 'POST', $login(fn($req) => SSC_Login::order_proof((string) $req->get_param('token'), (string) $req->get_param('order'))));
        $r('/auth/complete', 'POST', $login(fn($req) => SSC_Login::complete($body($req))));
        $r('/me/phone/start', 'POST', $login(fn($req) => SSC_Login::phone_start(self::require_customer($req), $body($req))));
        $r('/me/phone/confirm', 'POST', $login(fn($req) => SSC_Login::phone_confirm(self::require_customer($req), $body($req))));
        $r('/me/email/start', 'POST', $login(fn($req) => SSC_Login::mail_start(self::require_customer($req), $body($req))));
        $r('/me/email/confirm', 'POST', $login(fn($req) => SSC_Login::mail_confirm(self::require_customer($req), $body($req))));

        $r('/checkout/resolve', 'POST', self::guarded([SSC_Checkout::class, 'resolve']));

        // Meta ondertekent zelf; de controle van de handtekening zit in de functies.
        register_rest_route(self::NS, '/wa/webhook', [
            ['methods' => 'GET', 'callback' => [SSC_WhatsApp::class, 'webhook_get'], 'permission_callback' => '__return_true'],
            ['methods' => 'POST', 'callback' => self::guarded([SSC_WhatsApp::class, 'webhook_post']), 'permission_callback' => '__return_true'],
        ]);
    }

    /** Zet een SSC_Error om in een antwoord voor de site; iets onverwachts wordt een algemene fout zonder details. */
    public static function guarded(callable $fn): callable {
        return function (WP_REST_Request $req) use ($fn) {
            try {
                return $fn($req);
            } catch (SSC_Error $e) {
                return $e->rest();
            } catch (Throwable $e) {
                error_log('[sleepstore-core] ' . get_class($e) . ' in ' . basename($e->getFile()) . ':' . $e->getLine());
                SSC_Admin::failed(basename($e->getFile()) . ':' . $e->getLine());
                return self::err('ssc_error', 'Er ging iets mis. Probeer het opnieuw.', 500);
            }
        };
    }

    // Hulpfuncties

    private static function err(string $code, string $message, int $status = 400): WP_Error {
        return new WP_Error($code, $message, ['status' => $status]);
    }

    private static function version(int $user_id): int {
        return (int) get_user_meta($user_id, '_ssc_session_version', true) ?: 1;
    }

    private static function session(WP_User $u): array {
        return self::session_of($u->ID);
    }

    public static function session_of(int $user_id): array {
        return ['customerId' => $user_id, 'sessionVersion' => self::version($user_id)];
    }

    /** Logt de klant overal uit. */
    public static function bump(int $user_id): void {
        update_user_meta($user_id, '_ssc_session_version', self::version($user_id) + 1);
    }

    /** De klant uit de sessie van de site; weigert als de sessieversie niet meer klopt (uitgelogd op alle apparaten). */
    private static function customer(WP_REST_Request $req) {
        $id = (int) $req->get_param('customer');
        $v = (int) $req->get_param('v');
        $u = $id > 0 ? get_userdata($id) : false;
        if (!$u || $v !== self::version($id) || SSC_Login::is_staff($id)) return self::err('ssc_session', 'Sessie verlopen.', 401);
        return $u;
    }

    /** De klant uit de sessie, of een SSC_Error. Voor routes binnen guarded(). */
    public static function require_customer(WP_REST_Request $req): WP_User {
        $u = self::customer($req);
        if (is_wp_error($u)) throw new SSC_Error('ssc_session', $u->get_error_message(), 401);
        return $u;
    }

    /** Eenvoudige rem per sleutel via transients: maximaal $max pogingen per $window seconden. */
    private static function throttle(string $key, int $max, int $window): bool {
        $k = 'ssc_rl_' . md5($key);
        $n = (int) get_transient($k);
        if ($n >= $max) return false;
        set_transient($k, $n + 1, $window);
        return true;
    }

    private static function email(WP_REST_Request $req): string {
        return strtolower(sanitize_email((string) $req->get_param('email')));
    }

    public static function mail(string $to, string $subject, string $text): bool {
        if (!self::may_mail($to)) return false;
        $html = '<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#1f1c18">' . make_clickable(wpautop(esc_html($text))) . '</div>';
        return wp_mail($to, $subject, $html, ['Content-Type: text/html; charset=UTF-8']);
    }

    // Inloggen

    public static function login(WP_REST_Request $req) {
        $email = self::email($req);
        if (!self::throttle('login:' . $email, 10, 900)) return self::err('ssc_throttle', 'Te veel pogingen. Probeer het over een kwartier opnieuw.', 429);
        $u = get_user_by('email', $email);
        if (!$u || SSC_Login::is_staff($u->ID) || !wp_check_password((string) $req->get_param('password'), $u->user_pass, $u->ID)) {
            return self::err('ssc_credentials', 'Dit e-mailadres of wachtwoord klopt niet.', 401);
        }
        return self::session($u);
    }

    // Wachtwoord vergeten: op de site log je in met een code. Wie hier toch om vraagt, krijgt die uitleg per mail.

    public static function reset_request(WP_REST_Request $req) {
        $email = self::email($req);
        if (!is_email($email) || !self::throttle('reset:' . $email, 3, 3600)) return ['sent' => true];
        $u = get_user_by('email', $email);
        if ($u && !SSC_Login::is_staff($u->ID)) {
            self::mail($email, 'Inloggen bij SleepStore', "Je hebt geen wachtwoord meer nodig. Ga naar:\n\n" . self::site_url() . "/account\n\nVul daar dit e-mailadres in. Je krijgt dan een code waarmee je inlogt.\n\nHeb je dit niet aangevraagd? Dan kun je deze mail negeren.");
        }
        return ['sent' => true];
    }

    public static function reset_confirm(WP_REST_Request $req) {
        $u = check_password_reset_key((string) $req->get_param('key'), (string) $req->get_param('login'));
        if (is_wp_error($u) || SSC_Login::is_staff($u->ID)) return self::err('ssc_reset', 'Deze link werkt niet meer. Vraag een nieuwe aan.', 400);
        $pw = (string) $req->get_param('password');
        if (strlen($pw) < 8) return self::err('ssc_password', 'Kies een wachtwoord van minstens 8 tekens.', 400);
        SSC_Login::mail_proven($u->ID); // de link kwam uit zijn eigen mail
        reset_password($u, $pw);
        self::bump($u->ID);
        return self::session(get_userdata($u->ID));
    }

    public static function logout_all(WP_REST_Request $req) {
        $u = self::customer($req);
        if (is_wp_error($u)) return $u;
        self::bump($u->ID);
        return ['ok' => true];
    }

    // Registreren: een gewone WooCommerce klant, dezelfde die de kassa ziet.

    public static function register(WP_REST_Request $req) {
        $email = self::email($req);
        $first = sanitize_text_field((string) $req->get_param('firstName'));
        $last = sanitize_text_field((string) $req->get_param('lastName'));
        $phone = sanitize_text_field((string) $req->get_param('phone'));
        $pw = (string) $req->get_param('password');
        if (!is_email($email) || $first === '' || $last === '') return self::err('ssc_fields', 'Vul alle velden in.', 400);
        if (strlen($pw) < 8) return self::err('ssc_password', 'Kies een wachtwoord van minstens 8 tekens.', 400);
        if (!self::throttle('register:' . ($_SERVER['REMOTE_ADDR'] ?? ''), 20, 3600)) return self::err('ssc_throttle', 'Te veel pogingen. Probeer het later opnieuw.', 429);
        if (email_exists($email)) return self::err('ssc_exists', 'Er is al een account met dit e-mailadres. Log in of vraag een code aan.', 409);
        $id = wc_create_new_customer($email, '', $pw, ['first_name' => $first, 'last_name' => $last]);
        if (is_wp_error($id)) return self::err('ssc_create', 'Je account kon niet worden aangemaakt. Probeer het opnieuw.', 500);
        $c = new WC_Customer($id);
        $c->set_billing_first_name($first);
        $c->set_billing_last_name($last);
        $c->set_billing_email($email);
        $c->set_billing_phone($phone);
        $c->save();
        // Dit adres is nog niet gecontroleerd. Eerdere gastbestellingen koppelen we pas na een code, zie SSC_Login::mail_proven.
        update_user_meta($id, '_ssc_email_unproven', 1);
        return self::session(get_userdata($id));
    }

    // Mijn account

    public static function me(WP_REST_Request $req) {
        $u = self::customer($req);
        if (is_wp_error($u)) return $u;
        $c = new WC_Customer($u->ID);
        $s = SSC_Store::customer($u->ID);
        return [
            'id' => $u->ID,
            'firstName' => $c->get_first_name() ?: $c->get_billing_first_name(),
            'lastName' => $c->get_last_name() ?: $c->get_billing_last_name(),
            'email' => $c->get_email(),
            'phone' => $s->phone ? SSC_Phone::display($s->phone) : $c->get_billing_phone(),
            'verifiedPhone' => $s->phone ? SSC_Phone::display($s->phone) : null,
            'emailVerified' => (int) $s->email_at > 0,
            'waMarketing' => (int) $s->wa_ok > 0,
            'mailMarketing' => (int) $s->mail_ok > 0,
            'address' => ['street' => $c->get_shipping_address_1() ?: $c->get_billing_address_1(), 'district' => $c->get_shipping_address_2() ?: $c->get_billing_address_2()],
        ];
    }

    public static function me_update(WP_REST_Request $req) {
        $u = self::customer($req);
        if (is_wp_error($u)) return $u;
        // Een bevestigd nummer wijzigt alleen met codes, via /me/phone/start.
        $verified = SSC_Store::customer($u->ID)->phone;
        if ($verified && $req->has_param('phone') && (SSC_Phone::normalize((string) $req->get_param('phone'))['digits'] ?? '') !== $verified) {
            return self::err('ssc_phone_verified', 'Je WhatsApp nummer wijzig je met een code.', 409);
        }
        if ($verified) $req->offsetUnset('phone'); // hetzelfde nummer: billing_phone blijft zoals het is
        SSC_Login::consent($u->ID, (array) $req->get_json_params());
        $c = new WC_Customer($u->ID);
        $map = ['firstName' => ['set_first_name', 'set_billing_first_name'], 'lastName' => ['set_last_name', 'set_billing_last_name'], 'phone' => ['set_billing_phone'], 'street' => ['set_billing_address_1', 'set_shipping_address_1'], 'district' => ['set_billing_address_2', 'set_shipping_address_2']];
        foreach ($map as $param => $setters) {
            if ($req->has_param($param)) foreach ($setters as $s) $c->$s(sanitize_text_field((string) $req->get_param($param)));
        }
        if ($req->has_param('street')) {
            $c->set_billing_city('Paramaribo');
            $c->set_billing_country('SR');
            $c->set_shipping_city('Paramaribo');
            $c->set_shipping_country('SR');
        }
        $c->save();
        return self::me($req);
    }

    /** Gekocht in de winkel. De kassa zet created_via en deze meta op elke bestelling, zie docs/contracts/core.md. */
    public static function is_kassa(WC_Order $o): bool {
        return $o->get_created_via() === 'sleepstore-pos' || (string) $o->get_meta('_sspos_transaction_id') !== '';
    }

    private static function order_view(WC_Order $o): array {
        $view = [
            'id' => $o->get_id(),
            'number' => $o->get_order_number(),
            'status' => $o->get_status(),
            'date' => $o->get_date_created() ? $o->get_date_created()->format('c') : null,
            'total' => $o->get_total(),
            'currency' => $o->get_currency(),
            'paid' => $o->is_paid(),
            'source' => $o->get_meta('_ssh_source') ?: (self::is_kassa($o) ? 'kassa' : 'webshop'),
            'items' => count($o->get_items()),
            'orderKey' => $o->get_order_key(), // voor de link naar het betaalscherm
            'shippingTotal' => (string) ((float) $o->get_shipping_total() + (float) $o->get_shipping_tax()),
            'discount' => (string) ((float) $o->get_discount_total() + (float) $o->get_discount_tax()),
            'amounts' => class_exists('SSC_Rates') ? SSC_Rates::order_amounts($o) : null,
            // Zelfde aanbod als op het betaalscherm, zie docs/contracts/betaalbewijs.md.
            'restore' => $o->has_status('cancelled') && SSC_Store::enabled('annuleren') ? apply_filters('ssc_order_restore', null, $o, SSC_Stock::short($o)) : null,
            'hasInvoice' => function_exists('wcpdf_get_document') && ($doc = wcpdf_get_document('invoice', $o, false)) && $doc->exists(),
        ];
        $view['fulfilment'] = $o->get_meta('_ssh_fulfilment') ?: ($o->has_shipping_method('local_pickup') ? 'pickup' : 'delivery');
        $view['lines'] = array_values(array_map(fn($i) => ['name' => $i->get_name(), 'qty' => $i->get_quantity(), 'total' => (string) ((float) $i->get_total() + (float) $i->get_total_tax()), 'productId' => $i->get_product_id(), 'variationId' => $i->get_variation_id()], $o->get_items()));
        $view['pointsUsed'] = SSC_Store::enabled('punten') ? SSC_Points::used($o->get_id()) : 0;
        return apply_filters('ssc_order_view', $view, $o);
    }

    public static function orders(WP_REST_Request $req) {
        $u = self::customer($req);
        if (is_wp_error($u)) return $u;
        $orders = wc_get_orders(['customer_id' => $u->ID, 'limit' => 50, 'orderby' => 'date', 'order' => 'DESC', 'status' => array_diff(array_keys(wc_get_order_statuses()), ['wc-checkout-draft', 'wc-trash'])]);
        return array_map([self::class, 'order_view'], $orders);
    }

    private static function own_order(WP_REST_Request $req) {
        $u = self::customer($req);
        if (is_wp_error($u)) return $u;
        $o = wc_get_order((int) $req['id']);
        if (!$o || (int) $o->get_customer_id() !== $u->ID) return self::err('ssc_not_found', 'Bestelling niet gevonden.', 404);
        return $o;
    }

    public static function order(WP_REST_Request $req) {
        $o = self::own_order($req);
        return is_wp_error($o) ? $o : self::order_view($o);
    }

    /**
     * Betaald (In behandeling of Afgerond, besluit eigenaar 2 januari 2027): de factuur krijgt meteen zijn nummer en datum, zodat de
     * klant hem in zijn account ziet. Er gaat geen mail en er wordt geen PDF gemaakt. Lukt het niet, dan gaat de betaling gewoon door.
     */
    public static function make_invoice($id, $o = null): void {
        if (!function_exists('wcpdf_get_document')) return;
        try {
            $o = $o instanceof WC_Order ? $o : wc_get_order($id);
            if (!$o instanceof WC_Order || !$o->is_paid()) return;
            SSC_Store::lock("invoice:$id", function () use ($o) {
                // Twee keer tegelijk op betaald: de tweede moet het nummer van de eerste zien. Wel hetzelfde object, want de mails krijgen dat ook.
                $o->read_meta_data(true);
                wcpdf_get_document('invoice', $o, true);
            });
        } catch (Throwable $e) {
            error_log('[sleepstore-core] factuur: ' . get_class($e));
        }
    }

    /** De factuur als PDF van WP Overnight (PDF Invoices & Packing Slips), base64, zodat de site hem kan doorgeven. */
    public static function invoice(WP_REST_Request $req) {
        $o = self::own_order($req);
        if (is_wp_error($o)) return $o;
        if (!function_exists('wcpdf_get_document')) return self::err('ssc_no_pdf', 'Facturen zijn nog niet beschikbaar.', 404);
        $doc = wcpdf_get_document('invoice', $o, false);
        if (!$doc || !$doc->exists()) return self::err('ssc_no_pdf', 'Voor deze bestelling is nog geen factuur.', 404);
        return ['filename' => $doc->get_filename(), 'pdf' => base64_encode($doc->get_pdf())];
    }
}

SleepStore_Core::init();

// Staat de plugin uit, dan mist hij nieuwe nummers: na het aanzetten eerst opnieuw inlezen.
register_deactivation_hook(__FILE__, function () {
    delete_option('ssc_backfill');
    wp_clear_scheduled_hook('ssc_daily');
});
