<?php
/**
 * Loopt alle inlogsituaties na in een echte WordPress met WooCommerce.
 * WIST ALLE KLANTEN EN BESTELLINGEN van die winkel; daarom alleen op localhost:
 *   wp eval-file wp-content/plugins/sleepstore-core/tests/login-test.php
 * Nodig in wp-config.php: WP_ENVIRONMENT_TYPE 'local' en SLEEPSTORE_WA_MODE 'fake'. Er gaat niets naar WhatsApp of mail.
 */
if (!defined('ABSPATH') || wp_get_environment_type() !== 'local' || wp_parse_url(home_url(), PHP_URL_HOST) !== 'localhost' || SSC_WhatsApp::mode() !== 'fake') exit("Alleen in een lokale proefwinkel met nepverzending.\n");

$bad = 0; $good = 0;
$GLOBALS['box'] = [];
$ok = function (string $what, $test) use (&$bad, &$good) { if ($test) $good++; else { $bad++; echo "FOUT: $what\n"; } };
add_action('ssc_fake_message', function ($to, $kind, $params) { $GLOBALS['box'][] = [$to, $kind, implode(' | ', $params)]; }, 10, 3);
add_filter('pre_wp_mail', function ($x, $a) { $GLOBALS['box'][] = [$a['to'], $a['subject'], wp_strip_all_tags($a['message'])]; return true; }, 10, 2);
ini_set('error_log', '/dev/null');
$last_code = function (string $to): string {
    foreach (array_reverse($GLOBALS['box']) as $m) if ($m[0] === $to && preg_match('/\b(\d{6})\b/', $m[2], $x)) return $x[1];
    return '';
};
$got = fn(string $to, string $kind) => (bool) array_filter($GLOBALS['box'], fn($m) => $m[0] === $to && str_contains($m[1], $kind));

global $wpdb;
$reset = function () use ($wpdb) {
    foreach (['phone', 'customer', 'challenge', 'message', 'checkout', 'log'] as $t) $wpdb->query('DELETE FROM ' . SSC_Store::t($t) . ' WHERE 1=1');
    foreach (get_users(['role' => 'customer', 'fields' => 'ID']) as $id) { require_once ABSPATH . 'wp-admin/includes/user.php'; wp_delete_user((int) $id); }
    foreach (wc_get_orders(['limit' => -1, 'type' => 'shop_order', 'status' => array_keys(wc_get_order_statuses())]) as $o) $o->delete(true);
    delete_option('ssc_settings');
    $GLOBALS['box'] = [];
};
$reset();
$since = get_option('ssc_since');
update_option('ssc_since', time() - DAY_IN_SECONDS);
delete_option('ssc_backfill');
$old = gmdate('Y-m-d H:i:s', time() - 400 * DAY_IN_SECONDS);
$n = 0;
$user = function (string $mail, string $phone, string $first = 'Anil', string $last = 'Ramdin', bool $before = true) use (&$n, $old) {
    $id = wp_insert_user(['user_login' => 'test' . ++$n . wp_rand(), 'user_pass' => 'geheim123', 'user_email' => $mail, 'first_name' => $first, 'last_name' => $last, 'role' => 'customer'] + ($before ? ['user_registered' => $old] : []));
    if (is_wp_error($id)) throw new Exception($id->get_error_message());
    if ($phone !== '') update_user_meta($id, 'billing_phone', $phone);
    return $id;
};
$order = function (int $customer, string $phone, string $mail, int $days_ago = 10, string $last = 'Ramdin', string $status = 'completed') {
    $o = new WC_Order();
    $o->set_customer_id($customer);
    $o->set_billing_first_name('Anil'); $o->set_billing_last_name($last); $o->set_billing_phone($phone); $o->set_billing_email($mail);
    $o->set_status($status);
    $o->set_date_created(time() - $days_ago * DAY_IN_SECONDS);
    $o->save();
    return $o->get_id();
};
$owner = fn(int $id) => (int) wc_get_order($id)->get_customer_id();
// Limieten staan andere situaties in de weg; daar is een eigen deel voor.
$later = fn() => $wpdb->query('UPDATE ' . SSC_Store::t('message') . ' SET created=created-200000 WHERE 1=1');
$wa = function (string $phone) use ($last_code, $later) {
    $later();
    $s = SSC_Login::start_login(['channel' => 'wa', 'target' => $phone]);
    return [$s['token'], SSC_Login::verify($s['token'], $last_code(SSC_Phone::normalize($phone)['digits']))];
};
$mail = function (string $to, string $parent = '') use ($last_code, $later) {
    $later();
    $s = SSC_Login::start_login(['channel' => 'mail', 'target' => $to, 'parent' => $parent]);
    return [$s['token'], SSC_Login::verify($s['token'], $last_code($to))];
};
$error = function (callable $fn): string { try { $fn(); return ''; } catch (SSC_Error $e) { return $e->slug; } };

$ok('zonder ingelezen nummers geen code via WhatsApp', $error(fn() => SSC_Login::start_login(['channel' => 'wa', 'target' => '8811100'])) === 'ssc_send');
update_option('ssc_backfill', time());

// 1. Direct open: account van vroeger, eigen recente bestelling, nummer in een andere schrijfwijze.
$u = $user('een@voorbeeld.test', '(+597) 881-1101');
$o1 = $order($u, '597 8811101', 'een@voorbeeld.test'); $g1 = $order(0, '8811101', 'een@voorbeeld.test'); $g2 = $order(0, '8811101', '');
[$t, $r] = $wa('8811101');
$ok('bestaand account opent', $r['status'] === 'session' && $r['customerId'] === $u);
$ok('nummer bevestigd', SSC_Store::owner('5978811101') === $u);
$ok('eigen gastbestellingen gekoppeld', $owner($g1) === $u && $owner($g2) === $u);
$ok('billing_phone ongewijzigd', get_user_meta($u, 'billing_phone', true) === '(+597) 881-1101');
$ok('token is op', $error(fn() => SSC_Login::verify($t, '000000')) === 'ssc_code');
[, $r] = $wa('+597 881 1101');
$ok('tweede keer inloggen', $r['status'] === 'session' && $r['customerId'] === $u);

// 2. Zelfde nummer, vreemde bestelling erbij: extra bewijs, en niets laten zien.
$u = $user('twee@voorbeeld.test', '8811102'); $o = $order($u, '8811102', 'twee@voorbeeld.test'); $x = $order(0, '8811102', 'iemandanders@voorbeeld.test', 5, 'Pinas');
[$t, $r] = $wa('8811102');
$ok('gedeeld nummer vraagt bewijs zonder iets te tonen', $r === ['status' => 'proof']);
$ok('fout bestelnummer', $error(fn() => SSC_Login::order_proof($t, '99999999')) === 'ssc_order');
$ok('bestelnummer van een ander nummer', $error(fn() => SSC_Login::order_proof($t, (string) $o1)) === 'ssc_order');
$r = SSC_Login::order_proof($t, '#' . $o);
$ok('bestelnummer opent het account', $r['status'] === 'session' && $r['customerId'] === $u);
$ok('vreemde bestelling blijft los', $owner($x) === 0);
$ok('melding voor de winkel', (int) $wpdb->get_var('SELECT COUNT(*) FROM ' . SSC_Store::t('log') . " WHERE type='orders_left'") > 0);

// 3. Langer stil dan 6 maanden: bewijs per mail.
$u = $user('drie@voorbeeld.test', '8811103'); $o = $order($u, '8811103', 'drie@voorbeeld.test', 300);
[$t, $r] = $wa('8811103');
$ok('lang stil vraagt bewijs', $r === ['status' => 'proof']);
[, $r] = $mail('drie@voorbeeld.test', $t);
$ok('mail opent het account en bevestigt het nummer', $r['status'] === 'session' && $r['customerId'] === $u && SSC_Store::owner('5978811103') === $u);
$ok('vorige token is ook op', $error(fn() => SSC_Login::order_proof($t, (string) $o)) === 'ssc_expired');

// 4. Bevestigd nummer dat daarna 7 maanden stil is: een nieuwe eigenaar komt er niet in.
SSC_Store::set_customer($u, ['phone_at' => time() - 220 * DAY_IN_SECONDS]);
[$t, $r] = $wa('8811103');
$ok('bevestigd maar stil vraagt bewijs', $r === ['status' => 'proof']);
$r = SSC_Login::complete(['token' => $t, 'firstName' => 'Nieuw', 'lastName' => 'Ramdin', 'waMarketing' => true]);
$new = $r['customerId'];
$ok('opnieuw beginnen geeft een ander, leeg account', $new !== $u && !wc_get_orders(['customer_id' => $new]));
$ok('nummer verhuist, bestellingen niet', SSC_Store::owner('5978811103') === $new && !SSC_Store::customer($u)->phone && $owner($o) === $u);
$ok('oude eigenaar krijgt mail', $got('drie@voorbeeld.test', 'hoort niet meer bij je account'));
$ok('toestemming los bewaard', (int) SSC_Store::customer($new)->wa_ok > 0 && (int) SSC_Store::customer($new)->mail_ok === 0);
$g = $order(0, '8811103', 'drie@voorbeeld.test', 250);
[, $r] = $wa('8811103');
$ok('oude gastbestelling van de vorige eigenaar komt later ook niet mee', $r['customerId'] === $new && $owner($g) === 0);

// 5. Alleen gastbestellingen: naam vragen, en koppelen als de achternaam klopt.
$a = $order(0, '8811105', 'vijf@voorbeeld.test'); $b = $order(0, '+5978811105', 'vijf@voorbeeld.test', 100);
[$t, $r] = $wa('8811105');
$ok('gast krijgt de naamvraag, zonder hint', $r === ['status' => 'name']);
$r = SSC_Login::complete(['token' => $t, 'firstName' => 'Anil', 'lastName' => 'van Rámdin']);
$ok('gastbestellingen gekoppeld', $owner($a) === $r['customerId'] && $owner($b) === $r['customerId']);
$ok('account zonder mailadres', get_userdata($r['customerId'])->user_email === '');
$c = $order(0, '8811106', 'zes@voorbeeld.test');
[$t] = $wa('8811106');
$r = SSC_Login::complete(['token' => $t, 'firstName' => 'Iemand', 'lastName' => 'Anders', 'email' => 'zes@voorbeeld.test']);
$ok('andere naam: bestelling blijft los', $owner($c) === 0);
$ok('los mailadres wordt nooit het inlogadres', get_userdata($r['customerId'])->user_email === '' && (new WC_Customer($r['customerId']))->get_billing_email() === 'zes@voorbeeld.test');

// 5b. Gast die lang niets kocht: de achternaam is genoeg, maar je mag maar één keer raden.
$c = $order(0, '8811307', 'stil@voorbeeld.test', 900);
[$t, $r] = $wa('8811307');
$ok('lang stil zonder account: naam', $r === ['status' => 'name']);
$r = SSC_Login::complete(['token' => $t, 'firstName' => 'Anil', 'lastName' => 'Ramdin', 'email' => 'nieuwadres@voorbeeld.test']);
$ok('oude bestelling komt mee, ook met een ander mailadres', $owner($c) === $r['customerId']);
$c = $order(0, '8811308', '', 900);
[$t] = $wa('8811308');
$r = SSC_Login::complete(['token' => $t, 'firstName' => 'Iemand', 'lastName' => 'Anders']);
$ok('nieuwe eigenaar van een oud nummer ziet niets', $owner($c) === 0);
wp_update_user(['ID' => $r['customerId'], 'last_name' => 'Ramdin']);
$ok('naam achteraf wijzigen helpt niet', $wa('8811308')[1]['status'] === 'session' && $owner($c) === 0);
SSC_Login::attach_phone($r['customerId'], '5978811309', 'change');
$ok('nummer vrijmaken en opnieuw raden kan niet', $wa('8811308')[1] === ['status' => 'proof']);
$c = $order(0, '8811312', '', 900);
[$t1] = $wa('8811312'); [$t2] = $wa('8811312');
SSC_Login::complete(['token' => $t1, 'firstName' => 'Iemand', 'lastName' => 'Anders']);
SSC_Login::complete(['token' => $t2, 'firstName' => 'Iemand', 'lastName' => 'Ramdin']);
$ok('twee codes tegelijk geeft geen tweede kans', $owner($c) === 0);
$c = $order(0, '8811313', '', 900); $order(0, '8811313', '', 800, 'Kok');
[$t] = $wa('8811313'); [$t] = $mail('vreemd@voorbeeld.test', $t);
SSC_Login::complete(['token' => $t, 'firstName' => 'Iemand', 'lastName' => 'Ramdin']);
$ok('eigen mailadres bewijst niets over andermans bestellingen', $owner($c) === 0);
$c = $order(0, '8811314', '', 900); $order(0, '8811314', '', 800, 'Kok'); $x = $user('dief@voorbeeld.test', '');
$order($x, '8811314', 'dief@voorbeeld.test', -1);
[$t] = $wa('8811314'); [, $r] = $mail('dief@voorbeeld.test', $t);
$ok('ook niet met een bestaand account en een nieuwe bestelling', $r['customerId'] === $x && $owner($c) === 0);
$c = $order(0, '8811315', '', 900); $d = $order(0, '8811315', 'echt@voorbeeld.test', 700); $order(0, '8811315', '', 800, 'Kok');
[$t] = $wa('8811315'); [$t] = $mail('echt@voorbeeld.test', $t);
$r = SSC_Login::complete(['token' => $t, 'firstName' => 'Anil', 'lastName' => 'Ramdin']);
$ok('wie er eerder mee kocht krijgt ze wel', $owner($c) === $r['customerId'] && $owner($d) === $r['customerId']);
$order(0, '8811310', '', 900, '');
$ok('lang stil zonder achternaam: bewijs', $wa('8811310')[1] === ['status' => 'proof']);
$order(0, '8811311', '', 900); $order(0, '8811311', '', 800, 'Kok');
$ok('lang stil met twee namen: bewijs', $wa('8811311')[1] === ['status' => 'proof']);

// 5c. De winkel maakt een nummer los: het opent dat account niet meer, tot een nieuwe koppeling.
$u = $user('los@voorbeeld.test', '8811320'); $o = $order($u, '8811320', 'los@voorbeeld.test');
$unlink = function () use ($u) { SSC_Store::set_customer($u, ['phone' => null, 'phone_at' => 0, 'phone_since' => 0, 'staff_phone' => null, 'staff_at' => 0]); SSC_Store::log('staff_unlink', '5978811320', $u); };
$ok('vooraf gewoon binnen', $wa('8811320')[1]['customerId'] === $u);
$unlink();
[$t, $r] = $wa('8811320');
$ok('losgemaakt nummer is een onbekend nummer', $r === ['status' => 'name']);
$g = $order(0, '8811320', '');
[$t, $r] = $wa('8811320');
$ok('met losse gastbestellingen: bewijs', $r === ['status' => 'proof']);
$ok('bestelnummer van dat account vraagt mail', $error(fn() => SSC_Login::order_proof($t, (string) $o)) === 'ssc_use_mail');
$wpdb->query('UPDATE ' . SSC_Store::t('log') . ' SET created=created-40000000 WHERE 1=1'); SSC_Store::cleanup();
$ok('opruimen laat losmaken staan', SSC_Store::unlinked('5978811320') === [$u]);
[, $r] = $mail('los@voorbeeld.test', $t);
$ok('code en mail samen koppelen weer', $r['customerId'] === $u && SSC_Store::unlinked('5978811320') === [] && $wa('8811320')[1]['customerId'] === $u);
$unlink(); SSC_Login::staff_link($u, '8811320', 1);
$ok('winkel koppelt opnieuw', $wa('8811320')[1]['customerId'] === $u && SSC_Store::owner('5978811320') === $u);

// 5d. Een later gekoppelde bestelling, of een nummer naast het eigen nummer, opent geen account.
$u = $user('winkel@voorbeeld.test', ''); $o = $order(0, '8811330', 'winkel@voorbeeld.test');
$x = wc_get_order($o); $x->set_customer_id($u); $x->update_meta_data('_ssc_linked', 'staff'); $x->save();
[$t, $r] = $wa('8811330');
$ok('door de winkel gekoppeld: bewijs', $r === ['status' => 'proof']);
$ok('en het bestelnummer is dan niet genoeg', $error(fn() => SSC_Login::order_proof($t, (string) $o)) === 'ssc_use_mail');
$u = $user('kind@voorbeeld.test', '8811331'); $order($u, '8811331', 'kind@voorbeeld.test'); $order($u, '8811332', 'kind@voorbeeld.test');
$ok('besteld met het nummer van familie: bewijs', $wa('8811332')[1] === ['status' => 'proof']);
SSC_Login::staff_link($u, '8811333', 1); $GLOBALS['box'] = [];
$ok('winkel koppelt: klant krijgt mail na het inloggen', $wa('8811333')[1]['customerId'] === $u && $got('kind@voorbeeld.test', 'nummer is gewijzigd'));
SSC_Store::log('staff_unlink', '5978811333', $u);
$ok('net losgemaakt terwijl de code al goed was', $error(fn() => SSC_Login::attach_phone($u, '5978811333', 'code')) === 'ssc_expired');

// 6. Helemaal nieuw, en een onbekend mailadres.
[$t, $r] = $wa('+31 6 12345678');
$ok('nieuw nummer: naam', $r === ['status' => 'name']);
$ok('zonder naam geen account', $error(fn() => SSC_Login::complete(['token' => $t, 'firstName' => ' ', 'lastName' => 'x'])) === 'ssc_fields');
[$t, $r] = $mail('nieuw@voorbeeld.test');
$ok('onbekend mailadres: naam', $r === ['status' => 'name']);
$ok('nummer is verplicht', $error(fn() => SSC_Login::complete(['token' => $t, 'firstName' => 'A', 'lastName' => 'B'])) === 'ssc_phone');
$r = SSC_Login::complete(['token' => $t, 'firstName' => 'A', 'lastName' => 'B', 'phone' => '464646']);
$ok('vast nummer blijft onbevestigd', !SSC_Store::customer($r['customerId'])->phone && get_user_meta($r['customerId'], 'billing_phone', true) !== '');

// 7. Twee accounts met hetzelfde nummer: nooit gokken, nooit samenvoegen.
$u1 = $user('zeven@voorbeeld.test', '8811107'); $u2 = $user('zeven2@voorbeeld.test', '597-8811107', 'Sita'); $order($u1, '8811107', 'zeven@voorbeeld.test'); $order($u2, '8811107', 'zeven2@voorbeeld.test');
[$t, $r] = $wa('8811107');
$ok('twee accounts vraagt bewijs', $r === ['status' => 'proof']);
[, $r] = $mail('zeven2@voorbeeld.test', $t);
$ok('mail kiest het goede account', $r['customerId'] === $u2 && SSC_Store::owner('5978811107') === $u2 && get_userdata($u1) !== false);

// 8. Iemand zet een account klaar met andermans nummer of mailadres.
$trap = $user('dader@voorbeeld.test', '8811108', 'Dader', 'Ramdin', false); $order($trap, '8811108', 'dader@voorbeeld.test', 0);
[, $r] = $wa('8811108');
$ok('nieuw account met getypt nummer opent niet vanzelf', $r === ['status' => 'proof']);
$trap = $user('slachtoffer@voorbeeld.test', '', 'Dader', 'X', false); update_user_meta($trap, '_ssc_email_unproven', 1); SSC_Login::attach_phone($trap, '5978811199', 'new');
[, $r] = $mail('slachtoffer@voorbeeld.test');
$u = get_userdata($trap);
$ok('eigenaar van het mailadres krijgt het account alleen voor zichzelf', $r['customerId'] === $trap && $r['sessionVersion'] === 2 && !wp_check_password('geheim123', $u->user_pass, $trap) && !SSC_Store::customer($trap)->phone);

// 9. Door de winkel gekoppeld.
$u = $user('', '', 'Oma', 'Kartosen');
SSC_Login::staff_link($u, '8811109', 1);
$ok('koppeling van de winkel bevestigt nog niets', !SSC_Store::customer($u)->phone);
[, $r] = $wa('8811109');
$ok('met de code wel', $r['customerId'] === $u && SSC_Store::owner('5978811109') === $u);

SSC_Store::set_customer($new, ['phone_at' => time() - 300 * DAY_IN_SECONDS]);
$v = $user('', '', 'Neef', 'Kartosen'); SSC_Login::staff_link($v, '8811103', 1);
[, $r2] = $wa('8811103');
$ok('winkel gaat voor op een stil account', $r2['customerId'] === $v && !SSC_Store::customer($new)->phone);

// 9b. Klant uit de kassa, van na de installatie: direct open. En nooit een account van de winkel zelf.
$k = $user('', '8811160', 'Kas', 'Klant', false); $o = $order($k, '8811160', '', 20, 'Klant');
[, $r2] = $wa('8811160');
$ok('nieuw account met alleen online bestelling: bewijs', $r2 === ['status' => 'proof']);
$x = wc_get_order($o); $x->update_meta_data('_sspos_transaction_id', 'proef-1'); $x->save();
[, $r2] = $wa('8811160');
$ok('aankoop in de winkel: direct open', ($r2['customerId'] ?? 0) === $k);
$boss = $user('baas@voorbeeld.test', '8811161', 'Baas', 'Baas'); (new WP_User($boss))->set_role('shop_manager'); $o = $order($boss, '8811161', 'baas@voorbeeld.test', 5, 'Baas');
$ok('winkelaccount niet met een code op het nummer', $error(fn() => $wa('8811161')) === 'ssc_staff');
$ok('en niet per mail', $error(fn() => $mail('baas@voorbeeld.test')) === 'ssc_staff');
wp_delete_user($boss);

// 10. Nummer wijzigen.
$later();
$x = SSC_Login::phone_start(get_userdata($u), ['phone' => '8811110']);
$bad_new = $error(fn() => SSC_Login::phone_confirm(get_userdata($u), ['oldToken' => $x['old']['token'], 'oldCode' => $last_code('5978811109'), 'newToken' => $x['new']['token'], 'newCode' => 'abc']));
$ok('foute nieuwe code', $bad_new === 'ssc_code' && SSC_Store::owner('5978811109') === $u);
$v = $r['sessionVersion'];
$r = SSC_Login::phone_confirm(get_userdata($u), ['oldToken' => $x['old']['token'], 'oldCode' => $last_code('5978811109'), 'newToken' => $x['new']['token'], 'newCode' => $last_code('5978811110')]);
$ok('nummer gewijzigd en overal uitgelogd', SSC_Store::owner('5978811110') === $u && !SSC_Store::owner('5978811109') && $r['sessionVersion'] === $v + 1);
$ok('oude nummer krijgt een melding', $got('5978811109', 'phone_changed'));
$ok('zonder oude code niet', $error(function () use ($u, $later, $last_code) { $later(); $x = SSC_Login::phone_start(get_userdata($u), ['phone' => '8811111']); SSC_Login::phone_confirm(get_userdata($u), ['newToken' => $x['new']['token'], 'newCode' => $last_code('5978811111')]); }) === 'ssc_code');
$ok('oud nummer weg en geen mail', $error(fn() => SSC_Login::phone_start(get_userdata($u), ['phone' => '8811111', 'via' => 'mail'])) === 'ssc_no_mail');

// 11. Mailadres toevoegen, en dat adres mag het nummer niet meteen overnemen.
$later();
$x = SSC_Login::mail_start(get_userdata($u), ['email' => 'oma@voorbeeld.test']);
SSC_Login::mail_confirm(get_userdata($u), ['token' => $x['token'], 'code' => $last_code('oma@voorbeeld.test')]);
$ok('mailadres bevestigd', get_userdata($u)->user_email === 'oma@voorbeeld.test');
$ok('vers mailadres mag het nummer niet wijzigen', $error(fn() => SSC_Login::phone_start(get_userdata($u), ['phone' => '8811111', 'via' => 'mail'])) === 'ssc_mail_new');
[$t] = $wa('8811112'); [, $r] = $mail('oma@voorbeeld.test', $t);
$ok('ook niet via inloggen', $r['customerId'] === $u && SSC_Store::customer($u)->phone === '5978811110');
$x = $user('zelf@voorbeeld.test', '', 'Zelf', 'Klant', false); update_user_meta($x, '_ssc_email_unproven', 1); SSC_Login::attach_phone($x, '5978811170', 'new'); $later();
$s = SSC_Login::mail_start(get_userdata($x), ['email' => 'zelf@voorbeeld.test']); SSC_Login::mail_confirm(get_userdata($x), ['token' => $s['token'], 'code' => $last_code('zelf@voorbeeld.test')]);
$ok('eigen adres bevestigen houdt nummer en wachtwoord', SSC_Store::customer($x)->phone === '5978811170' && wp_check_password('geheim123', get_userdata($x)->user_pass, $x));
$x = $user('bezet@voorbeeld.test', ''); $later(); $s = SSC_Login::mail_start(get_userdata($u), ['email' => 'bezet@voorbeeld.test']);
$ok('mailadres van een ander account', $error(fn() => SSC_Login::mail_confirm(get_userdata($u), ['token' => $s['token'], 'code' => $last_code('bezet@voorbeeld.test')])) === 'ssc_exists');

// 12. Codes en limieten.
$later();
$s = SSC_Login::start_login(['channel' => 'wa', 'target' => '8811120']); $c = $last_code('5978811120');
$ok('code staat nergens leesbaar', !str_contains(serialize($wpdb->get_results('SELECT * FROM ' . SSC_Store::t('challenge') . ' ORDER BY created DESC LIMIT 1')), $c) && !str_contains(serialize($wpdb->get_results('SELECT * FROM ' . SSC_Store::t('message') . ' ORDER BY id DESC LIMIT 1')), $c));
$ok('opnieuw binnen 30 seconden', $error(fn() => SSC_Login::start_login(['channel' => 'wa', 'target' => '597 8811120'])) === 'ssc_resend');
$wrong = $c === '111111' ? '222222' : '111111';
for ($i = 0; $i < 5; $i++) $error(fn() => SSC_Login::verify($s['token'], $wrong));
$ok('na vijf missers werkt de goede code niet meer', $error(fn() => SSC_Login::verify($s['token'], $c)) === 'ssc_code');
$later(); $s = SSC_Login::start_login(['channel' => 'wa', 'target' => '8811121']);
$wpdb->query('UPDATE ' . SSC_Store::t('challenge') . ' SET created=created-601 WHERE target=\'5978811121\'');
$ok('na 10 minuten verlopen', $error(fn() => SSC_Login::verify($s['token'], $last_code('5978811121'))) === 'ssc_code');
$later();
for ($i = 0; $i < 3; $i++) { SSC_Login::start_login(['channel' => 'wa', 'target' => '8811122']); $wpdb->query('UPDATE ' . SSC_Store::t('message') . ' SET created=created-31 WHERE target=\'5978811122\''); }
$ok('drie per uur per nummer', $error(fn() => SSC_Login::start_login(['channel' => 'wa', 'target' => '8811122'])) === 'ssc_limit');
$v = hash('sha256', 'bezoeker'); for ($i = 0; $i < 5; $i++) SSC_Login::start_login(['channel' => 'wa', 'target' => '881113' . $i, 'visitor' => $v]);
$ok('vijf nummers per bezoeker', $error(fn() => SSC_Login::start_login(['channel' => 'wa', 'target' => '8811139', 'visitor' => $v])) === 'ssc_limit');
$ok('ander land', $error(fn() => SSC_Login::start_login(['channel' => 'wa', 'target' => '+44 7911 123456'])) === 'ssc_country');
$ok('vast nummer', $error(fn() => SSC_Login::start_login(['channel' => 'wa', 'target' => '464646'])) === 'ssc_phone');
SSC_Store::save(['month_usd' => 0.0]);
$ok('maandlimiet dicht: mail blijft', $error(fn() => SSC_Login::start_login(['channel' => 'wa', 'target' => '8811140'])) === 'ssc_full' && $error(fn() => SSC_Login::start_login(['channel' => 'mail', 'target' => 'limiet@voorbeeld.test'])) === '');
delete_option('ssc_settings');
$u = $user('', ''); $o = $order($u, '8811150', '', 300); $errs = [];
for ($k = 0; $k < 3; $k++) { [$t] = $wa('8811150'); for ($i = 0; $i < 4; $i++) $errs[] = $error(fn() => SSC_Login::order_proof($t, '1')); }
$ok('raden op bestelnummer: 3 per code, 5 per maand', $errs === ['ssc_order', 'ssc_order', 'ssc_order', 'ssc_limit', 'ssc_order', 'ssc_order', 'ssc_limit', 'ssc_limit', 'ssc_limit', 'ssc_limit', 'ssc_limit', 'ssc_limit']);

// 13. Index: proefronde wijzigt niets, vullen vindt alles terug.
$before = $wpdb->get_results('SELECT * FROM ' . SSC_Store::t('phone') . ' ORDER BY source, ref_id');
$wpdb->query('DELETE FROM ' . SSC_Store::t('phone') . ' WHERE 1=1');
$dry = SSC_Store::backfill(false);
$ok('proefronde schrijft niets', !(int) $wpdb->get_var('SELECT COUNT(*) FROM ' . SSC_Store::t('phone')));
$ok('vullen telt hetzelfde', SSC_Store::backfill(true) === $dry && $before == $wpdb->get_results('SELECT * FROM ' . SSC_Store::t('phone') . ' ORDER BY source, ref_id'));

// 14. Kopie van de winkel: alleen proefnummers. Als laatste, want een define blijft staan.
define('SLEEPSTORE_WA_ONLY', "+597 881 1200, 06 12345678");
$later(); $GLOBALS['box'] = [];
$ok('klant op een kopie krijgt niets', $error(fn() => SSC_Login::start_login(['channel' => 'wa', 'target' => '8811201'])) === 'ssc_send' && SSC_WhatsApp::deliver('5978811201', 'phone_changed', ['1']) === 'skipped' && $GLOBALS['box'] === []);
$ok('proefnummer wel', $error(fn() => SSC_Login::start_login(['channel' => 'wa', 'target' => '8811200'])) === '' && SSC_WhatsApp::deliver('31612345678', 'phone_changed', ['1']) === 'sent' && count($GLOBALS['box']) === 2);

$reset();
update_option('ssc_since', $since);
echo "$good goed, $bad fout\n";
if ($bad) exit(1);
