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
 * Inwisselen kan op twee manieren:
 * - Bij afrekenen op de site, zonder code. De site stuurt _ssc_points_use mee met de bestelling; wij reserveren de punten, zetten
 *   er één coupon 'spaarpunten' op die alleen in dat verzoek bestaat, en houden daarna bij of de bestelling nog geldig is.
 * - In de winkel met een code: een gewone WooCommerce coupon van 5 dollar, één keer te gebruiken. Bewust zonder minimumbedrag,
 *   uitgesloten producten of vast mailadres: die voorwaarden kan de kassa niet of anders controleren. Online werkt hij niet.
 */

if (!defined('ABSPATH')) exit;
require_once __DIR__ . '/../hulp.php';

final class SSC_Points {
    const COST = 100;             // punten per code
    const VALUE = '5';            // dollar per code
    const WAIT = 14 * DAY_IN_SECONDS;
    const MONTHS = 12;            // punten na de laatste aankoop, codes na aanmaken, en later koppelen van een bestelling
    const HOLD = 900;             // zo lang mag een reservering zonder bestelling blijven staan
    const SUSPICIOUS = 8;         // zoveel winkelbonnen in 30 dagen op één account valt op

    const ONLINE = 'spaarpunten'; // naam van de korting op een bestelling van de site
    const INACTIVE = ['cancelled', 'failed', 'refunded', 'trash', 'checkout-draft', 'auto-draft'];

    private static array $dirty = [];
    private static array $slots = []; // codes die dit verzoek vasthoudt
    private static ?array $use = null; // ['key' => reservering, 'points' => aantal] zolang de site een bestelling maakt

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
        if (self::unconfirmed($o) && !self::shop_on()) return 0;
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

    /** Winkelaankoop die vanzelf bij het account kwam. Of die ook punten geeft, is één keuze op de tab. */
    private static function unconfirmed(WC_Order $o): bool {
        return !$o->get_meta('_ssh_source') && SleepStore_Core::is_kassa($o) && in_array($o->get_meta('_ssc_linked'), ['auto', 'phone', 'mail', 'order'], true);
    }

    /** Standaard aan. Besluit eigenaar, 2 januari 2027: ook een aankoop die vanzelf is gekoppeld, spaart. */
    private static function shop_on(): bool {
        return get_option('ssc_points_shop') !== 'no';
    }

    public static function set_shop(bool $on): string {
        update_option('ssc_points_shop', $on ? 'yes' : 'no');
        $ids = wc_get_orders(['type' => 'shop_order', 'meta_key' => '_ssc_linked', 'date_created' => '>' . strtotime('-' . self::MONTHS . ' months'), 'limit' => -1, 'return' => 'ids']);
        foreach ($ids as $id) self::touch($id);
        return $on ? 'Winkelaankopen die vanzelf zijn gekoppeld, sparen nu ook punten.' : 'Winkelaankopen sparen alleen als de medewerker de klant aan de bon zet.';
    }

    /** Medewerkers sparen niet: die zouden zichzelf aan elke bon kunnen koppelen. */
    private static function may_earn(int $user_id): bool {
        return $user_id > 0 && get_userdata($user_id) && !SSC_Login::is_staff($user_id);
    }

    /** Brengt de geboekte punten van een bestelling gelijk aan wat hij waard is. Zo vaak te herhalen als je wilt. */
    public static function sync(int $order_id): void {
        self::locked(function () use ($order_id) {
            global $wpdb;
            $o = SSC_Store::fresh_order($order_id);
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
            self::settle($order_id, $o);
            if ($o) self::give_back($o);
        });
    }

    private static function all_refunded(WC_Order $o): bool {
        return $o->has_status('refunded') || ($o->get_refunds() && self::cents($o->get_total_refunded()) >= self::cents($o->get_total()));
    }

    // Gebruiken bij een bestelling

    /**
     * Houdt de gebruikte punten gelijk met de bestelling: geldig en met de korting erop kost punten, anders niets. Geannuleerd,
     * mislukt, weggegooid of alles terug geeft ze dus terug, en weer actief maken schrijft ze opnieuw af (desnoods onder nul).
     * Een deel terugbetalen verandert niets. Geldt ook voor een winkelcode die al was teruggezet toen de kassa hem net gebruikte.
     */
    private static function settle(int $order_id, ?WC_Order $o): void {
        global $wpdb;
        $codes = $o && !$o->has_status(self::INACTIVE) && !self::all_refunded($o) ? array_map('wc_strtolower', $o->get_coupon_codes()) : [];
        $spent = [];
        foreach ($wpdb->get_results($wpdb->prepare('SELECT * FROM ' . self::t() . ' WHERE order_id=%d AND unique_key LIKE %s ORDER BY id', $order_id, "s$order_id:%")) as $r) $spent[$r->coupon][] = $r;
        foreach ($codes as $code) {
            if (isset($spent[$code]) || !str_starts_with($code, 'ss-')) continue;
            $back = $wpdb->get_row($wpdb->prepare('SELECT r.* FROM ' . self::t() . ' r JOIN ' . self::t() . " w ON w.unique_key=CONCAT('w:', r.id) WHERE r.type='redeemed' AND r.coupon=%s", $code));
            if ($back) $spent[$code] = [(object) ['user_id' => $back->user_id, 'points' => $back->points, 'new' => true]];
        }
        foreach ($spent as $code => $rows) {
            $user = (int) $rows[0]->user_id;
            $cost = (int) $rows[0]->points;
            $booked = isset($rows[0]->new) ? 0 : array_sum(array_map(fn($r) => (int) $r->points, $rows));
            $diff = (in_array((string) $code, $codes, true) ? $cost : 0) - $booked;
            if ($diff === 0) continue;
            if ($diff < 0) self::take_back($user, -$diff);
            self::add(['user_id' => $user, 'order_id' => $order_id, 'type' => $diff < 0 ? 'spent' : 'returned', 'points' => $diff, 'key' => "s$order_id:$code:" . (isset($rows[0]->new) ? 0 : count($rows)), 'coupon' => $code, 'note' => $o ? $o->get_order_number() : $rows[0]->note ?? '']);
        }
    }

    /** Winkelcodes die nog te gebruiken zijn: regels uit het grootboek, oudste eerst. */
    private static function open_codes(int $user_id): array {
        global $wpdb;
        $rows = $wpdb->get_results($wpdb->prepare('SELECT r.* FROM ' . self::t() . ' r LEFT JOIN ' . self::t() . " w ON w.unique_key IN (CONCAT('w:', r.id), CONCAT('b:', r.id)) WHERE r.user_id=%d AND r.type='redeemed' AND r.created>%d AND w.id IS NULL ORDER BY r.id", $user_id, strtotime('-' . self::MONTHS . ' months')));
        return array_values(array_filter($rows, fn($r) => self::coupon($r)['status'] === 'open'));
    }

    /** Zet ongebruikte winkelcodes terug naar punten tot er $need te gebruiken zijn. Alleen binnen het slot. */
    private static function take_back(int $user_id, int $need): void {
        if (self::sums($user_id)['available'] >= $need) return;
        foreach (self::open_codes($user_id) as $r) {
            $c = new WC_Coupon($r->coupon);
            $c->set_date_expires(time() - DAY_IN_SECONDS);
            $c->save();
            self::add(['user_id' => $user_id, 'type' => 'returned', 'points' => -$r->points, 'key' => "w:{$r->id}", 'coupon' => $r->coupon]);
            if (self::sums($user_id)['available'] >= $need) return;
        }
    }

    /** Hoeveel punten deze klant bij afrekenen kan gebruiken, in hele stappen. Ongebruikte winkelcodes tellen mee. */
    public static function usable(int $user_id): int {
        if (!self::may_earn($user_id)) return 0;
        $s = self::sums($user_id);
        $codes = count(self::open_codes($user_id)) * self::COST;
        return intdiv(max(0, min($s['total'], $s['ready']) + $codes), self::COST) * self::COST;
    }

    /** Hoeveel punten er nu op deze bestelling zijn gebruikt, zonder winkelcodes. */
    public static function used(int $order_id): int {
        global $wpdb;
        return -(int) $wpdb->get_var($wpdb->prepare('SELECT COALESCE(SUM(points),0) FROM ' . self::t() . ' WHERE order_id=%d AND coupon=%s', $order_id, self::ONLINE));
    }

    /** Kan deze geannuleerde bestelling weer actief worden? Nee als de klant de punten ervan intussen gebruikte. */
    public static function can_restore(WC_Order $o): bool {
        global $wpdb;
        $first = $wpdb->get_row($wpdb->prepare('SELECT user_id, points FROM ' . self::t() . ' WHERE order_id=%d AND coupon=%s ORDER BY id LIMIT 1', $o->get_id(), self::ONLINE));
        return !$first || self::used($o->get_id()) > 0 || self::usable((int) $first->user_id) >= -$first->points;
    }

    /** Waar de korting op slaat: de producten, zoals WooCommerce een vaste korting verdeelt. */
    private static function goods(WC_Order $o): int {
        $sum = 0;
        foreach ($o->get_items() as $i) {
            $p = $i->get_product();
            $sum += self::cents($p && wc_prices_include_tax() ? wc_get_price_including_tax($p, ['qty' => $i->get_quantity()]) : $i->get_total());
        }
        return $sum;
    }

    /** De site plaatst een bestelling met punten. Eerst reserveren; zonder reservering komt er geen bestelling. */
    public static function reserve($order, $req, $creating) {
        if (!$creating) return self::keep($order, $req);
        if (!$order instanceof WC_Order || (string) $order->get_meta('_ssc_points_use') === '') return $order;
        self::release();
        $want = (string) $order->get_meta('_ssc_points_use');
        $user = (int) $order->get_customer_id();
        try {
            if (!$user || !preg_match('/^[1-9]\d{0,5}$/D', $want) || (int) $want % self::COST || !empty($req['coupon_lines'])) throw new SSC_Error('ssc_points_order', 'Deze punten kunnen niet worden gebruikt.', 400);
            $want = (int) $want;
            $max = intdiv(max(0, self::goods($order) - 1), self::cents(self::VALUE)) * self::COST;
            if ($want > $max) throw new SSC_Error('ssc_points_max', 'Je kunt bij deze bestelling niet zoveel punten gebruiken.', 409, ['max' => $max]);
            // Zelfde poging, zelfde sleutel: stopte de server halverwege, dan blijven de punten niet hangen.
            $key = 'u:' . substr(hash('sha256', (string) ($order->get_meta('_ssh_checkout_id') ?: wp_generate_uuid4())), 0, 40);
            self::locked(function () use ($user, $want, $key) {
                SSC_Store::run('DELETE FROM ' . self::t() . " WHERE order_id=0 AND type='spent' AND (unique_key=%s OR (user_id=%d AND created<%d))", $key, $user, time() - self::HOLD);
                $usable = self::usable($user);
                if ($usable < $want) throw new SSC_Error('ssc_points', 'Je hebt niet genoeg punten meer.', 409, ['usable' => $usable]);
                self::take_back($user, $want);
                if (!self::add(['user_id' => $user, 'type' => 'spent', 'points' => -$want, 'key' => $key, 'coupon' => self::ONLINE])) throw new SSC_Error('ssc_busy', 'Het is even druk. Probeer het zo opnieuw.', 503);
            });
            self::$use = ['key' => $key, 'points' => $want, 'request' => $req];
            $req['coupon_lines'] = [['code' => self::ONLINE]];
            return $order;
        } catch (SSC_Error $e) {
            return $e->rest();
        }
    }

    /**
     * De kassa rekent een bestelling van de site af en vervangt de regels. Stuurt hij de korting 'spaarpunten' weer mee, dan blijft
     * die staan voor de punten die al waren afgeschreven. Laat hij hem weg, dan geeft settle() de punten terug.
     */
    private static function keep($order, $req) {
        if (!$order instanceof WC_Order || !in_array(self::ONLINE, array_map(fn($l) => wc_strtolower((string) ($l['code'] ?? '')), (array) $req['coupon_lines']), true)) return $order;
        $used = self::used($order->get_id());
        if ($used > 0) self::$use = ['key' => '', 'points' => $used, 'request' => $req];
        return $order;
    }

    /** Zodra de bestelling een nummer heeft, hoort de reservering daarbij. Vanaf hier regelt settle() alles. */
    public static function attach($order_id, $order = null): void {
        if (!self::$use || empty(self::$use['key'])) return;
        $o = $order instanceof WC_Order ? $order : wc_get_order($order_id);
        try {
            $n = SSC_Store::run('UPDATE ' . self::t() . ' SET order_id=%d, unique_key=%s, note=%s WHERE unique_key=%s AND order_id=0', $order_id, "s$order_id:" . self::ONLINE . ':0', $o ? $o->get_order_number() : '', self::$use['key']);
        } catch (SSC_Error $e) {
            $n = 0;
        }
        // Zonder boeking geen korting: WooCommerce kent de code dan niet en weigert de bestelling.
        if ($n) self::$use['key'] = '';
        else self::release();
    }

    /** Einde van het verzoek. Kwam er geen bestelling, dan is de reservering nooit iets geweest. */
    private static function release(): void {
        if (self::$use && self::$use['key']) {
            try {
                SSC_Store::run('DELETE FROM ' . self::t() . ' WHERE unique_key=%s AND order_id=0', self::$use['key']);
            } catch (SSC_Error $e) { /* vervalt na een kwartier vanzelf */ }
        }
        self::$use = null;
    }

    /** De korting bestaat alleen in het verzoek dat de punten reserveerde. Daarbuiten is 'spaarpunten' geen geldige code. */
    public static function virtual_coupon($data, $code) {
        if (!self::$use || !is_string($code) || wc_strtolower($code) !== self::ONLINE) return $data;
        return ['discount_type' => 'fixed_cart', 'amount' => wc_format_decimal(self::$use['points'] / self::COST * (float) self::VALUE)];
    }

    /** Winkelcodes werken alleen in de winkel: niet in een winkelmand en niet op een bestelling van de site. */
    public static function shop_only($valid, $coupon, $discounts) {
        // De naam 'spaarpunten' is van ons. Een gewone coupon met die naam zou korting geven zonder dat er punten af gaan.
        if ($coupon->get_id() && $coupon->get_code() === self::ONLINE) return false;
        if (!$valid || !$coupon->get_meta('_ssc_points')) return $valid;
        $on = $discounts->get_object();
        if ($on instanceof WC_Cart || ($on instanceof WC_Order && $on->get_meta('_ssh_source'))) return false;
        return !$on instanceof WC_Order || self::claim($coupon);
    }

    /**
     * Twee kassa's met dezelfde code tegelijk: WooCommerce telt het gebruik pas na de controle, dus dan kwamen ze allebei door. De
     * tweede wacht hier tot het verzoek van de eerste klaar is en telt dan opnieuw.
     */
    private static function claim(WC_Coupon $c): bool {
        global $wpdb;
        $slot = 'ssc_' . md5(DB_NAME . $wpdb->prefix . 'code:' . $c->get_id());
        if (!isset(self::$slots[$slot])) {
            if ((string) $wpdb->get_var($wpdb->prepare('SELECT GET_LOCK(%s, 10)', $slot)) !== '1') return false;
            self::$slots[$slot] = true;
        }
        return (int) $wpdb->get_var($wpdb->prepare("SELECT meta_value FROM $wpdb->postmeta WHERE post_id=%d AND meta_key='usage_count'", $c->get_id())) < max(1, $c->get_usage_limit());
    }

    /** Wanneer een code is gebruikt, voor het scherm van de klant. */
    public static function mark_used($c): void {
        if (!$c->get_meta('_ssc_points')) return;
        update_post_meta($c->get_id(), '_ssc_used_at', time());
    }

    /**
     * Een verlaten concept van de kassa gooit WooCommerce na een dag zelf weg, zonder de code vrij te geven. De klant was hem dan
     * voorgoed kwijt. Een betaalde bestelling die wordt gewist geeft niets vrij.
     */
    public static function free($id, $o): void {
        if (!$o instanceof WC_Order || $o->is_paid() || $o->has_status('refunded') || !$o->get_data_store()->get_recorded_coupon_usage_counts($id)) return;
        foreach ($o->get_coupon_codes() as $code) {
            $c = new WC_Coupon($code);
            if ($c->get_id() && $c->get_meta('_ssc_points') && $c->get_usage_count() > 0) $c->decrease_usage_count($o->get_user_id() ?: $o->get_billing_email());
        }
    }

    public static function unclaim(): void {
        global $wpdb;
        foreach (array_keys(self::$slots) as $slot) $wpdb->get_var($wpdb->prepare('SELECT RELEASE_LOCK(%s)', $slot));
        self::$slots = [];
    }

    /** Codes van klanten niet in een lijst of zoekresultaat van WooCommerce; alleen wie de hele code heeft, vindt hem. */
    public static function hide_codes(array $args, $req): array {
        if ((string) $req['code'] === '') $args['meta_query'][] = ['key' => '_ssc_points', 'compare' => 'NOT EXISTS'];
        return $args;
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
        if (!self::all_refunded($o)) return;
        global $wpdb;
        foreach ($o->get_coupon_codes() as $code) {
            $r = $wpdb->get_row($wpdb->prepare('SELECT * FROM ' . self::t() . " WHERE type='redeemed' AND coupon=%s", $code));
            // Al teruggezet naar punten: dan houdt settle() het bij.
            if (!$r || $wpdb->get_var($wpdb->prepare('SELECT id FROM ' . self::t() . ' WHERE unique_key=%s', "w:{$r->id}"))) continue;
            if (!self::add(['user_id' => $r->user_id, 'order_id' => $o->get_id(), 'type' => 'returned', 'points' => -$r->points, 'key' => "b:{$r->id}", 'coupon' => $r->coupon])) continue;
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
        SSC_Store::run('DELETE FROM ' . self::t() . " WHERE order_id=0 AND type='spent' AND created<%d", time() - self::HOLD);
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

    /** total = alles, ready = ook na de wachttijd (kan onder nul), available = nu te gebruiken, pending = nog in de wachttijd, expires = wanneer alles vervalt. */
    public static function sums(int $user_id): array {
        global $wpdb;
        $r = $wpdb->get_row($wpdb->prepare('SELECT COALESCE(SUM(points),0) total, COALESCE(SUM(IF(available_at<=%d,points,0)),0) ready,
            COALESCE(MAX(IF(type=\'earned\',available_at-%d,IF(type=\'manual\' AND points>0,created,0))),0) last,
            MIN(IF(points>0 AND available_at>%d,available_at,NULL)) next FROM ' . self::t() . ' WHERE user_id=%d', time(), self::WAIT, time(), $user_id));
        $total = (int) $r->total;
        $available = max(0, min($total, (int) $r->ready));
        return ['total' => $total, 'ready' => (int) $r->ready, 'available' => $available, 'pending' => max(0, $total - $available), 'next' => (int) $r->next, 'expires' => $r->last ? (int) strtotime('+' . self::MONTHS . ' months', (int) $r->last) : 0];
    }

    private static function new_code(): string {
        // Kleine letters, want zo bewaart WooCommerce codes. Zonder tekens die op elkaar lijken; 8 tekens is over te typen en niet te raden.
        $abc = 'abcdefghjkmnpqrstuvwxyz23456789';
        $s = '';
        for ($i = 0; $i < 8; $i++) $s .= ($i && $i % 4 === 0 ? '-' : '') . $abc[random_int(0, strlen($abc) - 1)];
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
        $used = $c->get_usage_count() > 0;
        return ['code' => strtoupper($r->coupon), 'amount' => (float) $c->get_amount(), 'used' => $used, 'usedAt' => $used ? (int) $c->get_meta('_ssc_used_at') : 0, 'expires' => $exp ? $exp->getTimestamp() : 0, 'status' => $used ? 'used' : ($exp && $exp->getTimestamp() < time() ? 'expired' : 'open')];
    }

    /** Wisselt 100 punten in. Dezelfde $key geeft altijd dezelfde code terug, dus dubbel klikken of opnieuw proberen kan geen kwaad. */
    public static function redeem(int $user_id, string $key, int $staff = 0, string $employee = ''): array {
        if (!preg_match('/^[A-Za-z0-9-]{16,64}$/D', $key)) throw new SSC_Error('ssc_key', 'Ongeldig verzoek.', 400);
        return self::locked(function () use ($user_id, $key, $staff, $employee) {
            global $wpdb;
            $k = "r:$user_id:" . substr(hash('sha256', $key), 0, 40);
            $find = fn() => $wpdb->get_row($wpdb->prepare('SELECT * FROM ' . self::t() . ' WHERE unique_key=%s', $k));
            if (!($row = $find())) {
                if (self::sums($user_id)['available'] < self::COST) throw new SSC_Error('ssc_points', 'Je hebt nog niet genoeg punten om in te wisselen.', 409);
                self::add(['user_id' => $user_id, 'type' => 'redeemed', 'points' => -self::COST, 'key' => $k, 'coupon' => self::new_code(), 'staff_id' => $staff, 'note' => $employee === '' ? '' : 'Kassa: ' . SSC_Module::text($employee, 60)]);
                $row = $find();
            }
            return self::coupon($row) + self::balance($user_id) + ['usable' => self::usable($user_id)];
        });
    }

    public static function balance(int $user_id): array {
        $s = self::sums($user_id);
        return ['total' => $s['total'], 'available' => $s['available'], 'pending' => $s['pending'], 'nextAt' => $s['next'], 'expiresAt' => $s['total'] > 0 ? $s['expires'] : 0, 'cost' => self::COST, 'value' => (float) self::VALUE];
    }

    public static function overview(int $user_id): array {
        global $wpdb;
        $rows = $wpdb->get_results($wpdb->prepare('SELECT * FROM ' . self::t() . ' WHERE user_id=%d ORDER BY id DESC LIMIT 100', $user_id));
        $codes = $wpdb->get_results($wpdb->prepare('SELECT r.* FROM ' . self::t() . ' r LEFT JOIN ' . self::t() . " w ON w.unique_key=CONCAT('w:', r.id) WHERE r.user_id=%d AND r.type='redeemed' AND r.created>%d AND w.id IS NULL ORDER BY r.id DESC", $user_id, strtotime('-' . self::MONTHS . ' months')));
        return self::balance($user_id) + [
            'usable' => self::usable($user_id),
            'coupons' => array_map([self::class, 'coupon'], $codes),
            'history' => array_map(fn($r) => ['type' => $r->type, 'points' => (int) $r->points, 'order' => in_array($r->type, ['earned', 'correction', 'spent', 'returned'], true) ? $r->note : '', 'date' => (int) $r->created, 'availableAt' => (int) $r->available_at], $rows),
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
        $names = ['earned' => 'verdiend', 'correction' => 'correctie bestelling', 'redeemed' => 'ingewisseld', 'spent' => 'gebruikt bij bestelling', 'returned' => 'teruggekregen', 'expired' => 'vervallen', 'manual' => 'met de hand'];
        $who = fn($l) => $user ? [] : [SSC_Store::enabled('klanten') ? SSC_Help::customer_link((int) $l->user_id) : (get_userdata((int) $l->user_id)->display_name ?? $l->user_id)];
        SSC_Module::table(['Wanneer', ...($user ? [] : ['Klant']), 'Wat', 'Punten', 'Te gebruiken vanaf', 'Reden of bestelling', 'Medewerker'], array_map(fn($l) => [SSC_Module::date((int) $l->created), ...$who($l), $names[$l->type] ?? $l->type, sprintf('%+d', $l->points), SSC_Module::date((int) $l->available_at), trim(($l->order_id ? "#{$l->order_id} " : '') . "{$l->note} {$l->coupon}"), $l->staff_id ? (get_userdata((int) $l->staff_id)->display_name ?? '') : ''], $rows));
    }

    public static function admin(): void {
        global $wpdb;
        $r = $wpdb->get_row('SELECT COUNT(DISTINCT user_id) klanten, COALESCE(SUM(points),0) open, COALESCE(SUM(IF(points>0 AND type<>\'returned\',points,0)),0) verdiend, SUM(type=\'redeemed\') codes, -SUM(IF(coupon=\'' . self::ONLINE . '\',points,0)) online FROM ' . self::t() . ' WHERE user_id>0');
        echo '<p>Sinds ' . esc_html(SSC_Module::date((int) get_option('ssc_points_start'))) . '.</p><dl class="ssc-cijfers">';
        foreach (['Klanten' => $r->klanten, 'Punten verdiend' => $r->verdiend, 'Codes gemaakt' => (int) $r->codes, 'Punten gebruikt op de site' => (int) $r->online, 'Punten open' => $r->open] as $k => $v) echo '<div><dt>' . $k . '</dt><dd>' . esc_html(number_format((float) $v, 0, ',', '.')) . '</dd></div>';
        echo '</dl>';
        if (SSC_Store::enabled('klanten')) {
            SSC_Module::split('Punten van een klant bekijken of aanpassen');
            SSC_Help::searchbox('');
        } else {
            echo SSC_Module::form('points_manual', '<input type="hidden" name="key" value="' . esc_attr(wp_generate_uuid4()) . '"><label>Klant (nummer, mail of klantnummer) <input type="text" name="who" required></label><label>Punten, met een min ervoor om af te halen <input name="points" type="number" required></label><label>Reden <input type="text" name="note" required></label>', 'Boeken', true);
        }
        SSC_Module::split('Aankopen in de winkel', 'Zet de medewerker de klant aan de bon, dan spaart die altijd. Koppelt SleepStore de aankoop zelf aan het account, op nummer en achternaam, dan kies je hier of dat ook telt.');
        echo SSC_Module::form('points_shop', '<label><input type="checkbox" name="on" value="1"' . checked(self::shop_on(), true, false) . '> Ook punten voor aankopen die vanzelf zijn gekoppeld</label>', 'Opslaan');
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
        // Na includes/checkout.php (10), dat dubbele bestellingen tegenhoudt: alleen de winnaar reserveert punten.
        add_filter('woocommerce_rest_pre_insert_shop_order_object', [self::class, 'reserve'], 20, 3);
        add_action('woocommerce_new_order', [self::class, 'attach'], 1, 2);
        add_filter('rest_request_after_callbacks', function ($response, $handler, $req) {
            if (self::$slots && !did_action('shutdown') && str_starts_with($req->get_route(), '/wc')) self::unclaim();
            if (self::$use && self::$use['request'] === $req) self::release(); // niet bij een verzoek dat een andere plugin tussendoor doet
            return $response;
        }, 10, 3);
        add_filter('woocommerce_get_shop_coupon_data', [self::class, 'virtual_coupon'], 10, 2);
        add_filter('woocommerce_coupon_is_valid', [self::class, 'shop_only'], 10, 3);
        add_action('woocommerce_increase_coupon_usage_count', [self::class, 'mark_used']);
        add_action('woocommerce_before_delete_order', [self::class, 'free'], 10, 2);
        add_action('shutdown', [self::class, 'unclaim'], 6);
        add_filter('woocommerce_rest_shop_coupon_object_query', [self::class, 'hide_codes'], 10, 2);
        // Wat de kassa over een bestelling ziet, zie modules/kassa.
        add_filter('ssc_kassa_view', function ($view, $o) {
            $used = self::used($o->get_id());
            return $view + ['points' => $used ? ['used' => $used, 'discount' => $used / self::COST * (float) self::VALUE] : null];
        }, 10, 2);
        add_action('woocommerce_refund_deleted', fn($refund, $order) => self::touch($order), 10, 2);
        add_action('shutdown', [self::class, 'flush'], 5);
        add_action('ssc_points_sync', [self::class, 'sync']);
        add_action('ssc_daily', [self::class, 'daily']);
        SSC_Module::route('GET', '/me/points', fn($req) => self::overview(SleepStore_Core::require_customer($req)->ID));
        SSC_Module::route('POST', '/me/points/redeem', fn($req) => self::redeem(SleepStore_Core::require_customer($req)->ID, (string) $req->get_param('key')));
        SSC_Module::section('punten', '', [self::class, 'admin']);
        SSC_Module::action('points_shop', fn(array $p) => self::set_shop(!empty($p['on'])));
        SSC_Module::action('points_manual', fn(array $p) => self::manual(SSC_Module::text($p['who'] ?? '', 100), (int) ($p['points'] ?? 0), SSC_Module::text($p['note'] ?? '', 190), get_current_user_id(), SSC_Module::text($p['key'] ?? '', 36)));
    }
}

SSC_Module::register('punten', 'Spaarpunten', [SSC_Points::class, 'boot']);
