<?php
/**
 * Inloggen met een code via WhatsApp of mail, zonder wachtwoord. Eén route voor iedereen: het antwoord op een aanvraag is
 * hetzelfde of er nu een account is of niet. Pas wie de code heeft, krijgt iets te zien.
 *
 *   start     code sturen naar een nummer of mailadres
 *   verify    code controleren. Uitkomst: 'session' (ingelogd), 'name' (nieuw, vraag de naam) of 'proof' (extra bewijs)
 *   order     extra bewijs met een oud bestelnummer. Extra bewijs per mail is start + verify met het vorige token erbij
 *   complete  account maken met naam. Mag ook na 'proof': de klant begint dan opnieuw, zonder de oude bestellingen
 *
 * Wat een nummer mag openen (resolve_phone): een nummer is geen paspoort, het kan een nieuwe eigenaar hebben of ooit
 * verkeerd zijn ingetypt. Bij twijfel altijd 'proof' en niets tonen, ook geen naam.
 */

if (!defined('ABSPATH')) exit;

final class SSC_Login {
    const TTL = 600;        // code geldig
    const TRIES = 5;        // pogingen per code
    const NEXT_TTL = 1800;  // tijd om het af te maken na een goede code
    const PROOF_TRIES = 3;  // bestelnummers per code
    const PROOF_MONTH = 5;  // bestelnummers per nummer per 30 dagen: bestelnummers zijn te raden

    // Codes

    /** Maakt een code, verstuurt hem en geeft het token waarmee de site verder kan. */
    public static function start(string $channel, string $target, array $o = []): array {
        $token = bin2hex(random_bytes(32));
        $id = hash('sha256', $token);
        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $hash = fn($v) => is_string($v) && preg_match('/^[0-9a-f]{64}$/D', $v) ? $v : null;
        $message = SSC_WhatsApp::reserve_code($channel, $target, $hash($o['visitor'] ?? null), $hash($o['ip'] ?? null));
        SSC_Store::run('INSERT INTO ' . SSC_Store::t('challenge') . " (id, channel, target, purpose, user_id, parent, code_hash, created) VALUES (%s,%s,%s,%s,%d,NULLIF(%s,''),%s,%d)", $id, $channel, $target, $o['purpose'] ?? 'login', $o['user_id'] ?? 0, (string) ($o['parent'] ?? ''), self::code_hash($id, $code), time());
        $sent = $channel === 'wa' ? SSC_WhatsApp::send_template($target, 'code', [$code], $code) : self::mail_code($target, $code);
        SSC_WhatsApp::settle($message, $sent);
        if (!$sent['ok'] && $sent['code'] !== 'timeout') {
            SSC_Store::run('DELETE FROM ' . SSC_Store::t('challenge') . ' WHERE id=%s', $id);
            throw new SSC_Error('ssc_send', $channel === 'wa' ? 'Een code via WhatsApp lukt nu niet. Gebruik je e-mailadres.' : 'We konden de mail niet versturen. Probeer het zo opnieuw.', 503);
        }
        return ['token' => $token, 'expiresIn' => self::TTL, 'resendIn' => SSC_WhatsApp::RESEND];
    }

    private static function mail_code(string $to, string $code): array {
        $ok = SleepStore_Core::mail($to, 'Je inlogcode voor SleepStore', "Je inlogcode is: $code\n\nDe code is 10 minuten geldig. Wij vragen nooit om je code, ook niet via WhatsApp of aan de telefoon. Heb je dit niet aangevraagd? Dan kun je deze mail negeren.");
        return $ok ? ['ok' => true] : ['ok' => false, 'code' => 'mail'];
    }

    /** Met een sleutel uit wp-config.php: zes cijfers zijn uit een gewone hash zo terug te rekenen. */
    private static function code_hash(string $id, string $code): string {
        return hash_hmac('sha256', "$id:$code", wp_salt('auth') . 'ssc_code');
    }

    private static function row(string $token): ?object {
        global $wpdb;
        if (!preg_match('/^[0-9a-f]{64}$/D', $token)) return null;
        return $wpdb->get_row($wpdb->prepare('SELECT * FROM ' . SSC_Store::t('challenge') . ' WHERE id=%s AND consumed=0', hash('sha256', $token)));
    }

    /** Controleert een code. Elke poging telt vóór de vergelijking, zodat gelijktijdig raden niet meer kansen geeft. */
    private static function check(string $token, string $code, string $purpose, int $user_id = 0): object {
        $t = SSC_Store::t('challenge');
        $row = self::row($token);
        $wrong = new SSC_Error('ssc_code', 'Deze code klopt niet of is verlopen. Vraag een nieuwe code aan.', 401);
        if (!$row || $row->purpose !== $purpose || (int) $row->user_id !== $user_id) throw $wrong;
        // Al goedgekeurd: verder met een volgende stap, bijvoorbeeld als van twee codes de tweede fout was.
        if ((int) $row->verified > time() - self::NEXT_TTL) return $row;
        if ((int) $row->verified > 0) throw $wrong;
        if (!SSC_Store::run("UPDATE $t SET tries=tries+1 WHERE id=%s AND verified=0 AND consumed=0 AND tries<%d AND created>%d", $row->id, self::TRIES, time() - self::TTL)) throw $wrong;
        if (!hash_equals($row->code_hash, self::code_hash($row->id, preg_replace('/[^0-9]/', '', $code)))) throw $wrong;
        // Eén verzoek wint; een tweede met dezelfde goede code krijgt niets.
        if (!SSC_Store::run("UPDATE $t SET verified=%d WHERE id=%s AND verified=0", time(), $row->id)) throw $wrong;
        $row->verified = time();
        return $row;
    }

    /** Een token waarvan de code al goed was, voor de vervolgstappen. */
    private static function verified(string $token, string $channel = ''): object {
        $row = self::row($token);
        if (!$row || $row->purpose !== 'login' || ($channel !== '' && $row->channel !== $channel) || (int) $row->verified <= time() - self::NEXT_TTL) {
            throw new SSC_Error('ssc_expired', 'Dit duurde te lang. Vraag een nieuwe code aan.', 401);
        }
        return $row;
    }

    /** Verbruikt het token en een eventueel vorig token. False als een ander verzoek eerder was. */
    private static function consume(object $row): bool {
        $t = SSC_Store::t('challenge');
        if (!SSC_Store::run("UPDATE $t SET consumed=%d WHERE id=%s AND consumed=0", time(), $row->id)) return false;
        if ($row->parent) SSC_Store::run("UPDATE $t SET consumed=%d WHERE id=%s", time(), $row->parent);
        return true;
    }

    private static function must_consume(object $row): void {
        if (!self::consume($row)) throw new SSC_Error('ssc_expired', 'Dit is al verwerkt. Vraag een nieuwe code aan.', 409);
    }

    private static function set_state(object $row, string $state): array {
        SSC_Store::run('UPDATE ' . SSC_Store::t('challenge') . ' SET state=%s WHERE id=%s', $state, $row->id);
        return ['status' => $state];
    }

    private static function session(int $user_id): array {
        return ['status' => 'session'] + SleepStore_Core::session_of($user_id);
    }

    // Stappen

    /** Code via WhatsApp kan pas als de bestaande nummers zijn ingelezen: anders wordt een vaste klant een nieuwe klant. */
    public static function wa_ready(): bool {
        return SSC_WhatsApp::mode() !== 'off' && get_option('ssc_backfill');
    }

    public static function start_login(array $in): array {
        $o = ['visitor' => $in['visitor'] ?? null, 'ip' => $in['ip'] ?? null];
        if (($in['channel'] ?? '') === 'wa') {
            $phone = self::whatsapp_number((string) ($in['target'] ?? ''));
            if (!self::wa_ready()) throw new SSC_Error('ssc_send', 'Een code via WhatsApp lukt nu niet. Gebruik je e-mailadres.', 503);
            return self::start('wa', $phone, $o);
        }
        $mail = self::mail_address((string) ($in['target'] ?? ''));
        // Mail als extra bewijs bij een nummer dat al met een code is bevestigd.
        if (!empty($in['parent'])) $o['parent'] = self::verified((string) $in['parent'], 'wa')->id;
        return self::start('mail', $mail, $o);
    }

    public static function whatsapp_number(string $raw): string {
        $p = SSC_Phone::normalize($raw);
        if (!$p) throw new SSC_Error('ssc_phone', 'Vul een geldig telefoonnummer in, met landcode.');
        if (!$p['whatsapp']) throw new SSC_Error('ssc_phone', 'Dit lijkt een vast nummer. Vul je mobiele nummer met WhatsApp in, of gebruik je e-mailadres.');
        if (!SSC_WhatsApp::allowed_country($p['digits'])) throw new SSC_Error('ssc_country', 'Naar dit land sturen we nog geen code via WhatsApp. Gebruik je e-mailadres.');
        return $p['digits'];
    }

    private static function mail_address(string $raw): string {
        $mail = strtolower(sanitize_email(trim($raw)));
        if (!is_email($mail) || strlen($mail) > 100) throw new SSC_Error('ssc_email', 'Vul een geldig e-mailadres in.');
        return $mail;
    }

    public static function verify(string $token, string $code): array {
        $row = self::check($token, $code, 'login');
        if ($row->channel === 'wa') return self::resolve_phone($row);
        $parent = $row->parent ? self::parent($row) : null;
        return self::resolve_mail($row, $parent);
    }

    private static function parent(object $row): object {
        global $wpdb;
        $p = $wpdb->get_row($wpdb->prepare('SELECT * FROM ' . SSC_Store::t('challenge') . " WHERE id=%s AND consumed=0 AND channel='wa' AND verified>%d", $row->parent, time() - self::NEXT_TTL));
        if (!$p) throw new SSC_Error('ssc_expired', 'Dit duurde te lang. Begin opnieuw met je nummer.', 401);
        return $p;
    }

    /** Het nummer is bewezen. Van wie is het? */
    private static function resolve_phone(object $row): array {
        $d = self::decide($row->target);
        return is_array($d) ? self::open($row, $d[0], $row->target, $d[1]) : self::set_state($row, $d);
    }

    /** [account, bestellingen koppelen vanaf], 'name' of 'proof'. Alleen lezen, zodat tests/telling.php hetzelfde oordeel gebruikt. */
    private static function decide(string $phone): array|string {
        $cutoff = strtotime('-' . max(1, (int) SSC_Store::setting('months')) . ' months');
        // Heeft de winkel het nummer bij een klant losgemaakt, dan telt die klant met zijn bestellingen hier niet mee.
        $gone = SSC_Store::unlinked($phone);
        $h = array_filter(self::history($phone), fn($r) => !in_array($r['customer'], $gone, true));

        global $wpdb;
        // 1. Een medewerker heeft dit nummer in de winkel aan een klant gekoppeld (7 dagen geldig, werkt pas met de code).
        $staff = $wpdb->get_col($wpdb->prepare('SELECT user_id FROM ' . SSC_Store::t('customer') . ' WHERE staff_phone=%s AND staff_at>%d', $phone, time() - 7 * DAY_IN_SECONDS));
        if (count($staff) === 1 && get_userdata((int) $staff[0])) return [(int) $staff[0], 0];

        // 2. Al eens bevestigd bij een account, en dit nummer is daar kort geleden nog gebruikt.
        $owner = SSC_Store::owner($phone);
        if ($owner && get_userdata($owner)) {
            $used = max((int) SSC_Store::customer($owner)->phone_at, 0, ...array_column(array_filter($h, fn($r) => $r['live'] && $r['customer'] === $owner), 'created'));
            // Alleen bestellingen van na het bevestigen: oudere met dit nummer kunnen van een vorige eigenaar zijn.
            return $used > $cutoff ? [$owner, (int) SSC_Store::customer($owner)->phone_since] : 'proof';
        }

        // 3. Nog niets bekend: een nieuwe klant.
        $users = array_values(array_diff(array_unique(array_filter(array_merge(self::indexed_users($phone), array_column($h, 'customer')))), $gone));
        if (!$h && !$users) return 'name';

        $recent = (bool) array_filter($h, fn($r) => $r['live'] && $r['created'] > $cutoff);
        $emails = array_unique(array_filter(array_column($h, 'email')));
        $names = array_unique(array_filter(array_column($h, 'last')));

        // 4. Precies één bestaand account dat er kort geleden zelf mee bestelde. Alleen accounts van vóór deze plugin of met
        //    een aankoop in de winkel: online kan iemand een account maken met andermans nummer erin en wachten tot die inlogt.
        if (count($users) === 1) {
            $u = get_userdata($users[0]);
            $c = $u ? new WC_Customer($u->ID) : null;
            $own = array_filter($h, fn($r) => $r['live'] && !$r['linked'] && $r['customer'] === ($u->ID ?? -1) && $r['created'] > $cutoff);
            $trusted = $u && (strtotime($u->user_registered . ' UTC') < (int) get_option('ssc_since') || array_filter(array_column($own, 'kassa')));
            $mine = $c ? array_filter([strtolower($u->user_email), strtolower($c->get_billing_email())]) : [];
            $lasts = $c ? array_unique(array_filter([...$names, self::last_key($c->get_last_name() ?: $c->get_billing_last_name())])) : [];
            if ($own && $trusted && !SSC_Store::customer($u->ID)->phone && !array_diff($emails, $mine) && count($lasts) <= 1 && !self::other_number($u->ID, $phone)) {
                return [$u->ID, 0];
            }
        }

        // 5. Alleen gastbestellingen van één persoon: vraag de naam. Klopt de achternaam, dan komen de bestellingen mee
        //    (complete), hoe lang het ook stil was (besluit eigenaar, 31 december 2026). Een vreemde met een oud of verkeerd
        //    ingetypt nummer ziet dus niets. Eén kans: is het nummer al eens bevestigd, dan is een andere naam proberen raden.
        if (!$users && !$gone && ($recent || $names) && count($emails) <= 1 && count($names) <= 1 && !self::first_owner($phone)) return 'name';

        return 'proof';
    }

    /** Het mailadres is bewezen, en misschien ook een nummer. */
    private static function resolve_mail(object $row, ?object $parent): array {
        $u = get_user_by('email', $row->target);
        if (!$u) {
            $out = self::set_state($row, 'name');
            // Het adres is bewezen: de naam van de laatste bestelling mag vast ingevuld worden.
            $last = wc_get_orders(['billing_email' => $row->target, 'limit' => 1, 'orderby' => 'date', 'order' => 'DESC', 'type' => 'shop_order']);
            return $last ? $out + ['firstName' => $last[0]->get_billing_first_name(), 'lastName' => $last[0]->get_billing_last_name()] : $out;
        }
        self::no_staff($u->ID);
        self::must_consume($row);
        self::mail_proven($u->ID);
        $c = SSC_Store::customer($u->ID);
        // Een net gewijzigd mailadres mag een bevestigd nummer niet meteen vervangen, zie phone_start.
        if ($parent && (!$c->phone || $c->phone === $parent->target || !self::mail_is_new($c))) {
            self::attach_phone($u->ID, $parent->target, 'mail');
            if (self::may_link($u->ID, $parent->target, $parent->state, $row->target)) self::link_by_phone($u->ID, $parent->target);
        }
        self::link_by_mail($u->ID, $row->target);
        return self::session($u->ID);
    }

    /** Extra bewijs met een oud bestelnummer dat bij dit nummer hoort. */
    public static function order_proof(string $token, string $number): array {
        $row = self::verified($token, 'wa');
        if ($row->state !== 'proof') throw new SSC_Error('ssc_expired', 'Vraag een nieuwe code aan.', 401);
        $phone = $row->target;
        $number = ltrim(trim($number), '#');
        SSC_Store::lock('proof:' . $phone, function () use ($row, $phone) {
            global $wpdb;
            $t = SSC_Store::t('challenge');
            $tries = (int) $wpdb->get_var($wpdb->prepare('SELECT COUNT(*) FROM ' . SSC_Store::t('log') . " WHERE type='order_proof' AND subject=%s AND created>%d", $phone, time() - 30 * DAY_IN_SECONDS));
            if ($tries >= self::PROOF_MONTH || !SSC_Store::run("UPDATE $t SET proofs=proofs+1 WHERE id=%s AND proofs<%d", $row->id, self::PROOF_TRIES)) {
                throw new SSC_Error('ssc_limit', 'Te veel pogingen. Gebruik je e-mailadres of vraag het in de winkel.', 429);
            }
            SSC_Store::log('order_proof', $phone);
        });
        $hit = null;
        foreach (self::history($phone) as $r) if ($number !== '' && ($r['number'] === $number || (string) $r['id'] === $number)) $hit = $r;
        if (!$hit) throw new SSC_Error('ssc_order', 'Dit bestelnummer hoort niet bij dit nummer. Kijk het na of gebruik je e-mailadres.', 401);
        $o = wc_get_order($hit['id']);
        $use_mail = new SSC_Error('ssc_use_mail', 'Voor deze bestelling hebben we een code per mail nodig. Vul je e-mailadres in.', 409);
        if ($hit['customer']) {
            $known = SSC_Store::customer($hit['customer'])->phone;
            if (!get_userdata($hit['customer']) || ($known !== $phone && ($known || $hit['linked'])) || in_array($hit['customer'], SSC_Store::unlinked($phone), true)) throw $use_mail;
            self::no_staff($hit['customer']);
            self::must_consume($row);
            self::attach_phone($hit['customer'], $phone, 'order');
            self::link_by_phone($hit['customer'], $phone);
            return self::session($hit['customer']);
        }
        if ($hit['email'] !== '' && email_exists($hit['email'])) throw $use_mail;
        self::must_consume($row);
        $id = self::create_customer($o->get_billing_first_name(), $o->get_billing_last_name(), $phone, '', $hit['email']);
        self::link_orders($id, [$hit['id']], 'order');
        self::link_by_phone($id, $phone);
        return self::session($id);
    }

    /** Een nieuw account. Alles wat bewezen is hangt er meteen aan; een los ingevuld mailadres blijft onbevestigd. */
    public static function complete(array $in): array {
        $row = self::verified((string) ($in['token'] ?? ''));
        if (!in_array($row->state, ['name', 'proof'], true)) throw new SSC_Error('ssc_expired', 'Vraag een nieuwe code aan.', 401);
        $first = mb_substr(sanitize_text_field((string) ($in['firstName'] ?? '')), 0, 60);
        $last = mb_substr(sanitize_text_field((string) ($in['lastName'] ?? '')), 0, 60);
        if ($first === '' || $last === '') throw new SSC_Error('ssc_fields', 'Vul je voornaam en achternaam in.');
        $parent = $row->parent ? self::parent($row) : null;
        $phone = $row->channel === 'wa' ? $row->target : ($parent->target ?? '');
        $mail = $row->channel === 'mail' ? $row->target : '';
        // Het nummer is verplicht. Kan het geen code via WhatsApp krijgen, dan komt het onbevestigd bij de gegevens.
        $typed = $phone === '' ? SSC_Phone::normalize((string) ($in['phone'] ?? '')) : null;
        if ($phone === '' && !$typed) throw new SSC_Error('ssc_phone', 'Vul je telefoonnummer in.');
        $loose = $mail === '' && trim((string) ($in['email'] ?? '')) !== '' ? self::mail_address((string) $in['email']) : '';
        self::must_consume($row);
        $id = self::create_customer($first, $last, $phone, $mail, $loose, $typed['digits'] ?? '');
        self::consent($id, $in);
        if ($mail !== '') self::link_by_mail($id, $mail);
        if ($phone !== '' && self::may_link($id, $phone, ($parent ?? $row)->state, $mail)) self::link_by_phone($id, $phone);
        return self::session($id);
    }

    // Accounts

    /** Beheerders en medewerkers loggen hier niet in: via een code zou iemand hun mailadres en zo de winkel kunnen overnemen. */
    public static function is_staff(int $user_id): bool {
        return user_can($user_id, 'edit_posts') || user_can($user_id, 'manage_woocommerce');
    }

    public static function no_staff(int $user_id): void {
        if (self::is_staff($user_id)) throw new SSC_Error('ssc_staff', 'Dit is een account van de winkel zelf. Gebruik een gewoon klantaccount.', 403);
    }

    private static function open(object $row, int $user_id, string $phone, int $since = 0): array {
        self::no_staff($user_id);
        self::must_consume($row);
        self::attach_phone($user_id, $phone, 'code');
        self::link_by_phone($user_id, $phone, $since);
        return self::session($user_id);
    }

    /**
     * Zelf aanmaken: wc_create_new_customer weigert een account zonder mailadres (getest met WooCommerce 11.4.2).
     * $mail is bewezen en wordt het inlogadres. $loose is alleen ingevuld: dat komt bij de factuurgegevens en mag nooit het
     * inlogadres worden, anders kan iemand een account klaarzetten op het adres van een ander.
     */
    private static function create_customer(string $first, string $last, string $phone, string $mail, string $loose, string $typed = ''): int {
        $id = wp_insert_user([
            'user_login' => 'klant_' . bin2hex(random_bytes(8)),
            'user_pass' => wp_generate_password(40, true, true),
            'user_email' => $mail,
            'first_name' => $first,
            'last_name' => $last,
            'display_name' => $first,
            'role' => 'customer',
        ]);
        if (is_wp_error($id)) throw new SSC_Error('ssc_create', 'Je account kon niet worden aangemaakt. Probeer het opnieuw.', 500);
        $c = new WC_Customer($id);
        $c->set_billing_first_name($first);
        $c->set_billing_last_name($last);
        if ($mail !== '' || $loose !== '') $c->set_billing_email($mail !== '' ? $mail : $loose);
        if ($phone !== '' || $typed !== '') $c->set_billing_phone(SSC_Phone::display($phone !== '' ? $phone : $typed));
        $c->save();
        if ($mail !== '') SSC_Store::set_customer($id, ['email_at' => time(), 'email_set' => time()]);
        if ($phone !== '') self::attach_phone($id, $phone, 'new');
        SSC_Store::log('account', '', $id, $phone !== '' && $mail !== '' ? 'nummer en mail' : ($phone !== '' ? 'nummer' : 'mail'));
        return $id;
    }

    /**
     * Zet een bewezen nummer bij een klant. Een nummer hoort bij hooguit één account (unieke sleutel in de database): had
     * een ander account het, dan raakt dat het nummer kwijt maar houdt het alles verder. billing_phone blijft staan.
     */
    public static function attach_phone(int $user_id, string $phone, string $how): void {
        $lost = SSC_Store::lock('phone:' . $phone, function () use ($user_id, $phone, $how) {
            $previous = SSC_Store::owner($phone);
            $mine = SSC_Store::customer($user_id);
            // De winkel kan het nummer net hebben losgemaakt terwijl de code al goed was.
            if ($how === 'code' && in_array($user_id, SSC_Store::unlinked($phone), true)) throw new SSC_Error('ssc_expired', 'Vraag een nieuwe code aan.', 401);
            if ($previous && $previous !== $user_id) {
                SSC_Store::set_customer($previous, ['phone' => null, 'phone_at' => 0, 'phone_since' => 0]);
                SSC_Store::log('phone_released', $phone, $previous, "nu bij $user_id");
            }
            SSC_Store::set_customer($user_id, ['phone' => $phone, 'phone_at' => time(), 'staff_phone' => null, 'staff_at' => 0] + ($mine->phone === $phone ? [] : ['phone_since' => time()]));
            SSC_Store::relink($user_id, $phone);
            if ($mine->phone !== $phone) SSC_Store::log('phone_verified', $phone, $user_id, $mine->phone ? "$how, was {$mine->phone}" : $how);
            return ['user' => $previous && $previous !== $user_id ? $previous : 0, 'old' => $mine->phone && $mine->phone !== $phone ? $mine->phone : '', 'staff' => $mine->staff_phone === $phone];
        });
        // Voor de kassa en WooCommerce, alleen als er nog niets stond.
        if ((string) get_user_meta($user_id, 'billing_phone', true) === '') update_user_meta($user_id, 'billing_phone', SSC_Phone::display($phone));
        // Meldingen na het slot: een trage mail mag niemand tegenhouden.
        if ($lost['user']) self::notify_mail($lost['user'], 'Je WhatsApp nummer hoort niet meer bij je account', "Iemand heeft het nummer dat eindigt op " . substr($phone, -4) . " met een code bevestigd voor een ander account bij SleepStore. Je bestellingen en gegevens zijn niet zichtbaar voor die persoon.\n\nLog in met je e-mailadres om je nieuwe nummer toe te voegen.");
        if ($lost['old'] !== '') SSC_WhatsApp::deliver($lost['old'], 'phone_changed', [substr($phone, -4)]);
        if ($lost['old'] !== '' || $lost['staff'] || $how === 'change') self::notify_mail($user_id, 'Je WhatsApp nummer is gewijzigd', 'Het WhatsApp nummer van je account bij SleepStore eindigt nu op ' . substr($phone, -4) . ".\n\nHeb je dit niet zelf gedaan? Neem dan meteen contact op met onze klantenservice.");
    }

    private static function notify_mail(int $user_id, string $subject, string $text): void {
        $u = get_userdata($user_id);
        if ($u && is_email($u->user_email)) SleepStore_Core::mail($u->user_email, $subject, $text);
    }

    public static function mail_proven(int $user_id): void {
        SSC_Store::set_customer($user_id, ['email_at' => time()]);
        // Gemaakt met een wachtwoord en een nooit gecontroleerd adres: wie het account klaarzette hoeft niet de eigenaar van
        // het adres te zijn. Die houdt dus geen toegang, ook niet met een nummer.
        if (get_user_meta($user_id, '_ssc_email_unproven', true)) {
            delete_user_meta($user_id, '_ssc_email_unproven');
            wp_set_password(wp_generate_password(40, true, true), $user_id);
            SSC_Store::set_customer($user_id, ['phone' => null, 'phone_at' => 0, 'phone_since' => 0, 'staff_phone' => null]);
            SleepStore_Core::bump($user_id);
        }
    }

    /** Toestemmingen, los van elkaar en alleen als de klant er zelf iets over koos. */
    public static function consent(int $user_id, array $in): void {
        foreach (['waMarketing' => 'wa_ok', 'mailMarketing' => 'mail_ok'] as $param => $col) {
            if (!array_key_exists($param, $in) || !is_bool($in[$param])) continue;
            $had = (int) SSC_Store::customer($user_id)->$col > 0;
            if ($had === $in[$param]) continue;
            SSC_Store::set_customer($user_id, [$col => $in[$param] ? time() : 0]);
            SSC_Store::log($col, '', $user_id, $in[$param] ? 'ja' : 'nee');
        }
    }

    // Bestellingen bij een nummer

    /** Het account dat dit nummer als eerste bevestigde (het logboek bewaart nummers een jaar), of 0. */
    private static function first_owner(string $phone): int {
        global $wpdb;
        return (int) $wpdb->get_var($wpdb->prepare('SELECT user_id FROM ' . SSC_Store::t('log') . " WHERE type='phone_verified' AND subject=%s ORDER BY id LIMIT 1", $phone));
    }

    /**
     * Mogen gastbestellingen op dit nummer mee, als ook de achternaam klopt? Na de naamvraag alleen bij het eerste account,
     * anders kan iemand met meer codes vaker een achternaam raden. Na twijfel ('proof') alleen als deze klant er al eerder
     * mee kocht: vóór deze plugin of in de winkel, want online kan een vreemde dat naspelen.
     */
    private static function may_link(int $user_id, string $phone, string $state, string $mail): bool {
        if ($state === 'name' && self::first_owner($phone) === $user_id) return true;
        $own = fn($r) => (($r['customer'] === $user_id && !$r['linked']) || ($mail !== '' && $r['email'] === strtolower($mail))) && ($r['kassa'] || $r['created'] < (int) get_option('ssc_since'));
        return (bool) array_filter(self::history($phone), $own);
    }

    /** Gebruikt deze klant ook een ander nummer? Dan kan dit het nummer van een ander zijn: een typefout, of besteld voor familie. */
    private static function other_number(int $user_id, string $phone): bool {
        global $wpdb;
        $ids = implode(',', array_map('intval', wc_get_orders(['customer_id' => $user_id, 'type' => 'shop_order', 'limit' => 100, 'return' => 'ids']))) ?: '0';
        return (bool) $wpdb->get_var($wpdb->prepare('SELECT 1 FROM ' . SSC_Store::t('phone') . " WHERE phone<>'' AND phone<>%s AND ((source='user' AND ref_id=%d) OR (source='order' AND ref_id IN ($ids))) LIMIT 1", $phone, $user_id));
    }

    private static function indexed_users(string $phone): array {
        global $wpdb;
        return array_map('intval', $wpdb->get_col($wpdb->prepare('SELECT ref_id FROM ' . SSC_Store::t('phone') . " WHERE phone=%s AND source='user' LIMIT 20", $phone)));
    }

    /** Alle bestellingen met dit nummer, in elke schrijfwijze. */
    private static function history(string $phone): array {
        global $wpdb;
        $ids = $wpdb->get_col($wpdb->prepare('SELECT ref_id FROM ' . SSC_Store::t('phone') . " WHERE phone=%s AND source='order' ORDER BY ref_id DESC LIMIT 300", $phone));
        $out = [];
        foreach ($ids as $id) {
            $o = wc_get_order((int) $id);
            if (!$o instanceof WC_Order || in_array($o->get_status(), ['trash', 'auto-draft', 'checkout-draft'], true)) continue;
            $out[] = [
                'id' => $o->get_id(),
                'number' => (string) $o->get_order_number(),
                'customer' => (int) $o->get_customer_id(),
                'email' => strtolower(trim((string) $o->get_billing_email())),
                'last' => self::last_key((string) $o->get_billing_last_name()),
                'created' => $o->get_date_created() ? $o->get_date_created()->getTimestamp() : 0,
                'live' => !$o->has_status(['cancelled', 'failed']),
                'kassa' => (bool) $o->get_meta('_sspos_order'),
                // Later aan de klant gekoppeld (winkel, samenvoegen, mail): zegt niet dat dit nummer van die klant is.
                'linked' => (bool) $o->get_meta('_ssc_linked'),
            ];
        }
        return $out;
    }

    /** Laatste woord van de achternaam zonder accenten: "van der Berg" en "Berg" zijn dezelfde. */
    private static function last_key(string $name): string {
        $words = preg_split('/[^a-z]+/', strtolower(remove_accents($name)), -1, PREG_SPLIT_NO_EMPTY);
        return $words ? end($words) : '';
    }

    /** Gastbestellingen met dit bewezen nummer, alleen als ook naam en mailadres bij deze klant passen. */
    private static function link_by_phone(int $user_id, string $phone, int $since = 0): void {
        $c = new WC_Customer($user_id);
        $last = self::last_key($c->get_last_name() ?: $c->get_billing_last_name());
        $mails = array_filter([strtolower($c->get_email()), strtolower($c->get_billing_email())]);
        $guest = array_filter(self::history($phone), fn($r) => !$r['customer'] && $r['created'] >= $since);
        // Zonder bewezen mailadres bij het account telt het adres van de gastbestellingen alleen als het er één is.
        $emails = array_unique(array_filter(array_column($guest, 'email')));
        $fits = fn($r) => $last !== '' && $r['last'] === $last && ($r['email'] === '' || in_array($r['email'], $mails, true) || ($c->get_email() === '' && count($emails) === 1));
        // Hoort het mailadres bij een ander account, dan is dat de eigenaar.
        $free = fn($r) => $r['email'] === '' || !($x = email_exists($r['email'])) || (int) $x === $user_id;
        $link = array_column(array_filter($guest, fn($r) => $fits($r) && $free($r)), 'id');
        self::link_orders($user_id, $link, 'phone');
        // Voor de winkel: er staan gastbestellingen op dit nummer die niet zeker van deze klant zijn.
        if (count($guest) > count($link)) SSC_Store::log('orders_left', $phone, $user_id, (count($guest) - count($link)) . ' niet gekoppeld');
    }

    /** Gastbestellingen met dit bewezen mailadres. */
    private static function link_by_mail(int $user_id, string $mail): void {
        self::link_orders($user_id, wc_get_orders(['customer' => [[0, $mail]], 'type' => 'shop_order', 'limit' => 300, 'return' => 'ids']), 'mail');
    }

    private static function link_orders(int $user_id, array $ids, string $how): void {
        foreach ($ids as $id) {
            $o = wc_get_order($id);
            if (!$o instanceof WC_Order || $o->get_customer_id()) continue;
            $o->set_customer_id($user_id);
            $o->update_meta_data('_ssc_linked', $how); // terug te draaien: welke bestellingen later zijn gekoppeld en waarom
            $o->save();
        }
        if ($ids) SSC_Store::log('orders_linked', '', $user_id, count($ids) . " via $how");
    }

    // Nummer en mailadres wijzigen, alleen met een geldige sessie

    /**
     * Twee codes: naar het nieuwe nummer, en naar het oude nummer of (oude nummer weg) het mailadres. Zonder bevestigd nummer
     * is de nieuwe code genoeg.
     */
    public static function phone_start(WP_User $u, array $in): array {
        $new = self::whatsapp_number((string) ($in['phone'] ?? ''));
        $c = SSC_Store::customer($u->ID);
        if ($c->phone === $new) throw new SSC_Error('ssc_same', 'Dit nummer is al bevestigd.');
        $o = ['user_id' => $u->ID, 'visitor' => $in['visitor'] ?? null, 'ip' => $in['ip'] ?? null];
        $out = [];
        if ($c->phone) {
            if (($in['via'] ?? '') === 'mail') {
                if (!is_email($u->user_email)) throw new SSC_Error('ssc_no_mail', 'Er staat geen e-mailadres bij je account. Kom langs in de winkel, dan helpen we je.');
                // Een net toegevoegd adres mag niet meteen het nummer overnemen.
                if (self::mail_is_new($c)) throw new SSC_Error('ssc_mail_new', 'Je e-mailadres is net gewijzigd. Gebruik je oude nummer of probeer het over drie dagen opnieuw.');
                $out['old'] = self::start('mail', strtolower($u->user_email), $o + ['purpose' => 'old']);
            } else {
                $out['old'] = self::start('wa', $c->phone, $o + ['purpose' => 'old']);
            }
        }
        $out['new'] = self::start('wa', $new, $o + ['purpose' => 'new']);
        return $out;
    }

    public static function phone_confirm(WP_User $u, array $in): array {
        $c = SSC_Store::customer($u->ID);
        $old = null;
        if ($c->phone) {
            $old = self::named('old', fn() => self::check((string) ($in['oldToken'] ?? ''), (string) ($in['oldCode'] ?? ''), 'old', $u->ID));
            if ($old->target !== $c->phone && $old->target !== strtolower($u->user_email)) throw new SSC_Error('ssc_expired', 'Begin opnieuw.', 409);
        }
        $new = self::named('new', fn() => self::check((string) ($in['newToken'] ?? ''), (string) ($in['newCode'] ?? ''), 'new', $u->ID));
        self::must_consume($new);
        if ($old) self::consume($old);
        self::attach_phone($u->ID, $new->target, 'change');
        // De klant koos zelf een nieuw nummer: ook de kassa en WooCommerce krijgen het. Het oude blijft bewaard.
        $w = new WC_Customer($u->ID);
        $was = $w->get_billing_phone();
        if (($was === '' ? '' : (SSC_Phone::normalize($was)['digits'] ?? '')) !== $new->target) {
            if ($was !== '') add_user_meta($u->ID, '_ssc_phone_before', $was);
            $w->set_billing_phone(SSC_Phone::display($new->target));
            $w->save();
        }
        // Overal uitloggen; dit apparaat krijgt een nieuwe sessie.
        if ($old) SleepStore_Core::bump($u->ID);
        return self::session($u->ID);
    }

    private static function mail_is_new(object $customer): bool {
        return (int) $customer->email_set > time() - 3 * DAY_IN_SECONDS;
    }

    /** Zegt bij een fout welke van de twee codes het was. */
    private static function named(string $field, callable $fn) {
        try {
            return $fn();
        } catch (SSC_Error $e) {
            throw new SSC_Error($e->slug, $e->getMessage(), $e->status, $e->extra + ['field' => $field]);
        }
    }

    public static function mail_start(WP_User $u, array $in): array {
        return self::start('mail', self::mail_address((string) ($in['email'] ?? '')), ['user_id' => $u->ID, 'purpose' => 'email', 'visitor' => $in['visitor'] ?? null, 'ip' => $in['ip'] ?? null]);
    }

    public static function mail_confirm(WP_User $u, array $in): array {
        $row = self::check((string) ($in['token'] ?? ''), (string) ($in['code'] ?? ''), 'email', $u->ID);
        $other = email_exists($row->target);
        if ($other && (int) $other !== $u->ID) throw new SSC_Error('ssc_exists', 'Er is al een account met dit e-mailadres. Log daarmee in en voeg daar je nummer toe.', 409);
        self::must_consume($row);
        $old = strtolower($u->user_email);
        if ($old !== $row->target) {
            // WordPress stuurt bij een wijziging zelf een Engelse mail naar het oude adres; wij sturen onze eigen.
            add_filter('send_email_change_email', '__return_false');
            $r = wp_update_user(['ID' => $u->ID, 'user_email' => $row->target]);
            if (is_wp_error($r)) throw new SSC_Error('ssc_email', 'Dit e-mailadres kon niet worden opgeslagen.', 500);
            if (is_email($old)) SleepStore_Core::mail($old, 'Je e-mailadres is gewijzigd', "Het e-mailadres van je account bij SleepStore is gewijzigd.\n\nHeb je dit niet zelf gedaan? Neem dan meteen contact op met onze klantenservice.");
            SSC_Store::set_customer($u->ID, ['email_set' => time()]);
            SSC_Store::log('email_changed', '', $u->ID);
        }
        // De ingelogde klant bewijst zelf zijn adres: hier hoeft niemand buitengesloten te worden, zie mail_proven.
        delete_user_meta($u->ID, '_ssc_email_unproven');
        self::mail_proven($u->ID);
        $c = new WC_Customer($u->ID);
        $c->set_billing_email($row->target);
        $c->save();
        self::link_by_mail($u->ID, $row->target);
        return self::session($u->ID);
    }

    /** Door een medewerker in de winkel: het nummer telt pas als de klant er zelf een code mee ontvangt. */
    public static function staff_link(int $user_id, string $raw, int $staff_id): string {
        if (!get_userdata($user_id)) throw new SSC_Error('ssc_customer', 'Deze klant bestaat niet.');
        $phone = self::whatsapp_number($raw);
        SSC_Store::set_customer($user_id, ['staff_phone' => $phone, 'staff_at' => time()]);
        SSC_Store::relink($user_id, $phone);
        SSC_Store::log('staff_link', $phone, $user_id, '', $staff_id);
        return $phone;
    }
}
