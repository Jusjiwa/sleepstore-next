<?php
/**
 * Spaarpunten. Regels van Justin (29 dec 2026): 1 punt per betaalde dollar, 100 punten is een code van 5 dollar, punten zijn
 * 14 dagen na betaling te gebruiken en vervallen 12 maanden na de laatste aankoop, een code is 12 maanden geldig, iedereen
 * begint op nul. Aankopen in de winkel tellen mee als de medewerker de klant koppelt.
 *
 * ssc_points is een grootboek: regels komen er alleen bij, het saldo is de som. Per bestelling rekenen we steeds uit hoeveel
 * punten hij waard hoort te zijn en boeken alleen het verschil. Daardoor maakt het niet uit hoe vaak of in welke volgorde
 * WooCommerce iets meldt: betaald, geannuleerd, deels terugbetaald en later gekoppeld komen allemaal vanzelf goed.
 *
 * Een code is een gewone WooCommerce coupon van 5 dollar, één keer te gebruiken, op de site en aan de kassa. Bewust zonder
 * minimumbedrag, uitgesloten producten of vast mailadres: die voorwaarden kan de kassa niet of anders controleren.
 */

if (!defined('ABSPATH')) exit;
require_once __DIR__ . '/../hulp.php';

final class SSC_Points {
    const COST = 100;             // punten per code
    const VALUE = '5';            // dollar per code
    const WAIT = 14 * DAY_IN_SECONDS;
    const MONTHS = 12;            // punten na de laatste aankoop, codes na aanmaken, en later koppelen van een bestelling
    const SUSPICIOUS = 8;         // zoveel winkelbonnen in 30 dagen op één account valt op

    private static array $dirty = [];

    private static function t(): string {
        return SSC_Store::t('points');
    }

    private static function cents($v): int {
        return (int) round((float) $v * 100);
    }

    /** Alles wat punten boekt gaat achter elkaar. Zo kan een saldo nooit twee keer worden uitgegeven. */
    private static function locked(callable $fn) {
        return SSC_Store::lock('points', $fn);
    }

    private static function add(array $r): bool {
        return (bool) SSC_Store::run('INSERT IGNORE INTO ' . self::t() . ' (user_id, order_id, type, points, unique_key, coupon, note, staff_id, available_at, created) VALUES (%d,%d,%s,%d,%s,%s,%s,%d,%d,%d)',
            $r['user_id'], $r['order_id'] ?? 0, $r['type'], $r['points'], $r['key'], $r['coupon'] ?? '', $r['note'] ?? '', $r['staff_id'] ?? 0, $r['available_at'] ?? time(), time());
    }

    // Verdienen

    /**
     * Hoeveel punten deze bestelling nu waard is: betaalde producten inclusief belasting, na korting en min wat is
     * terugbetaald. Verzendkosten en andere kosten tellen niet mee. Naar beneden afgerond.
     */
    public static function worth(WC_Order $o): int {
        $paid = $o->get_date_paid();
        if (!$paid || !$o->has_status(['processing', 'completed']) || $o->get_currency() !== 'USD') return 0;
        if ($paid->getTimestamp() < (int) get_option('ssc_points_start')) return 0;
        $goods = 0;
        foreach ($o->get_items() as $i) $goods += self::cents((float) $i->get_total() + (float) $i->get_total_tax());
        $back = 0;
        foreach ($o->get_refunds() as $r) {
            $other = self::cents(abs((float) $r->get_shipping_total()) + abs((float) $r->get_shipping_tax()));
            foreach ($r->get_items('fee') as $f) $other += self::cents(abs((float) $f->get_total()) + abs((float) $f->get_total_tax()));
            // Een bedrag zonder omschrijving gaat van de producten af.
            $back += max(0, self::cents($r->get_amount()) - $other);
        }
        return intdiv(max(0, $goods - $back), 100);
    }

    /** Medewerkers sparen niet: die zouden zichzelf aan elke bon kunnen koppelen. */
    private static function may_earn(int $user_id): bool {
        return $user_id > 0 && get_userdata($user_id) && !SSC_Login::is_staff($user_id);
    }

    /** Brengt de geboekte punten van een bestelling gelijk aan wat hij waard is. Zo vaak te herhalen als je wilt. */
    public static function sync(int $order_id): void {
        self::locked(function () use ($order_id) {
            global $wpdb;
            clean_post_cache($order_id);
            $o = wc_get_order($order_id);
            $o = $o instanceof WC_Order ? $o : null;
            $row = $wpdb->get_row($wpdb->prepare('SELECT COUNT(*) n, COALESCE(SUM(points),0) booked, MIN(user_id) user_id, MIN(available_at) available_at FROM ' . self::t() . " WHERE order_id=%d AND type IN ('earned','correction')", $order_id));
            // Eén bestelling hoort bij hooguit één account: de eerste boeking legt dat vast.
            $user = $row->n ? (int) $row->user_id : ($o ? (int) $o->get_customer_id() : 0);
            // Losgemaakt van een account (klant 0) en nu weer gekoppeld: de punten gaan mee.
            if ($row->n && !$user && $o && self::may_earn((int) $o->get_customer_id())) {
                $user = (int) $o->get_customer_id();
                self::reassign($order_id, $user);
            }
            $worth = $o ? self::worth($o) : 0;
            $first = !$row->n;
            if ($first && ($worth === 0 || !self::may_earn($user) || $o->get_date_paid()->getTimestamp() < strtotime('-' . self::MONTHS . ' months'))) $worth = 0;
            $diff = $worth - (int) $row->booked;
            if ($diff !== 0) {
                self::add([
                    'user_id' => $user, 'order_id' => $order_id, 'type' => $first ? 'earned' : 'correction', 'points' => $diff,
                    'key' => "o$order_id:{$row->n}", 'note' => $o ? $o->get_order_number() : '',
                    // Een correctie telt mee vanaf hetzelfde moment als de punten waar hij bij hoort.
                    'available_at' => $first ? $o->get_date_paid()->getTimestamp() + self::WAIT : (int) $row->available_at,
                ]);
            }
            if ($o) self::give_back($o);
        });
    }

    private static function reassign(int $order_id, int $to): void {
        SSC_Store::run('UPDATE ' . self::t() . " SET user_id=%d WHERE order_id=%d AND type IN ('earned','correction')", $to, $order_id);
    }

    /**
     * De winkel koppelt een bestelling aan een ander account ($to = 0: aan geen account). De punten van die bestelling gaan
     * mee. Weigert als ze al zijn gebruikt: anders komt het oude account onder nul.
     */
    public static function move(int $order_id, int $to): void {
        self::locked(function () use ($order_id, $to) {
            global $wpdb;
            $r = $wpdb->get_row($wpdb->prepare('SELECT COUNT(*) n, COALESCE(SUM(points),0) points, MIN(user_id) user_id FROM ' . self::t() . " WHERE order_id=%d AND type IN ('earned','correction')", $order_id));
            $from = (int) $r->user_id;
            if (!$r->n || $from === $to) return;
            if ($from && self::sums($from)['total'] < (int) $r->points) throw new SSC_Error('ssc_points', "De punten van bestelling $order_id zijn al gebruikt of vervallen. Pas eerst de punten van de oude klant aan.", 409);
            self::reassign($order_id, $to);
        });
    }

    /** Alles van het ene account naar het andere, bij samenvoegen. */
    public static function merge(int $from, int $to): void {
        self::locked(fn() => SSC_Store::run('UPDATE ' . self::t() . ' SET user_id=%d WHERE user_id=%d', $to, $from));
    }

    /** Hele bestelling terugbetaald: de punten van de gebruikte code komen terug en de code vervalt. Bij annuleren geeft WooCommerce de code zelf weer vrij. */
    private static function give_back(WC_Order $o): void {
        if (!$o->has_status('refunded') && !($o->get_refunds() && self::cents($o->get_total_refunded()) >= self::cents($o->get_total()))) return;
        global $wpdb;
        foreach ($o->get_coupon_codes() as $code) {
            $r = $wpdb->get_row($wpdb->prepare('SELECT * FROM ' . self::t() . " WHERE type='redeemed' AND coupon=%s", $code));
            if (!$r || !self::add(['user_id' => $r->user_id, 'order_id' => $o->get_id(), 'type' => 'returned', 'points' => -$r->points, 'key' => "b:{$r->id}", 'coupon' => $r->coupon])) continue;
            $c = new WC_Coupon($code);
            if ($c->get_id()) {
                $c->set_date_expires(time() - DAY_IN_SECONDS);
                $c->save();
            }
        }
    }

    /** Onthouden en aan het eind van het verzoek boeken: één opslag geeft vaak meerdere meldingen. */
    public static function touch($order_id): void {
        if ((int) $order_id) self::$dirty[(int) $order_id] = true;
    }

    public static function flush(): void {
        $ids = array_keys(self::$dirty);
        self::$dirty = [];
        foreach ($ids as $id) {
            try {
                self::sync($id);
            } catch (Throwable $e) {
                // Een bestelling opslaan mag nooit mislukken door punten; later opnieuw, en 's nachts kijkt daily() nog eens.
                error_log('[sleepstore-core] punten: ' . get_class($e));
                if (function_exists('as_schedule_single_action')) as_schedule_single_action(time() + 300, 'ssc_points_sync', [$id], 'sleepstore-core');
            }
        }
    }

    public static function daily(): void {
        global $wpdb;
        // Vangnet: alles wat de laatste drie dagen is gewijzigd nog eens langs de regels. Dubbel boeken kan niet.
        $page = 1;
        do {
            $ids = wc_get_orders(['type' => 'shop_order', 'date_modified' => '>' . (time() - 3 * DAY_IN_SECONDS), 'limit' => 200, 'paged' => $page++, 'return' => 'ids', 'orderby' => 'ID', 'order' => 'ASC']);
            foreach ($ids as $id) self::sync((int) $id);
        } while (count($ids) === 200);
        // Vervallen: twaalf maanden na de laatste betaalde aankoop.
        $users = $wpdb->get_col('SELECT user_id FROM ' . self::t() . ' WHERE user_id>0 GROUP BY user_id HAVING SUM(points)>0');
        foreach ($users as $user) {
            self::locked(function () use ($user) {
                $s = self::sums((int) $user);
                if ($s['total'] > 0 && $s['expires'] < time()) {
                    self::add(['user_id' => (int) $user, 'type' => 'expired', 'points' => -$s['total'], 'key' => 'e:' . $user . ':' . gmdate('Ymd')]);
                }
            });
        }
    }

    // Saldo en inwisselen

    /** total = alles, available = nu te gebruiken, pending = nog in de wachttijd, expires = wanneer alles vervalt. */
    public static function sums(int $user_id): array {
        global $wpdb;
        $r = $wpdb->get_row($wpdb->prepare('SELECT COALESCE(SUM(points),0) total, COALESCE(SUM(IF(available_at<=%d,points,0)),0) ready,
            COALESCE(MAX(IF(type=\'earned\',available_at-%d,IF(type=\'manual\' AND points>0,created,0))),0) last,
            MIN(IF(points>0 AND available_at>%d,available_at,NULL)) next FROM ' . self::t() . ' WHERE user_id=%d', time(), self::WAIT, time(), $user_id));
        $total = (int) $r->total;
        $available = max(0, min($total, (int) $r->ready));
        return ['total' => $total, 'available' => $available, 'pending' => max(0, $total - $available), 'next' => (int) $r->next, 'expires' => $r->last ? (int) strtotime('+' . self::MONTHS . ' months', (int) $r->last) : 0];
    }

    private static function new_code(): string {
        // Kleine letters, want zo bewaart WooCommerce codes. Zonder tekens die op elkaar lijken; 12 tekens is niet te raden.
        $abc = 'abcdefghjkmnpqrstuvwxyz23456789';
        $s = '';
        for ($i = 0; $i < 12; $i++) $s .= ($i && $i % 4 === 0 ? '-' : '') . $abc[random_int(0, strlen($abc) - 1)];
        return "ss-$s";
    }

    /** De coupon bij een ingewisselde regel. Maakt hem alsnog als het verzoek na het boeken was afgebroken. */
    private static function coupon(object $r): array {
        $c = new WC_Coupon($r->coupon);
        if (!$c->get_id()) {
            $c = new WC_Coupon();
            $c->set_code($r->coupon);
            $c->set_discount_type('fixed_cart');
            $c->set_amount(self::VALUE);
            $c->set_usage_limit(1);
            $c->set_date_expires(strtotime('+' . self::MONTHS . ' months', (int) $r->created));
            $c->set_description('Spaarpunten van klant ' . $r->user_id);
            $c->update_meta_data('_ssc_points', (int) $r->id);
            $c->save();
        }
        $exp = $c->get_date_expires();
        return ['code' => strtoupper($r->coupon), 'amount' => (float) $c->get_amount(), 'used' => $c->get_usage_count() > 0, 'expires' => $exp ? $exp->getTimestamp() : 0];
    }

    /** Wisselt 100 punten in. Dezelfde $key geeft altijd dezelfde code terug, dus dubbel klikken of opnieuw proberen kan geen kwaad. */
    public static function redeem(int $user_id, string $key, int $staff = 0): array {
        if (!preg_match('/^[A-Za-z0-9-]{16,64}$/D', $key)) throw new SSC_Error('ssc_key', 'Ongeldig verzoek.', 400);
        return self::locked(function () use ($user_id, $key, $staff) {
            global $wpdb;
            $k = "r:$user_id:" . substr(hash('sha256', $key), 0, 40);
            $find = fn() => $wpdb->get_row($wpdb->prepare('SELECT * FROM ' . self::t() . ' WHERE unique_key=%s', $k));
            if (!($row = $find())) {
                if (self::sums($user_id)['available'] < self::COST) throw new SSC_Error('ssc_points', 'Je hebt nog niet genoeg punten om in te wisselen.', 409);
                self::add(['user_id' => $user_id, 'type' => 'redeemed', 'points' => -self::COST, 'key' => $k, 'coupon' => self::new_code(), 'staff_id' => $staff]);
                $row = $find();
            }
            return self::coupon($row) + self::balance($user_id);
        });
    }

    public static function balance(int $user_id): array {
        $s = self::sums($user_id);
        return ['total' => $s['total'], 'available' => $s['available'], 'pending' => $s['pending'], 'nextAt' => $s['next'], 'expiresAt' => $s['total'] > 0 ? $s['expires'] : 0, 'cost' => self::COST, 'value' => (float) self::VALUE];
    }

    public static function overview(int $user_id): array {
        global $wpdb;
        $rows = $wpdb->get_results($wpdb->prepare('SELECT * FROM ' . self::t() . ' WHERE user_id=%d ORDER BY id DESC LIMIT 100', $user_id));
        $codes = $wpdb->get_results($wpdb->prepare('SELECT * FROM ' . self::t() . " WHERE user_id=%d AND type='redeemed' AND created>%d ORDER BY id DESC", $user_id, strtotime('-' . self::MONTHS . ' months')));
        return self::balance($user_id) + [
            'coupons' => array_map([self::class, 'coupon'], $codes),
            'history' => array_map(fn($r) => ['type' => $r->type, 'points' => (int) $r->points, 'order' => in_array($r->type, ['earned', 'correction'], true) ? $r->note : '', 'date' => (int) $r->created, 'availableAt' => (int) $r->available_at], $rows),
        ];
    }

    // Beheer

    private static function find_user(string $q): int {
        if (ctype_digit($q) && strlen($q) < 7 && get_userdata((int) $q)) return (int) $q;
        if (is_email($q) && ($u = get_user_by('email', $q))) return $u->ID;
        $p = SSC_Phone::normalize($q);
        return $p ? SSC_Store::owner($p['digits']) : 0;
    }

    public static function manual(string $who, int $points, string $note, int $staff, string $key = ''): string {
        $user = self::find_user($who);
        if (!$user) throw new SSC_Error('ssc_user', 'Deze klant is niet gevonden.', 404);
        if ($points === 0 || abs($points) > 10000) throw new SSC_Error('ssc_points', 'Vul een aantal punten in, hooguit 10.000.', 400);
        if (mb_strlen($note) < 3) throw new SSC_Error('ssc_note', 'Schrijf kort op waarom.', 400);
        // Een vaste sleutel per formulier: twee keer klikken boekt één keer.
        $key = 'm:' . (preg_match('/^[0-9a-f-]{36}$/D', $key) ? $key : wp_generate_uuid4());
        return self::locked(function () use ($user, $points, $note, $staff, $key) {
            global $wpdb;
            if ($wpdb->get_var($wpdb->prepare('SELECT id FROM ' . self::t() . ' WHERE unique_key=%s', $key))) return 'Deze punten waren al geboekt.';
            $total = self::sums($user)['total'];
            if ($points < 0 && $total + $points < 0) throw new SSC_Error('ssc_points', "Deze klant heeft $total punten. Je kunt er niet meer afhalen dan dat.", 409);
            self::add(['user_id' => $user, 'type' => 'manual', 'points' => $points, 'key' => $key, 'note' => SSC_Store::$via . $note, 'staff_id' => $staff]);
            return ($points > 0 ? "$points punten erbij" : abs($points) . ' punten eraf') . '. Nieuw saldo: ' . ($total + $points) . '.';
        });
    }

    /** Alle regels van een klant, of met 0 de laatste van iedereen. */
    public static function ledger(int $user): void {
        global $wpdb;
        $rows = $wpdb->get_results($user ? $wpdb->prepare('SELECT * FROM ' . self::t() . ' WHERE user_id=%d ORDER BY id DESC LIMIT 200', $user) : 'SELECT * FROM ' . self::t() . ' WHERE user_id>0 ORDER BY id DESC LIMIT 30');
        $names = ['earned' => 'verdiend', 'correction' => 'correctie bestelling', 'redeemed' => 'ingewisseld', 'returned' => 'terug na terugbetaling', 'expired' => 'vervallen', 'manual' => 'met de hand'];
        $who = fn($l) => $user ? [] : [SSC_Store::enabled('klanten') ? SSC_Help::customer_link((int) $l->user_id) : (get_userdata((int) $l->user_id)->display_name ?? $l->user_id)];
        SSC_Module::table(['Wanneer', ...($user ? [] : ['Klant']), 'Wat', 'Punten', 'Te gebruiken vanaf', 'Reden of bestelling', 'Medewerker'], array_map(fn($l) => [SSC_Module::date((int) $l->created), ...$who($l), $names[$l->type] ?? $l->type, sprintf('%+d', $l->points), SSC_Module::date((int) $l->available_at), trim(($l->order_id ? "#{$l->order_id} " : '') . "{$l->note} {$l->coupon}"), $l->staff_id ? (get_userdata((int) $l->staff_id)->display_name ?? '') : ''], $rows));
    }

    public static function admin(): void {
        global $wpdb;
        $r = $wpdb->get_row('SELECT COUNT(DISTINCT user_id) klanten, COALESCE(SUM(points),0) open, COALESCE(SUM(IF(points>0 AND type<>\'returned\',points,0)),0) verdiend, SUM(type=\'redeemed\') codes FROM ' . self::t() . ' WHERE user_id>0');
        echo '<p>Sinds ' . esc_html(SSC_Module::date((int) get_option('ssc_points_start'))) . '.</p><dl class="ssc-cijfers">';
        foreach (['Klanten' => $r->klanten, 'Punten verdiend' => $r->verdiend, 'Codes gemaakt' => (int) $r->codes, 'Punten open' => $r->open] as $k => $v) echo '<div><dt>' . $k . '</dt><dd>' . esc_html(number_format((float) $v, 0, ',', '.')) . '</dd></div>';
        echo '</dl>';
        if (SSC_Store::enabled('klanten')) {
            SSC_Module::split('Punten van een klant bekijken of aanpassen');
            SSC_Help::searchbox('');
        } else {
            echo SSC_Module::form('points_manual', '<input type="hidden" name="key" value="' . esc_attr(wp_generate_uuid4()) . '"><label>Klant (nummer, mail of klantnummer) <input type="text" name="who" required></label><label>Punten, met een min ervoor om af te halen <input name="points" type="number" required></label><label>Reden <input type="text" name="note" required></label>', 'Boeken', true);
        }
        SSC_Module::split('Laatste boekingen');
        self::ledger(0);
        $odd = $wpdb->get_results($wpdb->prepare('SELECT user_id, COUNT(*) n FROM ' . self::t() . " WHERE type='earned' AND created>%d GROUP BY user_id HAVING n>=%d ORDER BY n DESC LIMIT 20", time() - 30 * DAY_IN_SECONDS, self::SUSPICIOUS));
        if ($odd) {
            SSC_Module::split('Opvallend veel bestellingen in 30 dagen');
            SSC_Module::table(['Klant', 'Bestellingen'], array_map(fn($l) => [(get_userdata((int) $l->user_id)->display_name ?? 'onbekend') . " ({$l->user_id})", $l->n], $odd));
        }
    }

    public static function boot(): void {
        SSC_Module::tables('points', '1', function ($c) {
            add_option('ssc_points_start', time(), '', true); // iedereen begint op nul
            return ['points' => 'CREATE TABLE ' . self::t() . " (
                id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
                user_id bigint(20) unsigned NOT NULL,
                order_id bigint(20) unsigned NOT NULL DEFAULT 0,
                type varchar(10) NOT NULL,
                points int(11) NOT NULL,
                unique_key varchar(80) NOT NULL,
                coupon varchar(40) NOT NULL DEFAULT '',
                note varchar(190) NOT NULL DEFAULT '',
                staff_id bigint(20) unsigned NOT NULL DEFAULT 0,
                available_at bigint(20) unsigned NOT NULL,
                created bigint(20) unsigned NOT NULL,
                PRIMARY KEY  (id),
                UNIQUE KEY unique_key (unique_key),
                KEY user_id (user_id),
                KEY order_id (order_id),
                KEY coupon (coupon)
            ) $c;"];
        });
        foreach (['woocommerce_new_order', 'woocommerce_update_order', 'woocommerce_order_refunded', 'woocommerce_trash_order', 'woocommerce_untrash_order', 'woocommerce_delete_order'] as $h) add_action($h, [self::class, 'touch']);
        add_action('woocommerce_refund_deleted', fn($refund, $order) => self::touch($order), 10, 2);
        add_action('shutdown', [self::class, 'flush'], 5);
        add_action('ssc_points_sync', [self::class, 'sync']);
        add_action('ssc_daily', [self::class, 'daily']);
        SSC_Module::route('GET', '/me/points', fn($req) => self::overview(SleepStore_Core::require_customer($req)->ID));
        SSC_Module::route('POST', '/me/points/redeem', fn($req) => self::redeem(SleepStore_Core::require_customer($req)->ID, (string) $req->get_param('key')));
        SSC_Module::section('punten', '', [self::class, 'admin']);
        SSC_Module::action('points_manual', fn(array $p) => self::manual(SSC_Module::text($p['who'] ?? '', 100), (int) ($p['points'] ?? 0), SSC_Module::text($p['note'] ?? '', 190), get_current_user_id(), SSC_Module::text($p['key'] ?? '', 36)));
    }
}

SSC_Module::register('punten', 'Spaarpunten', [SSC_Points::class, 'boot']);
