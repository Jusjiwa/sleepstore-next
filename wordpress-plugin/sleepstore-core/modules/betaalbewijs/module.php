<?php
/**
 * Betaalbewijs bij een bestelling van de nieuwe site, en alles wat het betaalscherm laat zien. Afspraken met de site:
 * docs/contracts/betaalbewijs.md. Bestanden nakijken en bewaren: bestand.php.
 *
 * Een bewijs zet een bestelling nooit op betaald en raakt geen voorraad: de bank is leidend en een medewerker bevestigt.
 * Het houdt alleen vanzelf annuleren tegen (SSC_Proof::live).
 *
 * Wie mag wat: de klant heeft de ordersleutel van WooCommerce, iemand anders die betaalt heeft een code die daarvan is afgeleid.
 * Uit die code is de sleutel niet terug te rekenen, en hij toont nooit iets over de klant.
 */

if (!defined('ABSPATH')) exit;
require_once __DIR__ . '/../hulp.php';
require_once __DIR__ . '/bestand.php';
require_once __DIR__ . '/whatsapp.php';

final class SSC_Proof {
    const SOURCE = 'sleepstore_next';
    const MAX = 5;            // bewijzen per bestelling en per afzender; afgekeurd telt niet mee
    const LINK_DAYS = 30;     // zo lang werkt de link nog na betalen of vervallen
    const REASONS = ['unreadable' => 'Niet te lezen', 'amount' => 'Het bedrag klopt niet', 'missing' => 'Geld niet ontvangen'];
    const WHY = ['unreadable' => 'we kunnen het niet lezen', 'amount' => 'het bedrag klopt niet', 'missing' => 'we hebben het geld nog niet ontvangen']; // voor de klant
    const VIA = ['klant' => 'Klant', 'betaler' => 'Iemand anders', 'whatsapp' => 'WhatsApp', 'winkel' => 'Medewerker'];
    const STATUS = ['new' => 'Te controleren', 'ok' => 'Gecontroleerd', 'rejected' => 'Afgekeurd'];

    private static function t(): string {
        return SSC_Store::t('proof');
    }

    // Welke bestelling, en wie vraagt het

    /** Bestelling van de nieuwe site. Aan de kassa betaald hoort er ook bij: dan verandert de betaalwijze. */
    public static function ours($o): bool {
        return $o instanceof WC_Order && $o->get_meta('_ssh_source') === self::SOURCE && ($o->get_payment_method() === 'bacs' || !self::unpaid($o))
            && !$o->has_status(['trash', 'checkout-draft', 'auto-draft'])
            // Door de site zelf teruggedraaid bij het afrekenen: de klant heeft deze bestelling nooit gezien.
            && !str_starts_with((string) $o->get_meta('_ssh_cancel_reason'), 'total_mismatch');
    }

    /** Bestelling bij een getypt nummer. WooCommerce zoekt op id; klopt dat niet met het bestelnummer, dan liever niets dan een andere klant. */
    public static function by_number(int $number): ?WC_Order {
        $o = SSC_Store::fresh_order($number);
        return self::ours($o) && (string) $o->get_order_number() === (string) $number ? $o : null;
    }

    /** Code in de betaallink voor iemand anders. */
    public static function payer_code(WC_Order $o): string {
        return substr(hash_hmac('sha256', 'betaler', $o->get_order_key()), 0, 24);
    }

    /** Korte code in het WhatsApp bericht, samen met het bestelnummer. Zonder tekens die op elkaar lijken. */
    public static function short_code(WC_Order $o): string {
        $abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
        $out = '';
        foreach (array_slice(unpack('C*', hash_hmac('sha256', 'whatsapp', $o->get_order_key(), true)), 0, 4) as $b) $out .= $abc[$b % strlen($abc)];
        return $out;
    }

    /** [bestelling, 'klant' of 'betaler']. Elke afwijking geeft hetzelfde antwoord. */
    public static function open_link(array $in): array {
        $o = wc_get_order(absint($in['order'] ?? 0));
        $key = $in['key'] ?? null;
        $code = $in['code'] ?? null;
        if (self::ours($o) && strlen($o->get_order_key()) >= 16 && time() < self::ends($o)) {
            if (is_string($key) && hash_equals($o->get_order_key(), $key)) return [$o, 'klant'];
            if (is_string($code) && hash_equals(self::payer_code($o), $code)) return [$o, 'betaler'];
        }
        throw new SSC_Error('ssc_not_found', 'We kunnen deze bestelling niet tonen.', 404);
    }

    private static function unpaid(WC_Order $o): bool {
        return $o->has_status(['pending', 'on-hold']);
    }

    /** Tot wanneer de link werkt: zolang er betaald kan worden, en daarna nog 30 dagen. */
    private static function ends(WC_Order $o): int {
        if (self::unpaid($o)) return PHP_INT_MAX;
        $from = $o->is_paid() && $o->get_date_paid() ? $o->get_date_paid()->getTimestamp() : (int) $o->get_meta('_ssc_closed_at');
        return ($from ?: ($o->get_date_modified() ? $o->get_date_modified()->getTimestamp() : 0)) + self::LINK_DAYS * DAY_IN_SECONDS;
    }

    // Bewijzen

    public static function of(int $order_id): array {
        global $wpdb;
        return $wpdb->get_results($wpdb->prepare('SELECT * FROM ' . self::t() . ' WHERE order_id=%d ORDER BY id', $order_id));
    }

    public static function get(int $id): ?object {
        global $wpdb;
        return $wpdb->get_row($wpdb->prepare('SELECT * FROM ' . self::t() . ' WHERE id=%d', $id));
    }

    /** Hangt er een bewijs aan dat niet is afgekeurd? Dan mag de bestelling niet vanzelf vervallen. */
    public static function live(int $order_id): bool {
        global $wpdb;
        return (bool) $wpdb->get_var($wpdb->prepare('SELECT 1 FROM ' . self::t() . " WHERE order_id=%d AND status<>'rejected' LIMIT 1", $order_id));
    }

    /** Kort, voor de kassa: is er een bewijs en klopte het? Nooit het bestand. 'maybe' ligt nog onder "Nog te koppelen". */
    public static function summary(WC_Order $o): ?array {
        if (!SSC_Store::enabled('betaalbewijs')) return null;
        $all = self::of($o->get_id());
        $live = array_filter($all, fn($p) => $p->status !== 'rejected');
        if (!$live && SSC_Proof_Inbox::maybe($o)) return ['status' => 'maybe', 'at' => null];
        $p = end($live) ?: end($all);
        return $p ? ['status' => $p->status, 'at' => gmdate('c', (int) $p->created)] : null;
    }

    /** Waarom het laatste bewijs is afgekeurd, in woorden voor de klant. */
    public static function why(WC_Order $o): string {
        $bad = array_filter(self::of($o->get_id()), fn($p) => $p->status === 'rejected');
        return $bad ? self::WHY[end($bad)->reason] ?? '' : '';
    }

    /** Alleen wie dit bewijs stuurde kent dit. Niet opgeslagen, zodat opnieuw sturen na een storing hetzelfde antwoord geeft. */
    private static function token(object $p): string {
        return hash_hmac('sha256', "bewijs:$p->id:$p->hash", wp_salt('auth'));
    }

    private static function row(object $p, string $who): array {
        return ['id' => (int) $p->id, 'at' => gmdate('c', (int) $p->created), 'status' => $p->status, 'mine' => $p->via === $who, 'pdf' => $p->mime === 'application/pdf']
            + ($p->status === 'rejected' ? ['reason' => $p->reason] : []);
    }

    /** Zit deze afzender aan zijn maximum? Apart geteld, zodat wie alleen de betaallink heeft de klant niet kan buitensluiten. */
    private static function full(array $all, string $via, int $minus = 0): bool {
        return count(array_filter($all, fn($p) => $p->via === $via && $p->status !== 'rejected')) - $minus >= self::MAX;
    }

    // Betaalscherm

    public static function view(WC_Order $o, string $who): array {
        $all = self::of($o->get_id());
        $live = (bool) array_filter($all, fn($p) => $p->status !== 'rejected');
        $refunded = $o->has_status('refunded');
        $restoring = (bool) apply_filters('ssc_order_restoring', false, $o);
        $short = $o->is_paid() || $refunded ? [] : SSC_Stock::short($o);
        $state = $o->is_paid() ? 'paid' : (!self::unpaid($o) && !$restoring ? 'cancelled' : ($short && !$live ? 'soldout' : 'open'));
        $ask = $state !== 'paid' && !$refunded && !$live;
        $rate = class_exists('SSC_Rates') ? SSC_Rates::order_amounts($o) : null;
        $money = fn($v) => number_format((float) $v, 2, '.', '');
        $seen = $state === 'paid' ? [] : array_filter($all, fn($p) => $who === 'klant' || $p->via === $who);
        $out = [
            'state' => $state,
            'payer' => $who === 'betaler',
            'number' => (string) $o->get_order_number(),
            'amounts' => ['usd' => $money($o->get_total()), 'srd' => $rate['srd'] ?? null, 'eur' => $rate['eur'] ?? null],
            'proofs' => array_map(fn($p) => self::row($p, $who), array_values($seen)),
            'canUpload' => $state !== 'paid' && !$refunded && !self::full($all, $who) && SSC_Proof_File::dir() !== null,
            'whatsapp' => $ask ? ['number' => SSC_WhatsApp::own_number() ?: null, 'text' => 'Hier is mijn betaalbewijs voor bestelling #' . $o->get_order_number() . ', code ' . self::short_code($o) . '.'] : null,
        ];
        if ($who === 'betaler') return $out;
        return $out + [
            'createdAt' => $o->get_date_created() ? gmdate('c', $o->get_date_created()->getTimestamp()) : null,
            'fulfilment' => SSC_WhatsApp::fulfilment($o) ?: 'pickup',
            // Zelfde regel als het bericht na betaling (SSC_WhatsApp::next_step), zodat die twee nooit iets anders zeggen.
            'ready' => $short ? '' : SSC_Unpaid::ready($o),
            'lines' => array_values(array_map(fn($i) => ['name' => $i->get_name(), 'qty' => $i->get_quantity(), 'total' => $money((float) $i->get_total() + (float) $i->get_total_tax()), 'productId' => $i->get_product_id(), 'variationId' => $i->get_variation_id()], $o->get_items())),
            'shipping' => $money((float) $o->get_shipping_total() + (float) $o->get_shipping_tax()),
            'points' => self::points($o),
            'account' => $o->get_customer_id() > 0,
            'currency' => in_array($cur = $o->get_meta('_ssh_currency'), ['SRD', 'USD', 'EUR'], true) ? $cur : null,
            'payerCode' => $state === 'open' && !$live ? self::payer_code($o) : null,
            'soldOut' => in_array($state, ['soldout', 'cancelled'], true) ? $short : [],
            'restore' => $state === 'cancelled' ? apply_filters('ssc_order_restore', null, $o, $short) : null,
            'restoring' => $restoring && $state !== 'paid',
        ];
    }

    /** Korting met spaarpunten, zoals ook de kassa hem krijgt. */
    private static function points(WC_Order $o): ?array {
        $p = apply_filters('ssc_kassa_view', [], $o)['points'] ?? null;
        return $p ? ['used' => $p['used'], 'discount' => number_format((float) $p['discount'], 2, '.', '')] : null;
    }

    /** De klant is ingelogd en dit is zijn bestelling: dan kan hij zijn bewijs ook zonder token beheren. */
    private static function signed_in(WP_REST_Request $req, WC_Order $o): bool {
        return $req->has_param('customer') && $o->get_customer_id() && SleepStore_Core::require_customer($req)->ID === (int) $o->get_customer_id();
    }

    /** Het bewijs dat deze bezoeker wil vervangen of weghalen. */
    private static function own(WC_Order $o, string $who, int $id, $token, bool $signed_in): object {
        $p = self::get($id);
        $mine = $p && (int) $p->order_id === $o->get_id() && $p->via === $who && ((is_string($token) && hash_equals(self::token($p), $token)) || ($who === 'klant' && $signed_in));
        if (!$mine) throw new SSC_Error('ssc_proof_gone', 'Dit bewijs is er niet meer. Ververs de pagina.', 404);
        if ($p->status === 'ok') throw new SSC_Error('ssc_proof_checked', 'Dit bewijs is al gecontroleerd.', 409);
        return $p;
    }

    public static function upload(WP_REST_Request $req): WP_REST_Response {
        $in = SSC_Module::body($req);
        [$o, $who] = self::open_link($in);
        $signed = self::signed_in($req, $o);
        SSC_Module::throttle('proof:' . $o->get_id(), 20, HOUR_IN_SECONDS);
        if (!SSC_Proof_File::dir()) throw new SSC_Error('ssc_off', 'Uploaden kan nu niet. Stuur je betaalbewijs via WhatsApp.', 503);
        $raw = SSC_Proof_File::decode($in['file'] ?? null);
        $swap = is_array($in['replace'] ?? null) ? $in['replace'] : null;
        [$p, $new, $restored] = self::add($o->get_id(), $who, $raw, $swap ? fn(WC_Order $o) => self::own($o, $who, absint($swap['id'] ?? 0), $swap['token'] ?? null, $signed) : null);
        return new WP_REST_Response(['proof' => self::row($p, $who), 'token' => self::token($p), 'restored' => $restored], $new ? 201 : 200);
    }

    /**
     * Hangt een bestand aan een bestelling. $replaces geeft het bewijs dat ervoor weg mag.
     * Geeft [bewijs, nieuw of niet, maakte een teruggehaalde bestelling weer actief].
     */
    public static function add(int $order_id, string $via, string $raw, ?callable $replaces = null, int $staff = 0, string $hash = ''): array {
        $hash = $hash ?: hash('sha256', $raw); // van het bestand zoals het binnenkwam
        [$mime, $data] = SSC_Proof_File::clean($raw, max(SSC_Proof_File::MAX_BYTES, $via === 'whatsapp' ? SSC_Proof_Inbox::MAX_BYTES : 0)); // buiten het slot: dit kan een seconde duren
        return SSC_Store::lock("proof:$order_id", function () use ($order_id, $via, $hash, $mime, $data, $replaces, $staff) {
            global $wpdb;
            $o = SSC_Store::fresh_order($order_id);
            if (!self::ours($o)) throw new SSC_Error('ssc_not_found', 'We kunnen deze bestelling niet tonen.', 404);
            if ($o->is_paid() || $o->has_status('refunded')) throw new SSC_Error('ssc_proof_closed', 'Deze bestelling is al betaald.', 409);
            $all = self::of($order_id);
            // Zelfde bestand nog eens, bijvoorbeeld na een weggevallen verbinding. Na afkeuren telt het wel als nieuw.
            foreach ($all as $p) if ($p->hash === $hash && $p->via === $via && $p->status !== 'rejected') return [$p, false, false];
            $old = $replaces ? $replaces($o) : null;
            if ($old && $old->status === 'rejected') $old = null; // blijft staan: daarop is al gereageerd
            if (!$staff && self::full($all, $via, $old ? 1 : 0)) throw new SSC_Error('ssc_proof_max', 'Er hangen al ' . self::MAX . ' bewijzen bij deze bestelling. Stuur ons een bericht via WhatsApp.', 409);
            $file = SSC_Proof_File::store($data);
            try {
                SSC_Store::run('INSERT INTO ' . self::t() . " (order_id, via, status, reason, file, mime, bytes, hash, staff_id, created) VALUES (%d,%s,'new','',%s,%s,%d,%s,%d,%d)", $order_id, $via, $file, $mime, strlen($data), $hash, $staff, time());
            } catch (SSC_Error $e) {
                SSC_Proof_File::delete($file);
                throw $e;
            }
            $p = self::get((int) $wpdb->insert_id);
            if ($old) self::erase($old);
            $same = self::elsewhere($p);
            $o->add_order_note(($old ? 'Betaalbewijs vervangen' : 'Betaalbewijs ontvangen') . ' (' . strtolower(self::VIA[$via]) . '), nog niet gecontroleerd. <a href="' . esc_url(self::file_url((int) $p->id)) . '">Bekijk het bewijs</a>'
                . ($same ? " Let op: precies dit bestand hangt ook aan bestelling $same." : ''), 0, (bool) $staff);
            return [$p, true, (bool) apply_filters('ssc_proof_added', false, $o, $p)];
        });
    }

    private static function erase(object $p): void {
        SSC_Store::run('DELETE FROM ' . self::t() . ' WHERE id=%d', $p->id);
        SSC_Proof_File::delete($p->file);
    }

    /** Hetzelfde bestand bij een andere bestelling? Geeft het nummer daarvan, of ''. */
    private static function elsewhere(object $p): string {
        global $wpdb;
        $id = (int) $wpdb->get_var($wpdb->prepare('SELECT order_id FROM ' . self::t() . ' WHERE hash=%s AND order_id<>%d ORDER BY id LIMIT 1', $p->hash, $p->order_id));
        $o = $id ? wc_get_order($id) : null;
        return $o instanceof WC_Order ? (string) $o->get_order_number() : '';
    }

    public static function remove(WP_REST_Request $req): array {
        $in = SSC_Module::body($req);
        [$o, $who] = self::open_link($in);
        $signed = self::signed_in($req, $o);
        SSC_Store::lock('proof:' . $o->get_id(), function () use ($o, $who, $in, $signed) {
            $p = self::own($o, $who, absint($in['proof'] ?? 0), $in['token'] ?? null, $signed);
            if ($p->status === 'rejected') throw new SSC_Error('ssc_proof_checked', 'Dit bewijs is al gecontroleerd.', 409);
            self::erase($p);
            $o->add_order_note('Betaalbewijs weggehaald door ' . ($who === 'klant' ? 'de klant' : 'de betaler') . '.');
        });
        return ['ok' => true];
    }

    /** Eigen bewijs terugzien in Mijn account. */
    public static function mine(WP_REST_Request $req): array {
        $u = SleepStore_Core::require_customer($req);
        $p = self::get((int) $req['id']);
        $o = $p && $p->via === 'klant' ? wc_get_order((int) $p->order_id) : null;
        $data = self::ours($o) && (int) $o->get_customer_id() === $u->ID ? SSC_Proof_File::read($p->file) : null;
        if ($data === null) throw new SSC_Error('ssc_proof_gone', 'Dit bewijs is er niet meer. Ververs de pagina.', 404);
        return ['mime' => $p->mime, 'file' => base64_encode($data)];
    }

    // Medewerkers

    public static function file_url(int $id): string {
        return admin_url("admin-post.php?action=ssc_proof&id=$id");
    }

    /** Toont het bestand aan een ingelogde medewerker. Alleen lezen, dus zonder nonce: de link staat ook in de bestelnotitie. */
    public static function show(): void {
        if (!current_user_can(SSC_Admin::CAP)) wp_die('Geen toegang.', '', ['response' => 403]);
        $p = isset($_GET['inbox']) ? SSC_Proof_Inbox::file(absint($_GET['inbox'])) : self::get(absint($_GET['id'] ?? 0));
        $data = $p ? SSC_Proof_File::read($p->file) : null;
        if ($data === null) wp_die('Dit bewijs is er niet meer.', '', ['response' => 404]);
        $pdf = $p->mime === 'application/pdf';
        nocache_headers();
        header('Content-Type: ' . ($pdf ? 'application/pdf' : 'image/jpeg'));
        header('Content-Length: ' . strlen($data));
        // Een pdf kan links naar elders bevatten: niet openen op het adres van de winkel.
        header('Content-Disposition: ' . ($pdf ? 'attachment' : 'inline') . '; filename="betaalbewijs-' . (int) $p->order_id . ($pdf ? '.pdf' : '.jpg') . '"');
        header('X-Content-Type-Options: nosniff');
        header('Referrer-Policy: no-referrer');
        if (!$pdf) header("Content-Security-Policy: default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox");
        echo $data;
        exit;
    }

    private static function staff_order(int $id): WC_Order {
        $o = SSC_Store::fresh_order($id);
        if (!self::ours($o)) throw new SSC_Error('ssc_order', 'Deze bestelling van de nieuwe site bestaat niet.');
        return $o;
    }

    private static function staff_proof($id): object {
        return self::get(absint($id)) ?? throw new SSC_Error('ssc_proof_gone', 'Dit bewijs is er niet meer. Ververs de pagina.');
    }

    private static function log(string $type, WC_Order $o, int $staff, string $note = ''): void {
        SSC_Store::log($type, '#' . $o->get_order_number(), (int) $o->get_customer_id(), $note, $staff);
    }

    /** De medewerker zag het geld op de bank. Dit is de enige knop hier die een bestelling op betaald zet. */
    public static function paid(int $order_id, int $staff, bool $asked = false): string {
        return SSC_Store::lock("proof:$order_id", function () use ($order_id, $staff, $asked) {
            $o = self::staff_order($order_id);
            if ($o->is_paid()) throw new SSC_Error('ssc_paid', 'Deze bestelling stond al op betaald.');
            if ($o->has_status('refunded')) throw new SSC_Error('ssc_paid', 'Deze bestelling is terugbetaald.');
            // Zelfde slot als de kassa, dus dit ziet ook een klant die er net staat. Anders betaalt die twee keer.
            if (!$asked && SSC_Expire::at_till($o)) throw new SSC_Error('ssc_till', 'De klant is vandaag met deze bestelling aan de kassa. Vraag of er daar is betaald. Nog niet? Klik dan opnieuw op Geld is binnen en vink dat aan.');
            $o->add_order_note('Betaling gezien op de bank.', 0, true);
            if (!$o->payment_complete()) throw new SSC_Error('ssc_paid', 'WooCommerce kon de bestelling niet op betaald zetten. Doe het in de bestelling zelf.');
            self::log('proof_paid', $o, $staff);
            return 'Bestelling ' . $o->get_order_number() . ' staat op betaald.';
        });
    }

    public static function reject(int $id, string $reason, int $staff): string {
        $p = self::staff_proof($id);
        if (!isset(self::REASONS[$reason])) throw new SSC_Error('ssc_reason', 'Kies wat er niet klopt.');
        return SSC_Store::lock("proof:$p->order_id", function () use ($p, $reason, $staff) {
            $o = self::staff_order((int) $p->order_id);
            if (!SSC_Store::run('UPDATE ' . self::t() . " SET status='rejected', reason=%s, checked=%d, staff_id=%d WHERE id=%d AND status='new'", $reason, time(), $staff, $p->id)) throw new SSC_Error('ssc_checked', 'Dit bewijs was al gecontroleerd.');
            $o->add_order_note('Betaalbewijs afgekeurd: ' . strtolower(self::REASONS[$reason]) . '.', 0, true);
            self::log('proof_rejected', $o, $staff, self::REASONS[$reason]);
            SSC_Messages::queue($o->get_id(), 'proof_rejected', (string) $p->id);
            return 'Afgekeurd. De klant krijgt bericht en kan een nieuw bewijs sturen.';
        });
    }

    /** Hoort bij een andere bestelling. De klant van die bestelling ziet dat er een bewijs is, niet het bestand. */
    public static function move(int $id, int $to, int $staff): string {
        $p = self::staff_proof($id);
        $from = (int) $p->order_id;
        $to = self::by_number($to)?->get_id() ?? throw new SSC_Error('ssc_order', 'Deze bestelling van de nieuwe site bestaat niet.');
        $ids = [$from, $to];
        sort($ids); // altijd in dezelfde volgorde, anders wachten twee medewerkers op elkaar
        return SSC_Store::lock("proof:$ids[0]", fn() => SSC_Store::lock("proof:$ids[1]", fn() => self::moved($p, $from, $to, $staff)));
    }

    private static function moved(object $p, int $from, int $to, int $staff): string {
        $new = self::staff_order($to);
        $old = SSC_Store::fresh_order($from);
        if ($to === $from) throw new SSC_Error('ssc_order', 'Het bewijs hangt al aan deze bestelling.');
        if ($new->is_paid() || $new->has_status('refunded')) throw new SSC_Error('ssc_order', 'Die bestelling is al betaald.');
        if (!SSC_Store::run('UPDATE ' . self::t() . " SET order_id=%d, via='winkel', status='new', reason='', checked=0, staff_id=%d WHERE id=%d AND order_id=%d AND status<>'ok'", $to, $staff, $p->id, $from)) throw new SSC_Error('ssc_checked', 'Dit bewijs is al gecontroleerd. Ververs de pagina.');
        if ($old instanceof WC_Order) $old->add_order_note('Betaalbewijs verplaatst naar bestelling ' . $new->get_order_number() . '.', 0, true);
        $new->add_order_note('Betaalbewijs verplaatst van een andere bestelling. <a href="' . esc_url(self::file_url((int) $p->id)) . '">Bekijk het bewijs</a>', 0, true);
        self::log('proof_moved', $new, $staff);
        apply_filters('ssc_proof_added', false, $new, self::get((int) $p->id)); // de klok van die bestelling staat nu stil
        return 'Verplaatst naar bestelling ' . $new->get_order_number() . '.';
    }

    public static function delete(int $id, int $staff): string {
        $p = self::staff_proof($id);
        if ($p->status === 'ok') throw new SSC_Error('ssc_checked', 'Dit bewijs hoort bij een betaalde bestelling en blijft bewaard.');
        self::erase($p);
        $o = wc_get_order((int) $p->order_id);
        if ($o instanceof WC_Order) {
            $o->add_order_note('Betaalbewijs verwijderd.', 0, true);
            self::log('proof_deleted', $o, $staff);
        }
        return 'Verwijderd.';
    }

    /** Bestelling werd betaald, hier of in de app van WooCommerce: de bewijzen zijn daarmee gecontroleerd. */
    public static function status_changed($id, string $from, string $to, $o): void {
        if (!$o instanceof WC_Order || $o->get_meta('_ssh_source') !== self::SOURCE) return;
        if (in_array($to, wc_get_is_paid_statuses(), true)) SSC_Store::run('UPDATE ' . self::t() . " SET status='ok', checked=%d, staff_id=%d WHERE order_id=%d AND status='new'", time(), get_current_user_id(), $id);
        $closed = in_array($to, ['cancelled', 'failed', 'refunded'], true);
        if ($closed === (bool) $o->get_meta('_ssc_closed_at')) return;
        if ($closed) $o->update_meta_data('_ssc_closed_at', (string) time());
        else $o->delete_meta_data('_ssc_closed_at');
        $o->save_meta_data();
    }

    // Beheer

    private static function link(string $url, string $text, bool $new = false): string {
        return '<a href="' . esc_url($url) . '"' . ($new ? ' target="_blank" rel="noopener"' : '') . '>' . esc_html($text) . '</a>';
    }

    /** Knoppen bij één bewijs, met hun vensters los. Herstellen kan alleen bij de bestelling zelf. */
    private static function buttons(object $p, WC_Order $o, bool $repair = false): array {
        $id = '<input type="hidden" name="proof" value="' . (int) $p->id . '">';
        $nr = $o->get_order_number();
        $list = [];
        if ($p->status === 'new') {
            $short = SSC_Stock::short($o);
            $till = SSC_Expire::at_till($o);
            $warn = ($o->has_status('cancelled') ? ' Let op: deze bestelling was geannuleerd en wordt weer actief.' : '') . ($short ? ' Niet meer op voorraad: ' . implode(', ', $short) . '.' : '')
                . ($till ? ' De klant was vandaag ook aan de kassa. Vraag eerst of er daar al is betaald.' : '');
            if (!$o->is_paid()) $list[] = SSC_Module::popup_parts('Geld is binnen', "Bestelling $nr betaald?", SSC_Module::form('proof_paid', '<input type="hidden" name="order" value="' . $o->get_id() . '">' . ($till ? '<label><input type="checkbox" name="till" value="1" required> Aan de kassa is nog niet betaald</label>' : ''), 'Ja, zet op betaald', true), 'button', 'Kijk op de bank of het hele bedrag er staat: ' . self::amount($o) . ".$warn");
            $radio = '';
            foreach (self::REASONS as $k => $label) $radio .= '<label><input type="radio" name="reason" value="' . $k . '" required> ' . esc_html($label) . '</label>';
            $list[] = SSC_Module::popup_parts('Klopt niet', 'Wat klopt er niet?', SSC_Module::form('proof_reject', $id . $radio, 'Afkeuren', true), 'link', 'De klant krijgt bericht en kan een nieuw bewijs sturen.');
        }
        if ($repair && $p->status !== 'ok') {
            $list[] = SSC_Module::popup_parts('Verplaatsen', 'Hoort bij een andere bestelling', SSC_Module::form('proof_move', $id . '<label>Bestelnummer <input name="order" type="number" min="1" required></label>', 'Verplaatsen', true));
            $list[] = SSC_Module::popup_parts('Verwijderen', 'Bewijs verwijderen?', SSC_Module::form('proof_delete', $id, 'Verwijderen', true), 'link', 'Dit kan niet terug.');
        }
        return [implode(' ', array_column($list, 0)), implode('', array_column($list, 1))];
    }

    public static function amount(WC_Order $o): string {
        $rate = class_exists('SSC_Rates') ? SSC_Rates::order_amounts($o) : null;
        return ($rate ? 'SRD ' . number_format($rate['srd'], 0, ',', '.') . ', €' . number_format($rate['eur'], 0, ',', '.') . ' of ' : '') . '$' . number_format((float) $o->get_total(), 2, ',', '.');
    }

    public static function page(): void {
        global $wpdb;
        $row = function (object $p): ?array {
            $o = wc_get_order((int) $p->order_id);
            if (!$o instanceof WC_Order) return null;
            $same = self::elsewhere($p);
            $short = $p->status === 'new' ? SSC_Stock::short($o) : [];
            $about = array_filter([$o->has_status('cancelled') ? 'Bestelling is geannuleerd' : '', $short ? 'Uitverkocht: ' . implode(', ', $short) : '', $same !== '' ? "Zelfde bestand als bij bestelling $same" : '']);
            [$buttons, $popups] = self::buttons($p, $o);
            return [
                ['html' => self::link($o->get_edit_order_url(), (string) $o->get_order_number()) . '<p>' . esc_html(trim($o->get_formatted_billing_full_name())) . '</p>'],
                ['html' => esc_html(self::amount($o)) . ($about ? '<p><strong>' . esc_html(implode('. ', $about)) . '</strong></p>' : '')],
                ['html' => esc_html(SSC_Module::date((int) $p->created)) . '<p>' . esc_html(self::VIA[$p->via] ?? $p->via) . '</p>'],
                ['html' => self::link(self::file_url((int) $p->id), $p->mime === 'application/pdf' ? 'Pdf downloaden' : 'Bekijken', true)],
                ['html' => $p->status === 'new' ? '<div class="ssc-knoppen">' . $buttons . '</div>' . $popups : esc_html(self::STATUS[$p->status] . ($p->reason ? ': ' . strtolower(self::REASONS[$p->reason] ?? '') : ''))],
            ];
        };
        $rows = fn(string $sql) => array_values(array_filter(array_map($row, $wpdb->get_results('SELECT * FROM ' . self::t() . " $sql"))));
        if (!SSC_Proof_File::dir()) echo '<p class="ssc-melding">Uploaden staat uit: er is nog geen veilige map voor de bestanden. Zet SLEEPSTORE_PROOF_DIR in wp-config.php.</p>';
        $head = ['Bestelling', 'Te betalen', 'Ontvangen', 'Bewijs', ''];
        // Wie het eerst een bewijs stuurde staat bovenaan, ook als er van iets nog maar één is.
        SSC_Module::table($head, $rows("WHERE status='new' ORDER BY id LIMIT 100"), 'Er is niets te controleren.');
        SSC_Module::split('Eerder gecontroleerd');
        SSC_Module::table($head, $rows("WHERE status<>'new' ORDER BY checked DESC LIMIT 20"));
    }

    /** Blok bij een bestelling in WooCommerce. */
    public static function box($post): void {
        $o = $post instanceof WC_Order ? $post : wc_get_order($post->ID ?? 0);
        if (!self::ours($o)) return;
        $popups = '';
        $all = self::of($o->get_id());
        if (!$all) echo '<p>Nog geen betaalbewijs.</p>';
        else echo '<ul class="ssc-verstuurd">';
        foreach ($all as $p) {
            [$buttons, $pop] = self::buttons($p, $o, true);
            $popups .= $pop;
            echo '<li><strong>' . self::link(self::file_url((int) $p->id), $p->mime === 'application/pdf' ? 'Pdf downloaden' : 'Foto bekijken', true) . '</strong> <span>' . esc_html(self::STATUS[$p->status] . ', ' . (self::VIA[$p->via] ?? '') . ', ' . SSC_Module::date((int) $p->created)) . '</span><div class="ssc-knoppen">' . $buttons . '</div></li>';
        }
        if ($all) echo '</ul>';
        if (!$o->is_paid() && !$o->has_status('refunded') && SSC_Proof_File::dir()) {
            [$button, $pop] = SSC_Module::popup_parts('Bewijs toevoegen', 'Bewijs toevoegen', str_replace('<form ', '<form enctype="multipart/form-data" ', SSC_Module::form('proof_add', '<input type="hidden" name="order" value="' . $o->get_id() . '"><label>Foto, schermafbeelding of pdf <input type="file" name="file" accept="image/*,application/pdf" required></label>', 'Toevoegen', true)), 'button', 'Bijvoorbeeld als de klant het bewijs via WhatsApp naar je eigen nummer stuurde.');
            echo '<div class="ssc-stuur">' . $button . '</div>';
            $popups .= $pop;
        }
        do_action('ssc_proof_box', $o);
        // De pagina van een bestelling is zelf één groot formulier; formulieren daarbinnen mogen niet.
        if ($popups) add_action('admin_footer', fn() => print('<div class="ssc">' . $popups . '</div>'));
    }

    private static function uploaded(): string {
        $f = $_FILES['file'] ?? null;
        if (!is_array($f) || !is_string($f['tmp_name'] ?? null) || ($f['error'] ?? 1) !== UPLOAD_ERR_OK || !is_uploaded_file($f['tmp_name'])) throw new SSC_Error('ssc_file', 'Het bestand kwam niet binnen. Probeer het opnieuw, of kies een kleiner bestand.');
        if ($f['size'] > SSC_Proof_File::MAX_BYTES) throw new SSC_Error('ssc_proof_size', 'Dit bestand is te groot. Maak er een schermafbeelding van.');
        return (string) file_get_contents($f['tmp_name']);
    }

    /** Knop naar het betaalscherm in de bestelmail, want die pagina is anders alleen direct na het bestellen te vinden. */
    public static function mail_button($o, $to_admin, $plain = false): void {
        if ($to_admin || !self::ours($o) || !self::unpaid($o)) return;
        $url = SleepStore_Core::site_url() . '/bestelling/' . $o->get_id() . '?key=' . rawurlencode($o->get_order_key());
        if ($plain) echo "\nBetaal je bestelling: $url\n\n";
        else echo '<p style="margin:0 0 24px"><a href="' . esc_url($url) . '" style="display:inline-block;padding:14px 24px;border-radius:6px;background:#ffd200;color:#1f1c18;font-weight:700;text-decoration:none">Betaal je bestelling</a></p>';
    }

    public static function boot(): void {
        SSC_Proof_Inbox::boot();
        SSC_Module::tables('betaalbewijs', '1', fn($c) => ['proof' => 'CREATE TABLE ' . self::t() . " (
            id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
            order_id bigint(20) unsigned NOT NULL DEFAULT 0,
            via varchar(10) NOT NULL,
            status varchar(10) NOT NULL DEFAULT 'new',
            reason varchar(12) NOT NULL DEFAULT '',
            file char(40) NOT NULL,
            mime varchar(20) NOT NULL,
            bytes int(10) unsigned NOT NULL DEFAULT 0,
            hash char(64) NOT NULL,
            staff_id bigint(20) unsigned NOT NULL DEFAULT 0,
            created bigint(20) unsigned NOT NULL,
            checked bigint(20) unsigned NOT NULL DEFAULT 0,
            PRIMARY KEY  (id),
            KEY order_id (order_id),
            KEY status (status),
            KEY hash (hash)
        ) $c;"]);
        SSC_Module::route('POST', '/payment/view', fn($req) => self::view(...self::open_link(SSC_Module::body($req))));
        SSC_Module::route('POST', '/payment/proof', [self::class, 'upload']);
        SSC_Module::route('POST', '/payment/proof/remove', [self::class, 'remove']);
        SSC_Module::route('GET', '/me/proofs/(?P<id>\d+)', [self::class, 'mine']);
        add_filter('ssc_order_view', fn($view, $o) => $view + ['proofs' => self::ours($o) ? array_map(fn($p) => self::row($p, 'klant'), self::of($o->get_id())) : []], 10, 2);
        add_action('woocommerce_order_status_changed', [self::class, 'status_changed'], 10, 4);
        // Alleen als een bestelling echt wordt gewist, niet bij de prullenbak.
        add_action('woocommerce_before_delete_order', function ($id) {
            foreach (self::of((int) $id) as $p) self::erase($p);
        });
        // Vóór de bankgegevens die WooCommerce zelf in de mail zet.
        add_action('woocommerce_email_before_order_table', [self::class, 'mail_button'], 5, 3);

        SSC_Module::section('betaalbewijs', 'Te controleren', [self::class, 'page']);
        SSC_Module::action('proof_paid', fn($in) => self::paid(absint($in['order'] ?? 0), get_current_user_id(), ($in['till'] ?? '') === '1'));
        SSC_Module::action('proof_reject', fn($in) => self::reject(absint($in['proof'] ?? 0), SSC_Module::text($in['reason'] ?? '', 12), get_current_user_id()));
        SSC_Module::action('proof_move', fn($in) => self::move(absint($in['proof'] ?? 0), absint($in['order'] ?? 0), get_current_user_id()));
        SSC_Module::action('proof_delete', fn($in) => self::delete(absint($in['proof'] ?? 0), get_current_user_id()));
        SSC_Module::action('proof_add', function ($in) {
            [, $new] = self::add(self::staff_order(absint($in['order'] ?? 0))->get_id(), 'winkel', self::uploaded(), null, get_current_user_id());
            return $new ? 'Toegevoegd.' : 'Dit bestand hing er al aan.';
        });
        add_action('admin_post_ssc_proof', [self::class, 'show']);
        add_action('admin_post_nopriv_ssc_proof', 'auth_redirect');
        add_action('add_meta_boxes', function ($screen, $post) {
            if (!function_exists('wc_get_page_screen_id') || !in_array($screen, ['shop_order', wc_get_page_screen_id('shop-order')], true) || !current_user_can(SSC_Admin::CAP)) return;
            if (!self::ours($post instanceof WC_Order ? $post : wc_get_order($post->ID ?? 0))) return;
            add_meta_box('ssc_proof', 'Betaalbewijs', [self::class, 'box'], $screen, 'side', 'high');
            SSC_Admin::style();
        }, 10, 2);
        SSC_Module::todo(function () {
            global $wpdb;
            $list = [];
            $n = (int) $wpdb->get_var('SELECT COUNT(DISTINCT order_id) FROM ' . self::t() . " WHERE status='new'");
            if ($n) $list[] = [$n === 1 ? '1 bestelling met een betaalbewijs wacht op controle' : "$n bestellingen met een betaalbewijs wachten op controle", 'Kijk op de bank of het geld er staat.', 'Controleren', SSC_Admin::url('betaalbewijs')];
            if (!SSC_Proof_File::dir()) $list[] = ['Klanten kunnen geen betaalbewijs uploaden', 'Er is nog geen veilige map voor de bestanden.', 'Bekijken', SSC_Admin::url('betaalbewijs')];
            return $list;
        });
    }
}

SSC_Module::register('betaalbewijs', 'Betaalbewijs bij een bestelling', [SSC_Proof::class, 'boot']);
