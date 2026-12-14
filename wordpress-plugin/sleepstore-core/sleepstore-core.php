<?php
/**
 * Plugin Name: SleepStore Core
 * Description: Eigen REST routes voor de headless site sleepstore.sr: klantaccounts (inloggen met wachtwoord of code, registreren, wachtwoord vergeten, Mijn account). Later ook loyalty, WhatsApp en koersen.
 * Version: 0.1.0
 * Requires PHP: 8.1
 * Author: SleepStore N.V.
 *
 * Alleen de site praat met deze routes. Elk verzoek is ondertekend met het gedeelde geheim SLEEPSTORE_CORE_SECRET
 * (wp-config.php), via HMAC SHA256 over tijdstip, methode, pad en body. Zonder geldige handtekening: 401.
 * Klantgegevens gaan nooit naar de browser van een ander: de site vraagt alles op met het klantnummer uit zijn eigen
 * ondertekende sessie, en deze plugin controleert bij elke vraag of de sessieversie nog klopt.
 */

if (!defined('ABSPATH')) exit;

final class SleepStore_Core {
    const NS = 'sleepstore/v1';
    const MAX_SKEW = 300; // seconden
    const CODE_TTL = 900; // 15 minuten
    const CODE_TRIES = 5;

    public static function init(): void {
        add_action('rest_api_init', [self::class, 'routes']);
    }

    private static function secret(): string {
        return defined('SLEEPSTORE_CORE_SECRET') ? (string) SLEEPSTORE_CORE_SECRET : '';
    }

    private static function site_url(): string {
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
        return hash_equals(hash_hmac('sha256', $payload, $secret), $sig);
    }

    public static function routes(): void {
        $r = function (string $path, string $method, callable $cb) {
            register_rest_route(self::NS, $path, ['methods' => $method, 'callback' => $cb, 'permission_callback' => [self::class, 'verify']]);
        };
        $r('/auth/login', 'POST', [self::class, 'login']);
        $r('/auth/code', 'POST', [self::class, 'code_request']);
        $r('/auth/code/verify', 'POST', [self::class, 'code_verify']);
        $r('/auth/reset', 'POST', [self::class, 'reset_request']);
        $r('/auth/reset/confirm', 'POST', [self::class, 'reset_confirm']);
        $r('/auth/logout-all', 'POST', [self::class, 'logout_all']);
        $r('/register', 'POST', [self::class, 'register']);
        $r('/me', 'GET', [self::class, 'me']);
        $r('/me', 'POST', [self::class, 'me_update']);
        $r('/me/orders', 'GET', [self::class, 'orders']);
        $r('/me/orders/(?P<id>\d+)', 'GET', [self::class, 'order']);
        $r('/me/orders/(?P<id>\d+)/invoice', 'GET', [self::class, 'invoice']);
    }

    // Hulpfuncties

    private static function err(string $code, string $message, int $status = 400): WP_Error {
        return new WP_Error($code, $message, ['status' => $status]);
    }

    private static function version(int $user_id): int {
        return (int) get_user_meta($user_id, '_ssc_session_version', true) ?: 1;
    }

    private static function session(WP_User $u): array {
        return ['customerId' => $u->ID, 'sessionVersion' => self::version($u->ID)];
    }

    /** De klant uit de sessie van de site; weigert als de sessieversie niet meer klopt (uitgelogd op alle apparaten). */
    private static function customer(WP_REST_Request $req) {
        $id = (int) $req->get_param('customer');
        $v = (int) $req->get_param('v');
        $u = $id > 0 ? get_userdata($id) : false;
        if (!$u || $v !== self::version($id)) return self::err('ssc_session', 'Sessie verlopen.', 401);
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

    private static function mail(string $to, string $subject, string $text): void {
        $html = '<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#1f1c18">' . wpautop(esc_html($text)) . '</div>';
        wp_mail($to, $subject, $html, ['Content-Type: text/html; charset=UTF-8']);
    }

    // Inloggen

    public static function login(WP_REST_Request $req) {
        $email = self::email($req);
        if (!self::throttle('login:' . $email, 10, 900)) return self::err('ssc_throttle', 'Te veel pogingen. Probeer het over een kwartier opnieuw.', 429);
        $u = get_user_by('email', $email);
        if (!$u || !wp_check_password((string) $req->get_param('password'), $u->user_pass, $u->ID)) {
            return self::err('ssc_credentials', 'Dit e-mailadres of wachtwoord klopt niet.', 401);
        }
        return self::session($u);
    }

    /** Stuurt een code van 6 cijfers. Antwoordt altijd hetzelfde, zodat niemand kan zien welke adressen bestaan. */
    public static function code_request(WP_REST_Request $req) {
        $email = self::email($req);
        if (!is_email($email) || !self::throttle('code:' . $email, 5, 3600)) return ['sent' => true];
        $u = get_user_by('email', $email);
        if ($u) {
            $code = (string) random_int(100000, 999999);
            update_user_meta($u->ID, '_ssc_code', ['hash' => wp_hash_password($code), 'exp' => time() + self::CODE_TTL, 'tries' => 0]);
            self::mail($email, 'Je inlogcode voor SleepStore', "Je inlogcode is: $code\n\nDe code is 15 minuten geldig. Heb je dit niet aangevraagd? Dan kun je deze mail negeren.");
        }
        return ['sent' => true];
    }

    public static function code_verify(WP_REST_Request $req) {
        $u = get_user_by('email', self::email($req));
        $c = $u ? get_user_meta($u->ID, '_ssc_code', true) : null;
        if (!$u || !is_array($c) || $c['exp'] < time() || $c['tries'] >= self::CODE_TRIES) return self::err('ssc_code', 'Deze code klopt niet of is verlopen. Vraag een nieuwe code aan.', 401);
        if (!wp_check_password(preg_replace('/\D/', '', (string) $req->get_param('code')), $c['hash'])) {
            $c['tries']++;
            update_user_meta($u->ID, '_ssc_code', $c);
            return self::err('ssc_code', 'Deze code klopt niet of is verlopen. Vraag een nieuwe code aan.', 401);
        }
        delete_user_meta($u->ID, '_ssc_code');
        return self::session($u);
    }

    // Wachtwoord vergeten: de link gaat naar de site, niet naar het inlogscherm van WordPress.

    public static function reset_request(WP_REST_Request $req) {
        $email = self::email($req);
        if (!is_email($email) || !self::throttle('reset:' . $email, 3, 3600)) return ['sent' => true];
        $u = get_user_by('email', $email);
        if ($u) {
            $key = get_password_reset_key($u);
            if (!is_wp_error($key)) {
                $url = self::site_url() . '/account/wachtwoord?login=' . rawurlencode($u->user_login) . '&key=' . rawurlencode($key);
                self::mail($email, 'Nieuw wachtwoord voor SleepStore', "Klik op deze link om een nieuw wachtwoord te kiezen:\n\n$url\n\nDe link werkt één keer. Heb je dit niet aangevraagd? Dan kun je deze mail negeren.");
            }
        }
        return ['sent' => true];
    }

    public static function reset_confirm(WP_REST_Request $req) {
        $u = check_password_reset_key((string) $req->get_param('key'), (string) $req->get_param('login'));
        if (is_wp_error($u)) return self::err('ssc_reset', 'Deze link werkt niet meer. Vraag een nieuwe aan.', 400);
        $pw = (string) $req->get_param('password');
        if (strlen($pw) < 8) return self::err('ssc_password', 'Kies een wachtwoord van minstens 8 tekens.', 400);
        reset_password($u, $pw);
        update_user_meta($u->ID, '_ssc_session_version', self::version($u->ID) + 1);
        return self::session(get_userdata($u->ID));
    }

    public static function logout_all(WP_REST_Request $req) {
        $u = self::customer($req);
        if (is_wp_error($u)) return $u;
        update_user_meta($u->ID, '_ssc_session_version', self::version($u->ID) + 1);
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
        // Eerdere gastbestellingen met dit adres worden NIET automatisch gekoppeld: dat gebeurt pas na een code (fase 3).
        return self::session(get_userdata($id));
    }

    // Mijn account

    public static function me(WP_REST_Request $req) {
        $u = self::customer($req);
        if (is_wp_error($u)) return $u;
        $c = new WC_Customer($u->ID);
        return [
            'id' => $u->ID,
            'firstName' => $c->get_first_name() ?: $c->get_billing_first_name(),
            'lastName' => $c->get_last_name() ?: $c->get_billing_last_name(),
            'email' => $c->get_email(),
            'phone' => $c->get_billing_phone(),
            'address' => ['street' => $c->get_shipping_address_1() ?: $c->get_billing_address_1(), 'district' => $c->get_shipping_address_2() ?: $c->get_billing_address_2()],
        ];
    }

    public static function me_update(WP_REST_Request $req) {
        $u = self::customer($req);
        if (is_wp_error($u)) return $u;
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

    private static function order_view(WC_Order $o, bool $full = false): array {
        $view = [
            'id' => $o->get_id(),
            'number' => $o->get_order_number(),
            'status' => $o->get_status(),
            'date' => $o->get_date_created() ? $o->get_date_created()->format('c') : null,
            'total' => $o->get_total(),
            'currency' => $o->get_currency(),
            'paid' => $o->is_paid(),
            'source' => $o->get_meta('_ssh_source') ?: ($o->get_meta('_sspos_order') ? 'kassa' : 'webshop'),
            'items' => count($o->get_items()),
        ];
        if ($full) {
            $view['orderKey'] = $o->get_order_key();
            $view['shippingTotal'] = (string) ((float) $o->get_shipping_total() + (float) $o->get_shipping_tax());
            $view['fulfilment'] = $o->get_meta('_ssh_fulfilment') ?: ($o->has_shipping_method('local_pickup') ? 'pickup' : 'delivery');
            $view['lines'] = array_values(array_map(fn($i) => ['name' => $i->get_name(), 'qty' => $i->get_quantity(), 'total' => (string) ((float) $i->get_total() + (float) $i->get_total_tax()), 'productId' => $i->get_product_id(), 'variationId' => $i->get_variation_id()], $o->get_items()));
            $view['hasInvoice'] = function_exists('wcpdf_get_document') && (bool) wcpdf_get_document('invoice', $o, false);
        }
        return $view;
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
        return is_wp_error($o) ? $o : self::order_view($o, true);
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
