<?php
/**
 * Eigen tabellen van SleepStore Core en de kleine bewerkingen erop. Tijden zijn Unix seconden.
 *
 *   ssc_phone      index: genormaliseerd nummer per account en per bestelling. billing_phone zelf blijft altijd staan.
 *   ssc_customer   per WooCommerce klant: bevestigd nummer (uniek), bevestigde mail en toestemmingen.
 *   ssc_challenge  lopende codes; het token en de code staan er alleen gehasht in.
 *   ssc_message    elk bericht en elke mailcode: voor limieten, kosten en bezorgstatus. Nooit de inhoud.
 *   ssc_checkout   één bestelling per checkout id.
 *   ssc_log        wie koppelde wat, en pogingen op bestelnummer.
 */

if (!defined('ABSPATH')) exit;

/** Fout met een code en tekst die naar de site mag. */
final class SSC_Error extends Exception {
    public function __construct(public string $slug, string $message, public int $status = 400, public array $extra = []) {
        parent::__construct($message);
    }
    public function rest(): WP_Error {
        return new WP_Error($this->slug, $this->getMessage(), ['status' => $this->status] + $this->extra);
    }
}

final class SSC_Store {
    /** Staat voor elke logregel zolang iemand anders dan een medewerker zelf wijzigt, zie modules/claude. */
    public static string $via = '';

    const DB_VERSION = '2';

    const DEFAULTS = [
        'countries' => ['597', '31'],   // landen die een code via WhatsApp krijgen
        'code_hour' => 3,               // codes per nummer of mailadres per uur
        'code_day' => 5,                // en per 24 uur
        'visitor_day' => 5,             // verschillende nummers per bezoeker per 24 uur
        'ip_hour' => 20,                // verschillende nummers per internetadres per uur (mobiel internet deelt adressen)
        'day_cap' => 300,               // codes via WhatsApp per dag, alles samen
        'month_usd' => 15.0,            // maandlimiet voor alle WhatsApp berichten
        'price_usd' => ['31' => 0.05, '' => 0.0077], // per bericht; '' = alle andere landen, dus ook Suriname
        'price_marketing_usd' => ['31' => 0.16, '' => 0.0604], // aanbiedingen zijn veel duurder; Nederland is een ruime schatting
        'months' => 6,                  // langer stil: één keer extra bewijs
        'send' => [],                   // welke bestelberichten aan staan
        'modules' => ['login' => true], // schakelaars per onderdeel; niet genoemd is uit
    ];

    public static function t(string $name): string {
        global $wpdb;
        return $wpdb->prefix . 'ssc_' . $name;
    }

    /** Een instelling. Modules voegen hun eigen standaardwaarden toe met het filter ssc_defaults. */
    public static function setting(string $key) {
        $saved = get_option('ssc_settings');
        return is_array($saved) && array_key_exists($key, $saved) ? $saved[$key] : (self::DEFAULTS + apply_filters('ssc_defaults', []))[$key] ?? null;
    }

    public static function save(array $values): void {
        update_option('ssc_settings', $values + (array) get_option('ssc_settings', []), true);
    }

    public static function enabled(string $module): bool {
        return !empty(((array) self::setting('modules') + self::DEFAULTS['modules'])[$module]);
    }

    public static function install(): void {
        global $wpdb;
        require_once ABSPATH . 'wp-admin/includes/upgrade.php';
        $c = $wpdb->get_charset_collate();
        $t = [self::class, 't'];
        dbDelta("CREATE TABLE {$t('phone')} (
            source varchar(5) NOT NULL,
            ref_id bigint(20) unsigned NOT NULL,
            phone varchar(15) NOT NULL DEFAULT '',
            PRIMARY KEY  (source,ref_id),
            KEY phone (phone)
        ) $c;");
        dbDelta("CREATE TABLE {$t('customer')} (
            user_id bigint(20) unsigned NOT NULL,
            phone varchar(15) DEFAULT NULL,
            phone_at bigint(20) unsigned NOT NULL DEFAULT 0,
            phone_since bigint(20) unsigned NOT NULL DEFAULT 0,
            staff_phone varchar(15) DEFAULT NULL,
            staff_at bigint(20) unsigned NOT NULL DEFAULT 0,
            email_at bigint(20) unsigned NOT NULL DEFAULT 0,
            email_set bigint(20) unsigned NOT NULL DEFAULT 0,
            wa_ok bigint(20) unsigned NOT NULL DEFAULT 0,
            mail_ok bigint(20) unsigned NOT NULL DEFAULT 0,
            PRIMARY KEY  (user_id),
            UNIQUE KEY phone (phone),
            KEY staff_phone (staff_phone)
        ) $c;");
        dbDelta("CREATE TABLE {$t('challenge')} (
            id char(64) NOT NULL,
            channel varchar(4) NOT NULL,
            target varchar(190) NOT NULL,
            purpose varchar(10) NOT NULL,
            user_id bigint(20) unsigned NOT NULL DEFAULT 0,
            parent char(64) DEFAULT NULL,
            code_hash char(64) NOT NULL,
            tries tinyint(3) unsigned NOT NULL DEFAULT 0,
            proofs tinyint(3) unsigned NOT NULL DEFAULT 0,
            state varchar(10) NOT NULL DEFAULT '',
            created bigint(20) unsigned NOT NULL,
            verified bigint(20) unsigned NOT NULL DEFAULT 0,
            consumed bigint(20) unsigned NOT NULL DEFAULT 0,
            PRIMARY KEY  (id),
            KEY created (created)
        ) $c;");
        dbDelta("CREATE TABLE {$t('message')} (
            id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
            channel varchar(4) NOT NULL,
            kind varchar(20) NOT NULL,
            target varchar(190) NOT NULL DEFAULT '',
            visitor char(64) DEFAULT NULL,
            ip char(64) DEFAULT NULL,
            dedupe varchar(60) DEFAULT NULL,
            staff varchar(40) NOT NULL DEFAULT '',
            status varchar(10) NOT NULL DEFAULT 'reserved',
            wamid varchar(190) DEFAULT NULL,
            error int(11) NOT NULL DEFAULT 0,
            cost int(10) unsigned NOT NULL DEFAULT 0,
            created bigint(20) unsigned NOT NULL,
            PRIMARY KEY  (id),
            UNIQUE KEY dedupe (dedupe),
            KEY target (target,created),
            KEY created (created),
            KEY wamid (wamid)
        ) $c;");
        dbDelta("CREATE TABLE {$t('checkout')} (
            checkout_id char(36) NOT NULL,
            order_id bigint(20) unsigned NOT NULL DEFAULT 0,
            created bigint(20) unsigned NOT NULL,
            PRIMARY KEY  (checkout_id)
        ) $c;");
        dbDelta("CREATE TABLE {$t('log')} (
            id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
            type varchar(20) NOT NULL,
            subject varchar(190) NOT NULL DEFAULT '',
            user_id bigint(20) unsigned NOT NULL DEFAULT 0,
            staff_id bigint(20) unsigned NOT NULL DEFAULT 0,
            note varchar(190) NOT NULL DEFAULT '',
            created bigint(20) unsigned NOT NULL,
            PRIMARY KEY  (id),
            KEY type (type,subject,created)
        ) $c;");
        // Accounts van vóór dit moment kunnen nog geen bevestigd nummer hebben; zie SSC_Login::resolve_phone.
        add_option('ssc_since', time(), '', false);
        // Alleen als alles er staat: anders probeert het volgende verzoek het opnieuw.
        $names = ['phone', 'customer', 'challenge', 'message', 'checkout', 'log'];
        foreach ($names as $n) if ($wpdb->get_var($wpdb->prepare('SHOW TABLES LIKE %s', $wpdb->esc_like(self::t($n)))) !== self::t($n)) return;
        update_option('ssc_db', self::DB_VERSION, true);
    }

    /** Voert $fn uit terwijl niemand anders hetzelfde slot heeft. Een slot van de database zelf, dus ook over servers heen. */
    public static function lock(string $name, callable $fn) {
        global $wpdb;
        $key = 'ssc_' . md5(DB_NAME . $wpdb->prefix . $name);
        if ((string) $wpdb->get_var($wpdb->prepare('SELECT GET_LOCK(%s, 5)', $key)) !== '1') {
            throw new SSC_Error('ssc_busy', 'Het is even druk. Probeer het zo opnieuw.', 503);
        }
        try {
            return $fn();
        } finally {
            $wpdb->query($wpdb->prepare('SELECT RELEASE_LOCK(%s)', $key));
        }
    }

    /** Bestelling zoals hij nu in de database staat. Binnen een slot nodig: wc_get_order geeft anders een kopie van voor het wachten. */
    public static function fresh_order(int $id): ?WC_Order {
        wc_get_container()->get(Automattic\WooCommerce\Caches\OrderCache::class)->remove($id);
        clean_post_cache($id);
        $table = wc_get_container()->get(Automattic\WooCommerce\Internal\DataStores\Orders\OrdersTableDataStore::class);
        if (method_exists($table, 'clear_cached_data')) $table->clear_cached_data([$id]);
        $o = wc_get_order($id);
        return $o instanceof WC_Order ? $o : null;
    }

    /** Schrijft of stopt met een fout; $wpdb meldt fouten anders alleen stil als false. */
    public static function run(string $sql, ...$args): int {
        global $wpdb;
        $n = $wpdb->query($args ? $wpdb->prepare($sql, ...$args) : $sql);
        if ($n === false) throw new SSC_Error('ssc_db', 'Er ging iets mis. Probeer het opnieuw.', 500);
        return (int) $n;
    }

    public static function log(string $type, string $subject = '', int $user_id = 0, string $note = '', int $staff_id = 0): void {
        self::run('INSERT INTO ' . self::t('log') . ' (type, subject, user_id, staff_id, note, created) VALUES (%s,%s,%d,%d,%s,%d)', $type, mb_substr($subject, 0, 190), $user_id, $staff_id, mb_substr(self::$via . $note, 0, 190), time());
    }

    // Klanten

    /** Klanten bij wie de winkel dit nummer heeft losgemaakt (logregel 'staff_unlink'). Het nummer opent hun account niet meer. */
    public static function unlinked(string $phone): array {
        global $wpdb;
        return array_map('intval', $wpdb->get_col($wpdb->prepare('SELECT DISTINCT user_id FROM ' . self::t('log') . " WHERE type='staff_unlink' AND subject=%s", $phone)));
    }

    /** Opnieuw gekoppeld door de winkel, of door de klant zelf bevestigd: losmaken geldt niet meer. */
    public static function relink(int $user_id, string $phone): void {
        self::run('UPDATE ' . self::t('log') . " SET type='staff_unlink_oud' WHERE type='staff_unlink' AND subject=%s AND user_id=%d", $phone, $user_id);
    }

    public static function customer(int $user_id): object {
        global $wpdb;
        $row = $wpdb->get_row($wpdb->prepare('SELECT * FROM ' . self::t('customer') . ' WHERE user_id=%d', $user_id));
        return $row ?: (object) ['user_id' => $user_id, 'phone' => null, 'phone_at' => 0, 'phone_since' => 0, 'staff_phone' => null, 'staff_at' => 0, 'email_at' => 0, 'email_set' => 0, 'wa_ok' => 0, 'mail_ok' => 0];
    }

    /** Zet kolommen (vaste namen uit de code) voor een klant. */
    public static function set_customer(int $user_id, array $cols): void {
        self::run('INSERT IGNORE INTO ' . self::t('customer') . ' (user_id) VALUES (%d)', $user_id);
        foreach ($cols as $col => $value) {
            if ($value === null) self::run('UPDATE ' . self::t('customer') . " SET $col=NULL WHERE user_id=%d", $user_id);
            else self::run('UPDATE ' . self::t('customer') . " SET $col=" . (is_int($value) ? '%d' : '%s') . ' WHERE user_id=%d', $value, $user_id);
        }
    }

    public static function owner(string $phone): int {
        global $wpdb;
        return (int) $wpdb->get_var($wpdb->prepare('SELECT user_id FROM ' . self::t('customer') . ' WHERE phone=%s', $phone));
    }

    // Index van nummers

    public static function index(string $source, int $ref_id, string $raw): void {
        if (trim($raw) === '') {
            self::unindex($source, $ref_id);
            return;
        }
        $p = SSC_Phone::normalize($raw);
        self::run('REPLACE INTO ' . self::t('phone') . ' (source, ref_id, phone) VALUES (%s,%d,%s)', $source, $ref_id, $p['digits'] ?? '');
    }

    public static function unindex(string $source, int $ref_id): void {
        self::run('DELETE FROM ' . self::t('phone') . ' WHERE source=%s AND ref_id=%d', $source, $ref_id);
    }

    /** Houdt de index bij, wie het nummer ook wijzigt: site, kassa (REST) of het WordPress beheer. */
    public static function hooks(): void {
        $quiet = function (callable $fn) {
            // De index mag het opslaan van een klant of bestelling nooit tegenhouden.
            try { $fn(); } catch (Throwable $e) { error_log('[sleepstore-core] index: ' . get_class($e)); }
        };
        $meta = function ($id, $user_id, $key, $value) use ($quiet) {
            if ($key === 'billing_phone') $quiet(fn() => self::index('user', (int) $user_id, is_scalar($value) ? (string) $value : ''));
        };
        add_action('added_user_meta', $meta, 10, 4);
        add_action('updated_user_meta', $meta, 10, 4);
        add_action('deleted_user_meta', function ($ids, $user_id, $key) use ($quiet) {
            if ($key === 'billing_phone') $quiet(fn() => self::unindex('user', (int) $user_id));
        }, 10, 3);
        add_action('deleted_user', function ($user_id) use ($quiet) {
            $quiet(function () use ($user_id) {
                self::unindex('user', (int) $user_id);
                self::run('DELETE FROM ' . self::t('customer') . ' WHERE user_id=%d', $user_id);
            });
        });
        $order = function ($id, $o = null) use ($quiet) {
            $o = $o instanceof WC_Order ? $o : wc_get_order($id);
            if ($o instanceof WC_Order) $quiet(fn() => self::index('order', $o->get_id(), (string) $o->get_billing_phone()));
        };
        add_action('woocommerce_new_order', $order, 10, 2);
        add_action('woocommerce_update_order', $order, 10, 2);
        add_action('woocommerce_delete_order', fn($id) => $quiet(fn() => self::unindex('order', (int) $id)));
    }

    /** Alle ingetypte nummers uit WooCommerce, alleen lezen. */
    private static function raw_phones(): array {
        global $wpdb;
        $hpos = class_exists(Automattic\WooCommerce\Utilities\OrderUtil::class) && Automattic\WooCommerce\Utilities\OrderUtil::custom_orders_table_usage_is_enabled();
        $orders = $hpos
            ? "SELECT a.order_id id, a.phone FROM {$wpdb->prefix}wc_order_addresses a JOIN {$wpdb->prefix}wc_orders o ON o.id=a.order_id AND o.type='shop_order' WHERE a.address_type='billing' AND a.phone<>''"
            : "SELECT p.ID id, m.meta_value phone FROM {$wpdb->posts} p JOIN {$wpdb->postmeta} m ON m.post_id=p.ID AND m.meta_key='_billing_phone' WHERE p.post_type='shop_order' AND m.meta_value<>''";
        return [
            'user' => $wpdb->get_results("SELECT m.user_id id, m.meta_value phone FROM {$wpdb->usermeta} m JOIN {$wpdb->users} u ON u.ID=m.user_id WHERE m.meta_key='billing_phone' AND m.meta_value<>''"),
            'order' => $wpdb->get_results($orders),
        ];
    }

    /**
     * De index vullen uit wat er al is. $write false = proefronde: alleen aantallen, er verandert niets.
     * Herhaalbaar. Raakt billing_phone nooit aan en voegt nooit klanten samen.
     */
    public static function backfill(bool $write): array {
        $out = [];
        foreach (self::raw_phones() as $source => $rows) {
            $n = ['totaal' => count($rows), 'mobiel' => 0, 'vast' => 0, 'onduidelijk' => 0, 'gedeeld' => 0];
            $seen = [];
            foreach ($rows as $r) {
                $p = SSC_Phone::normalize((string) $r->phone);
                $n[$p === null ? 'onduidelijk' : ($p['whatsapp'] ? 'mobiel' : 'vast')]++;
                if ($p) $seen[$p['digits']] = ($seen[$p['digits']] ?? 0) + 1;
                if ($write) self::index($source, (int) $r->id, (string) $r->phone);
            }
            $n['gedeeld'] = count(array_filter($seen, fn($x) => $x > 1));
            $n['verschillend'] = count($seen);
            $out[$source] = $n;
        }
        if ($write) update_option('ssc_backfill', time(), false);
        return $out;
    }

    /** Dagelijks: oude codes en persoonsgegevens in de tellingen opruimen. Aantallen en kosten blijven. */
    public static function cleanup(): void {
        $now = time();
        self::run('DELETE FROM ' . self::t('challenge') . ' WHERE created<%d', $now - 2 * DAY_IN_SECONDS);
        self::run('DELETE FROM ' . self::t('checkout') . ' WHERE created<%d', $now - 30 * DAY_IN_SECONDS);
        self::run('DELETE FROM ' . self::t('log') . " WHERE type='order_proof' AND created<%d", $now - 31 * DAY_IN_SECONDS);
        self::run('UPDATE ' . self::t('log') . " SET subject='', note='' WHERE created<%d AND subject<>'' AND type<>'staff_unlink'", $now - 365 * DAY_IN_SECONDS);
        self::run('UPDATE ' . self::t('message') . " SET target='', visitor=NULL, ip=NULL WHERE created<%d AND target<>''", $now - 30 * DAY_IN_SECONDS);
    }
}
