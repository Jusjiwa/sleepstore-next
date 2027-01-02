<?php
/**
 * Een betaalbewijs dat via WhatsApp binnenkomt. De klant tikt op de knop op het betaalscherm; het bericht noemt dan al het
 * bestelnummer en een korte code, en hij voegt zelf zijn foto of pdf toe.
 *
 * 1. Meta meldt het bericht (incoming). We schrijven het op en antwoorden meteen; de rest gebeurt op de achtergrond.
 * 2. Een minuut later (process) halen we het bestand op. Zo komen tekst en foto die los binnenkomen bij elkaar.
 * 3. Bestelnummer plus code wijst de bestelling aan, of een bestelnummer van iemand die we aan zijn nummer herkennen.
 *    Weten we het niet zeker, dan vragen we het, en staat het bewijs op de lijst "Nog te koppelen".
 *
 * Het nummer van de afzender bewaren we alleen hier, en nooit bij een account: vaak betaalt iemand anders. Wie alleen een
 * bestelnummer stuurt, hoort niet of dat bestaat of van wie het is.
 */

if (!defined('ABSPATH')) exit;

final class SSC_Proof_Inbox {
    const WAIT = 60;                     // seconden tot tekst en foto bij elkaar zijn
    const PER_DAY = 30;                  // berichten per afzender die we bekijken
    const MAX_BYTES = 8 * 1024 * 1024;   // foto's via WhatsApp zijn hooguit 5 MB
    const TRIES = 14;                    // samen bijna drie dagen: Meta bewaart een bestand 7 dagen
    const KEEP = 8 * DAY_IN_SECONDS;     // Meta herhaalt een melding tot 7 dagen; daarna weg
    const GUESSES = 5;                   // zoveel bestellingen met een foute code per afzender per dag
    const HELP = 'https://wa.me/31850602269'; // klantenservice, hier antwoordt een mens

    private static function t(): string {
        return SSC_Store::t('inbox');
    }

    // 1. Binnen

    public static function incoming(array $m): void {
        global $wpdb;
        $type = is_string($m['type'] ?? null) ? $m['type'] : '';
        $id = is_string($m['id'] ?? null) ? $m['id'] : '';
        // Wie een gebruikersnaam heeft, kan zijn nummer verbergen. Dan komt er een code van Meta voor in de plaats.
        $from = is_string($m['from'] ?? null) && $m['from'] !== '' ? $m['from'] : ($m['from_user_id'] ?? '');
        if (!is_string($from) || !preg_match('/^(\d{7,15}|[A-Z]{2}\.[A-Za-z0-9]{1,128})$/D', $from) || $id === '' || strlen($id) > 190) return;
        if (in_array($type, ['', 'reaction', 'system', 'unsupported'], true)) return;
        $file = in_array($type, ['image', 'document'], true) && is_scalar($m[$type]['id'] ?? null) ? (string) $m[$type]['id'] : '';
        $choice = $m['interactive']['button_reply']['id'] ?? null;
        $text = $m['text']['body'] ?? $m[$type]['caption'] ?? (is_scalar($choice) ? "#$choice" : '');
        $since = (int) $wpdb->get_var($wpdb->prepare('SELECT COUNT(*) FROM ' . self::t() . ' WHERE sender=%s AND created>%d', $from, time() - DAY_IN_SECONDS));
        if ($since >= self::PER_DAY) return;
        $new = SSC_Store::run('INSERT IGNORE INTO ' . self::t() . ' (wamid, sender, body, media, created) VALUES (%s,%s,%s,%s,%d)', $id, $from, SSC_Module::text($text, 500), substr($file, 0, 60), time());
        if ($new) self::later($from, self::WAIT);
    }

    private static function later(string $sender, int $seconds, int $attempt = 1): void {
        as_schedule_single_action(time() + $seconds, 'ssc_proof_inbox', [$sender, $attempt], 'sleepstore-core');
    }

    /** Ruimt oude berichten op, en pakt op wat door een storing is blijven liggen. */
    public static function daily(): void {
        global $wpdb;
        SSC_Store::run('DELETE FROM ' . self::t() . " WHERE status='done' AND created<%d", time() - self::KEEP);
        foreach ($wpdb->get_col($wpdb->prepare('SELECT DISTINCT sender FROM ' . self::t() . " WHERE status='new' AND created<%d LIMIT 100", time() - HOUR_IN_SECONDS)) as $sender) self::later($sender, 0);
    }

    // 2. Ophalen

    private static function rows(string $sender, string $status, int $since = 0): array {
        global $wpdb;
        return $wpdb->get_results($wpdb->prepare('SELECT * FROM ' . self::t() . ' WHERE sender=%s AND status=%s AND created>=%d ORDER BY id', $sender, $status, $since));
    }

    /** Opgehaalde bestanden die nog nergens bij hangen. */
    private static function waiting(string $sender, int $since): array {
        global $wpdb;
        return $wpdb->get_results($wpdb->prepare('SELECT * FROM ' . self::t() . " WHERE sender=%s AND file<>'' AND created>=%d ORDER BY id", $sender, $since));
    }

    private static function set(object $row, string $sql, ...$args): void {
        SSC_Store::run('UPDATE ' . self::t() . " SET $sql WHERE id=%d", ...[...$args, (int) $row->id]);
    }

    /** Alles wat deze afzender stuurde sinds de vorige keer. */
    public static function process(string $sender, int $attempt = 1, ?int $now = null): void {
        $now ??= time();
        try {
            SSC_Store::lock("inbox:$sender", fn() => self::handle($sender, $attempt, $now));
        } catch (Throwable $e) {
            error_log('[sleepstore-core] bewijs via WhatsApp: ' . get_class($e));
            SSC_Admin::failed('inbox:' . $e->getLine());
            if ($attempt < self::TRIES) self::later($sender, 300 * $attempt * $attempt, $attempt + 1);
        }
    }

    private static function handle(string $sender, int $attempt, int $now): void {
        $new = self::rows($sender, 'new');
        // Komt er nog steeds iets bij, dan wachten: voor het laatste bericht staat zelf ook een taak klaar.
        if (!$new || ((int) end($new)->created > $now - self::WAIT + 15 && (int) $new[0]->created > $now - 300)) return;
        $bad = $again = false;
        foreach ($new as $row) {
            if ($row->media === '' || $row->file !== '') continue;
            $got = self::fetch($row);
            if ($got === null && $attempt < self::TRIES) $again = true;
            elseif (!$got) $bad = true;
        }
        if ($again) { // de tekst blijft liggen tot het bestand er is
            self::later($sender, 300 * $attempt * $attempt, $attempt + 1);
            return;
        }
        $texts = implode("\n", array_column($new, 'body'));
        $waiting = self::waiting($sender, $now - DAY_IN_SECONDS);
        $found = self::refs($texts, $sender);
        // De tekst kan al eerder zijn gekomen: eerst de knop, even zoeken, dan pas de foto.
        if (!$found['any'] && $waiting) $found = self::refs(implode("\n", array_column(self::rows($sender, 'done', $now - HOUR_IN_SECONDS), 'body')), $sender);
        [$text, $buttons] = self::decide($sender, $waiting, $found, $bad, $now);
        // Pas nu: ging er onderweg iets mis, dan begint de volgende poging gewoon opnieuw.
        SSC_Store::run('UPDATE ' . self::t() . " SET status=IF(file='','done','wait') WHERE sender=%s AND status='new' AND id<=%d", $sender, (int) end($new)->id);
        if ($text !== '') SSC_WhatsApp::reply($sender, end($new)->wamid, $text, $buttons);
    }

    /** Waar = opgehaald en bewaard, null = straks nog eens, onwaar = niet te gebruiken. */
    private static function fetch(object $row): ?bool {
        $raw = SSC_WhatsApp::media($row->media, self::MAX_BYTES);
        if (!is_string($raw)) return $raw;
        try {
            [$mime, $data] = SSC_Proof_File::clean($raw, self::MAX_BYTES);
            $file = SSC_Proof_File::store($data);
        } catch (SSC_Error $e) {
            return $e->status === 503 ? null : false;
        }
        self::set($row, "file=%s, mime=%s, hash=%s", $file, $mime, hash('sha256', $raw));
        SSC_WhatsApp::forget_media($row->media);
        return true;
    }

    // 3. Welke bestelling

    /** Hoort dit nummer bij de klant van deze bestelling? */
    private static function knows(string $sender, WC_Order $o): bool {
        if (!ctype_digit($sender)) return false;
        $user = SSC_Store::owner($sender);
        return ($user && $user === (int) $o->get_customer_id()) || (SSC_Phone::normalize((string) $o->get_billing_phone())['digits'] ?? '') === $sender;
    }

    /** Bestelnummers in een tekst. 'sure' mag meteen gekoppeld, 'guess' is alleen een voorstel voor de medewerker. */
    private static function refs(string $text, string $sender): array {
        $out = ['any' => false, 'sure' => [], 'guess' => 0];
        preg_match_all('/\bcode\W{0,3}([A-Z0-9]{4})\b/i', $text, $c);
        $codes = array_map('strtoupper', array_slice($c[1], 0, 3));
        $tries = 'ssc_ml_' . md5("code:$sender"); // foute codes van deze afzender, een dag lang
        $plain = (string) preg_replace('/\bcode\W{0,3}[A-Z0-9]{4}\b/i', ' ', $text);
        preg_match_all('/(?<![\d.,+])#?(\d{2,9})(?![\d]|[.,]\d)/', $plain, $n);
        foreach (array_slice(array_unique($n[1]), 0, 10) as $number) {
            $out['any'] = true;
            $o = SSC_Proof::by_number((int) $number);
            if (!$o) continue;
            $ok = self::knows($sender, $o);
            // Wie codes zit te raden, krijgt geen antwoord meer op een code. Zijn bewijs gaat naar een medewerker.
            if (!$ok && $codes && ($wrong = (int) get_transient($tries)) < self::GUESSES) {
                foreach ($codes as $code) $ok = $ok || hash_equals(SSC_Proof::short_code($o), $code);
                if (!$ok) set_transient($tries, $wrong + 1, DAY_IN_SECONDS);
            }
            if ($ok) $out['sure'][] = $o->get_id();
            elseif (!$out['guess']) $out['guess'] = $o->get_id();
        }
        return $out;
    }

    /** Bestellingen van deze afzender waar nog een bewijs bij hoort: eerst zonder bewijs, anders met, anders net vervallen. */
    private static function open_orders(string $sender): array {
        global $wpdb;
        if (!ctype_digit($sender)) return [];
        $ids = $wpdb->get_col($wpdb->prepare('SELECT ref_id FROM ' . SSC_Store::t('phone') . " WHERE phone=%s AND source='order' ORDER BY ref_id DESC LIMIT 50", $sender));
        $user = SSC_Store::owner($sender);
        if ($user) $ids = array_merge($ids, wc_get_orders(['type' => 'shop_order', 'customer_id' => $user, 'limit' => 50, 'return' => 'ids']));
        $orders = array_filter(array_map('wc_get_order', array_unique(array_map('intval', $ids))), fn($o) => SSC_Proof::ours($o) && self::knows($sender, $o));
        $unpaid = array_filter($orders, fn($o) => $o->has_status(['pending', 'on-hold']));
        $gone = array_filter($orders, fn($o) => SSC_Expire::expired($o) && (int) $o->get_meta('_ssc_closed_at') > time() - SSC_Proof::LINK_DAYS * DAY_IN_SECONDS);
        return array_values(array_filter($unpaid, fn($o) => !SSC_Proof::live($o->get_id())) ?: $unpaid ?: $gone);
    }

    /** Koppelt wat zeker is, en geeft het antwoord aan de afzender: [tekst, knoppen]. */
    private static function decide(string $sender, array $waiting, array $found, bool $bad, int $now): array {
        if (!$waiting) {
            if ($bad) return [SSC_Proof_File::UNREADABLE, []];
            if ($found['any']) return ['Stuur nu een foto, schermafbeelding of pdf van je betaalbewijs.', []];
            return [self::once('inbox_help', $sender) ? 'Op dit nummer antwoordt een computer. Stuur hier alleen je betaalbewijs, als foto of pdf. Vragen? Stuur een bericht naar ' . self::HELP . ' of bel 468 000.' : '', []];
        }
        $seen = 'Dank je wel. We hebben je betaalbewijs ontvangen en zoeken er de bestelling bij.';
        $to = $found['sure'];
        $own = $to || $found['guess'] ? [] : self::open_orders($sender);
        // Een bestelnummer van iemand anders, of een getal dat we niet kennen. Heeft de afzender zelf één open bestelling, dan is dat getal
        // meestal het bedrag.
        if (!$to && $found['any'] && count($own) !== 1) {
            foreach ($waiting as $row) self::set($row, 'order_id=%d', $found['guess']);
            return [$seen, []];
        }
        if (!$to) {
            if (count($own) !== 1) {
                if (array_filter($waiting, fn($r) => $r->asked)) return ['', []]; // al gevraagd; de winkel ziet hem op de lijst
                foreach ($waiting as $row) self::set($row, 'asked=1');
                $pick = [];
                foreach (count($own) <= 3 ? $own : [] as $o) $pick[$o->get_id()] = 'Bestelling ' . $o->get_order_number();
                return [$pick ? 'Dank je wel. Bij welke bestelling hoort dit betaalbewijs?' : 'Dank je wel. Bij welke bestelling hoort dit betaalbewijs? Stuur het bestelnummer.', $pick];
            }
            $to = [$own[0]->get_id()];
        }
        $done = [];
        foreach ($waiting as $row) {
            $linked = array_filter($to, fn($id) => self::link($row, $id));
            $done = array_merge($done, $linked);
            // Al betaald, of te veel bewijzen: een medewerker kijkt ernaar.
            if (count($linked) < count($to)) self::set($row, 'order_id=%d', array_values(array_diff($to, $linked))[0]);
            else self::finish($row);
        }
        if (!$done) return [$seen, []];
        $numbers = array_map(fn($id) => (string) wc_get_order($id)->get_order_number(), array_values(array_unique($done)));
        return ['Dank je wel. We hebben je betaalbewijs voor bestelling ' . implode(' en ', $numbers) . ' ontvangen en controleren je betaling. Klopt het bestelnummer niet? Stuur een bericht naar ' . self::HELP, []];
    }

    private static function once(string $what, string $sender): bool {
        $k = 'ssc_ml_' . md5("$what:$sender");
        if (get_transient($k)) return false;
        set_transient($k, 1, DAY_IN_SECONDS);
        return true;
    }

    private static function link(object $row, int $order_id, int $staff = 0): bool {
        $data = SSC_Proof_File::read($row->file);
        if ($data === null) return false;
        try {
            SSC_Proof::add($order_id, 'whatsapp', $data, null, $staff, $row->hash);
            return true;
        } catch (SSC_Error $e) {
            if ($staff || $e->status === 503) throw $e;
            return false;
        }
    }

    /** Het bewijs hangt bij een bestelling; hier hoeft niets te blijven. */
    private static function finish(object $row): void {
        self::set($row, "status='done', file='', body=''");
        SSC_Proof_File::delete($row->file);
    }

    // Annuleren

    /** Ligt er nog een bewijs dat bij deze bestelling kan horen? Dan vervalt hij niet. */
    public static function maybe(WC_Order $o): bool {
        global $wpdb;
        $phone = SSC_Phone::normalize((string) $o->get_billing_phone())['digits'] ?? '-';
        return (bool) $wpdb->get_var($wpdb->prepare('SELECT 1 FROM ' . self::t() . " WHERE (file<>'' OR (status='new' AND media<>'')) AND (order_id=%d OR sender=%s) LIMIT 1", $o->get_id(), $phone));
    }

    // Beheer

    public static function file(int $id): ?object {
        global $wpdb;
        return $wpdb->get_row($wpdb->prepare('SELECT * FROM ' . self::t() . " WHERE id=%d AND file<>''", $id));
    }

    private static function count(): int {
        global $wpdb;
        return (int) $wpdb->get_var('SELECT COUNT(*) FROM ' . self::t() . " WHERE file<>''");
    }

    public static function page(): void {
        global $wpdb;
        $rows = array_map(function ($r) use ($wpdb) {
            $o = $r->order_id ? wc_get_order((int) $r->order_id) : null;
            $said = trim(implode(' ', array_column($wpdb->get_results($wpdb->prepare('SELECT body FROM ' . self::t() . " WHERE sender=%s AND body<>'' AND created BETWEEN %d AND %d ORDER BY id", $r->sender, $r->created - HOUR_IN_SECONDS, $r->created + DAY_IN_SECONDS)), 'body')));
            $hint = $o instanceof WC_Order ? '<p>Misschien bestelling ' . esc_html($o->get_order_number() . ', ' . SSC_Proof::amount($o) . ($o->is_paid() ? ', al betaald' : '')) . '</p>' : '';
            $id = '<input type="hidden" name="inbox" value="' . (int) $r->id . '">';
            return [
                SSC_Module::date((int) $r->created),
                ctype_digit($r->sender) ? SSC_Phone::display($r->sender) : 'Nummer verborgen',
                ['html' => esc_html(mb_substr($said, 0, 200)) . $hint],
                ['html' => '<a href="' . esc_url(admin_url("admin-post.php?action=ssc_proof&inbox=$r->id")) . '" target="_blank" rel="noopener">' . ($r->mime === 'application/pdf' ? 'Pdf downloaden' : 'Bekijken') . '</a>'],
                ['html' => '<div class="ssc-knoppen">' . SSC_Module::popup('Koppelen', 'Bij welke bestelling?', SSC_Module::form('inbox_link', $id . '<label>Bestelnummer <input name="order" type="number" min="1" required value="' . ($r->order_id ?: '') . '"></label>', 'Koppelen', true), 'button')
                    . SSC_Module::popup('Weggooien', 'Dit bestand weggooien?', SSC_Module::form('inbox_delete', $id, 'Weggooien', true), 'link', 'Dit kan niet terug.') . '</div>'],
            ];
        }, $wpdb->get_results('SELECT * FROM ' . self::t() . " WHERE file<>'' ORDER BY id LIMIT 50"));
        SSC_Module::table(['Ontvangen', 'Van', 'Bericht', 'Bewijs', ''], $rows, 'Alles is gekoppeld.');
    }

    public static function staff_link(int $id, int $order_id, int $staff): string {
        $row = self::file($id) ?? throw new SSC_Error('ssc_proof_gone', 'Dit bewijs is er niet meer. Ververs de pagina.');
        if (!SSC_Proof::by_number($order_id)) throw new SSC_Error('ssc_order', 'Deze bestelling van de nieuwe site bestaat niet.');
        if (!self::link($row, $order_id, $staff)) throw new SSC_Error('ssc_proof_gone', 'Dit bestand is er niet meer.');
        self::finish($row);
        return 'Gekoppeld.';
    }

    public static function staff_delete(int $id, int $staff): string {
        $row = self::file($id) ?? throw new SSC_Error('ssc_proof_gone', 'Dit bewijs is er niet meer. Ververs de pagina.');
        self::finish($row);
        SSC_Store::log('proof_deleted', ctype_digit($row->sender) ? $row->sender : '', 0, 'Via WhatsApp, niet gekoppeld', $staff);
        return 'Weggegooid.';
    }

    public static function boot(): void {
        SSC_Module::tables('bewijs_inbox', '1', fn($c) => ['inbox' => 'CREATE TABLE ' . self::t() . " (
            id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
            wamid varchar(190) NOT NULL,
            sender varchar(140) NOT NULL,
            status varchar(6) NOT NULL DEFAULT 'new',
            body varchar(500) NOT NULL DEFAULT '',
            media varchar(60) NOT NULL DEFAULT '',
            file varchar(40) NOT NULL DEFAULT '',
            mime varchar(20) NOT NULL DEFAULT '',
            hash varchar(64) NOT NULL DEFAULT '',
            order_id bigint(20) unsigned NOT NULL DEFAULT 0,
            asked tinyint(1) NOT NULL DEFAULT 0,
            created bigint(20) unsigned NOT NULL,
            PRIMARY KEY  (id),
            UNIQUE KEY wamid (wamid),
            KEY sender (sender,created),
            KEY status (status)
        ) $c;"]);
        add_action('ssc_wa_message', [self::class, 'incoming']);
        add_action('ssc_proof_inbox', [self::class, 'process'], 10, 2);
        add_filter('ssc_order_held', fn($held, $o) => $held || self::maybe($o), 10, 2);
        add_action('ssc_daily', [self::class, 'daily']);
        add_action('init', fn() => SSC_Module::section('betaalbewijs', 'Nog te koppelen, via WhatsApp', [self::class, 'page']), 9);
        SSC_Module::action('inbox_link', fn($in) => self::staff_link(absint($in['inbox'] ?? 0), absint($in['order'] ?? 0), get_current_user_id()));
        SSC_Module::action('inbox_delete', fn($in) => self::staff_delete(absint($in['inbox'] ?? 0), get_current_user_id()));
        SSC_Module::todo(function () {
            $n = self::count();
            return $n ? [[$n === 1 ? '1 betaalbewijs via WhatsApp hoort nog bij geen bestelling' : "$n betaalbewijzen via WhatsApp horen nog bij geen bestelling", 'Zoek de bestelling erbij.', 'Koppelen', SSC_Admin::url('betaalbewijs')]] : [];
        });
    }
}
