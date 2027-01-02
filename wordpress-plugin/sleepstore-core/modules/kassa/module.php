<?php
/**
 * Koppeling met de kassa (sleepstore-pos). De kassa meldt zich met zijn eigen WooCommerce sleutel, niet met het geheim van de
 * site. Namen die met wc- beginnen laten WooCommerce die sleutel controleren; daarna is het recht manage_woocommerce nodig.
 *
 *   GET  /wc-sleepstore/v1/rates                       koersen, zelfde als de site
 *   GET  /wc-sleepstore/v1/customer?phone=8123456      klant op bevestigd WhatsApp nummer, met punten
 *   GET  /wc-sleepstore/v1/customers/12/points         saldo
 *   POST /wc-sleepstore/v1/customers/12/points/redeem  {key, employee} geeft een code van 5 dollar
 *   POST /wc-sleepstore/v1/stock-alert                 klant in de winkel wil bericht als iets binnen is
 *   POST /wc-sleepstore/v1/orders/12/hold              bestelling van de site aan de kassa, zie docs/contracts/kassa-bestellingen.md
 *   GET, POST /wc-sleepstore/v1/orders/12/messages     WhatsApp over een bestelling, zie docs/contracts/kassa-berichten.md
 *
 * Bestellingen van de kassa gaan via de plugin SleepStore POS Companion (repo sleepstore-pos). Die code is besloten en staat dus
 * niet in deze openbare repo. Leg je hem bij het installeren als companion.php naast dit bestand, dan neemt deze module de losse
 * plugin over: eerst deze module aan, dan de losse plugin uit. Zonder dat bestand blijft de losse plugin gewoon nodig.
 */

if (!defined('ABSPATH')) exit;
require_once __DIR__ . '/../hulp.php';

final class SSC_Kassa {
    const NS = 'wc-sleepstore/v1';

    private static function route(string $method, string $path, callable $fn): void {
        register_rest_route(self::NS, $path, ['methods' => $method, 'callback' => SleepStore_Core::guarded($fn), 'permission_callback' => fn() => current_user_can('manage_woocommerce')]);
    }

    private static function need(string $module): void {
        if (!SSC_Store::enabled($module)) throw new SSC_Error('ssc_off', 'Dit onderdeel staat uit in SleepStore Core.', 503);
    }

    private static function customer(int $id): WC_Customer {
        $u = get_userdata($id);
        if (!$u) throw new SSC_Error('ssc_not_found', 'Klant niet gevonden.', 404);
        return new WC_Customer($id);
    }

    public static function by_phone(string $raw): array {
        $p = SSC_Phone::normalize($raw);
        if (!$p) throw new SSC_Error('ssc_phone', 'Dit nummer herkennen we niet.', 400);
        $id = SSC_Store::owner($p['digits']);
        if (!$id || !get_userdata($id)) return ['found' => false];
        $c = self::customer($id);
        return ['found' => true, 'id' => $id, 'firstName' => $c->get_first_name() ?: $c->get_billing_first_name(), 'lastName' => $c->get_last_name() ?: $c->get_billing_last_name(), 'phone' => SSC_Phone::display($p['digits']), 'points' => SSC_Store::enabled('punten') ? SSC_Points::balance($id) : null];
    }

    public static function hold(WP_REST_Request $req): array {
        $o = wc_get_order((int) $req['id']);
        if (!$o instanceof WC_Order) throw new SSC_Error('ssc_not_found', 'Deze bestelling bestaat niet.', 404);
        $in = SSC_Module::body($req);
        $staff = SSC_Module::staff_name($in['employee'] ?? '');
        if ($staff === '') throw new SSC_Error('ssc_fields', 'De naam van de medewerker ontbreekt.', 400);
        if (!SSC_Proof::ours($o)) return ['site' => false]; // gewone bestelling: Core doet er vanzelf niets mee
        [$o, $reopened] = SSC_Expire::till($o->get_id(), $staff, ($in['reopen'] ?? false) === true);
        return ['site' => true, 'reopened' => $reopened, 'soldOut' => SSC_Stock::short($o)] + self::view($o);
    }

    private static function view(WC_Order $o): array {
        return apply_filters('ssc_kassa_view', ['proof' => $o->is_paid() ? null : SSC_Proof::summary($o), 'expired' => SSC_Expire::expired($o)], $o);
    }

    /** Extra veld bij één bestelling in de gewone API van WooCommerce, niet in lijsten. Elke keer berekend, dus loopt nooit achter. */
    public static function order_field($res, $o, $req) {
        if (!$req['id']) return $res;
        $data = $res->get_data();
        $data['sleepstore'] = $o->get_meta('_ssh_source') === SSC_Proof::SOURCE ? self::view($o) : null;
        $res->set_data($data);
        return $res;
    }

    public static function routes(): void {
        self::route('GET', '/rates', function () {
            self::need('koersen');
            return SSC_Rates::view();
        });
        self::route('GET', '/customer', fn($req) => self::by_phone((string) $req->get_param('phone')));
        self::route('GET', '/customers/(?P<id>\d+)/points', function ($req) {
            self::need('punten');
            return SSC_Points::balance(self::customer((int) $req['id'])->get_id());
        });
        self::route('POST', '/customers/(?P<id>\d+)/points/redeem', function ($req) {
            self::need('punten');
            return SSC_Points::redeem(self::customer((int) $req['id'])->get_id(), (string) $req->get_param('key'), get_current_user_id(), SSC_Module::staff_name($req->get_param('employee')));
        });
        self::route('POST', '/orders/(?P<id>\d+)/hold', [self::class, 'hold']);
        self::route('GET', '/orders/(?P<id>\d+)/messages', [SSC_Messages::class, 'kassa_view']);
        self::route('POST', '/orders/(?P<id>\d+)/messages', [SSC_Messages::class, 'kassa_send']);
        self::route('POST', '/stock-alert', function ($req) {
            self::need('voorraadmelding');
            return SSC_Alerts::add(array_diff_key(SSC_Module::body($req), ['ip' => 1]), 'kassa');
        });
    }

    private static function companion_active(): bool {
        foreach ((array) get_option('active_plugins', []) as $p) if (basename($p) === 'sleepstore-pos.php') return true;
        return function_exists('sspos_create_order');
    }

    public static function admin(): void {
        $own = in_array('sleepstore-pos/sleepstore-pos.php', (array) get_option('active_plugins', []), true);
        $here = is_file(__DIR__ . '/companion.php');
        echo '<p>' . match (true) {
            $own && $here => 'Bestellingen van de kassa lopen nu via de losse plugin SleepStore POS Companion. Je kunt die uitzetten; deze module neemt het dan meteen over.',
            $own => 'Bestellingen van de kassa lopen via de losse plugin SleepStore POS Companion. Laat die aan staan.',
            $here => 'Bestellingen van de kassa lopen via deze module. De losse plugin SleepStore POS Companion is niet meer nodig.',
            default => 'Let op: de plugin SleepStore POS Companion staat uit. Zet hem aan, anders werkt de beveiliging tegen dubbele bestellingen van de kassa niet.',
        } . '</p>';
    }

    public static function boot(): void {
        add_action('rest_api_init', [self::class, 'routes']);
        add_filter('woocommerce_rest_prepare_shop_order_object', [self::class, 'order_field'], 10, 3);
        // Laatste contact, voor het overzicht. wc-sspos is de losse plugin van de kassa.
        add_filter('rest_post_dispatch', function ($res, $server, $req) {
            if (preg_match('#^/wc-(sleepstore|sspos)/#', $req->get_route()) && $res->get_status() < 400) SSC_Admin::seen('kassa');
            return $res;
        }, 10, 3);
        add_action('plugins_loaded', function () {
            if (self::companion_active() || !is_file(__DIR__ . '/companion.php')) return;
            require_once __DIR__ . '/companion.php';
            // Dezelfde tabel als de losse plugin, dus al gemaakte bestellingen blijven bekend.
            add_action('init', function () {
                if (get_option('ssc_db_kassa') === '1') return;
                sspos_activate();
                update_option('ssc_db_kassa', '1', true);
            }, 6);
        }, 20);
        SSC_Module::section('instellingen', 'Kassa', [self::class, 'admin']);
    }
}

SSC_Module::register('kassa', 'Koppeling met de kassa', [SSC_Kassa::class, 'boot']);
