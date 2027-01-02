<?php
foreach (get_users(['role' => 'customer', 'fields' => 'ID']) as $id) wp_delete_user((int) $id); // restjes van een vorige keer tellen anders mee bij het zoeken
update_option('ssc_points_start', time() - 700 * DAY_IN_SECONDS);
$staff = T::customer('shop_manager');
$log = fn(string $type, int $u) => $wpdb->get_row($wpdb->prepare('SELECT * FROM ' . SSC_Store::t('log') . ' WHERE type=%s AND user_id=%d ORDER BY id DESC LIMIT 1', $type, $u));
$ver = fn(int $u) => SleepStore_Core::session_of($u)['sessionVersion'];
$sum = fn(int $u) => SSC_Points::sums($u)['total'];
$person = function (string $first, string $last, string $phone = '') { $u = T::customer(); wp_update_user(['ID' => $u, 'first_name' => $first, 'last_name' => $last]); if ($phone) update_user_meta($u, 'billing_phone', $phone); return $u; };
$pillow = T::product('48');
$order = function (int $user, string $phone = '', string $last = 'Proef', string $mail = '', bool $paid = true, int $days = 0) use ($pillow) {
    $o = new WC_Order(); $o->set_customer_id($user); $o->add_product($pillow, 1); $o->set_billing_phone($phone); $o->set_billing_last_name($last);
    if ($mail) $o->set_billing_email($mail);
    $o->calculate_totals(); $o->save(); $o->set_status($paid ? 'processing' : 'on-hold'); if ($days) $o->set_date_paid(time() - $days * DAY_IN_SECONDS); $o->save(); SSC_Points::flush(); return $o->get_id();
};
$owner = fn(int $id) => (int) wc_get_order($id)->get_customer_id();

// Zoeken
$a = $person('Ana', 'van der Bergh', '08123456');
$b = $person('Ana', 'Doekhie');
$guest = $order(0, '+597 812-3456', 'Zoekeling', 'gast@example.test');
$find = fn(string $q) => SSC_Help::search($q)['users'];
$loose = fn(string $q) => array_map(fn($o) => $o->get_id(), SSC_Help::search($q)['orders']);
T::same('op nummer, andere schrijfwijze', [$a], $find('597 8123456'));
T::same('op nummer: ook de bestelling zonder account', [$guest], $loose('8123456'));
T::same('op mail', [$b], $find(get_userdata($b)->user_email));
T::same('op mail van een gast', [$guest], $loose('gast@example.test'));
T::same('op voor en achternaam', [$a], $find('ana bergh'));
$both = $find('Ana'); sort($both);
T::same('op alleen voornaam', [$a, $b], $both);
T::same('op klantnummer', true, in_array($b, $find((string) $b), true));
T::same('op bestelnummer', [$guest], $loose("#$guest"));
T::same('naam van een gast', [$guest], $loose('Zoekeling'));
T::same('niets gevonden', [[], []], [$find('bestaatniet'), $loose('bestaatniet')]);
T::same('leeg zoeken geeft niets', [[], []], [$find(' '), $loose('%')]);
T::same('procentteken is geen joker', [], $find('%%'));

// Nummer
T::throws('zonder reden', 'ssc_note', fn() => SSC_Help::link_phone($a, '8123456', ' ', $staff));
T::throws('onleesbaar nummer', 'ssc_phone', fn() => SSC_Help::link_phone($a, '12', 'proef', $staff));
T::throws('vast nummer', 'ssc_phone', fn() => SSC_Help::link_phone($a, '468000', 'proef', $staff));
T::throws('medewerker niet te wijzigen', 'ssc_staff', fn() => SSC_Help::link_phone($staff, '8123456', 'proef', $staff));
T::throws('onbekende klant', 'ssc_customer', fn() => SSC_Help::link_phone(99999999, '8123456', 'proef', $staff));
T::throws('nummer staat op een andere achternaam', 'ssc_other', fn() => SSC_Help::link_phone($a, '8123456', 'proef', $staff));
T::same('dan nog niets gewijzigd', null, SSC_Store::customer($a)->staff_phone);
SSC_Help::link_phone($a, '8123456', 'bon getoond', $staff, true);
T::same('nummer telt nog niet', [null, '5978123456'], [SSC_Store::customer($a)->phone, SSC_Store::customer($a)->staff_phone]);
T::same('wie en waarom in het logboek', [(string) $staff, 'bon getoond', '5978123456'], [$log('staff_link', $a)->staff_id, $log('staff_link', $a)->note, $log('staff_link', $a)->subject]);
SSC_Login::attach_phone($b, '5978123456', 'code');
T::throws('nummer van een andere klant', 'ssc_other', fn() => SSC_Help::link_phone($a, '8123456', 'proef', $staff));
T::ok('waarschuwt als het nummer van een ander is', str_contains(SSC_Help::link_phone($a, '8123456', 'proef', $staff, true), "klant $b"));
T::same('en verandert daar niets', '5978123456', SSC_Store::customer($b)->phone);
$v = $ver($b);
SSC_Help::unlink_phone($b, 'telefoon kwijt', $staff);
T::same('losgemaakt en uitgelogd', [null, 0, true], [SSC_Store::customer($b)->phone, SSC_Store::owner('5978123456'), $ver($b) > $v]);
T::same('regel voor het inloggen', '5978123456', $log('staff_unlink', $b)->subject);
T::same('nummer opent het account niet meer', [$b], array_map('intval', SSC_Store::unlinked('5978123456')));
SSC_Help::link_phone($b, '8123456', 'toch terug', $staff, true);
T::same('opnieuw koppelen heft dat op', [], SSC_Store::unlinked('5978123456'));
SSC_Help::unlink_phone($b, 'proef', $staff);
T::throws('niets om los te maken', 'ssc_phone', fn() => SSC_Help::unlink_phone($b, 'proef', $staff));

// Mailadres
wp_set_password('oud wachtwoord', $a);
$old = get_userdata($a)->user_email; $v = $ver($a);
SSC_Store::set_customer($a, ['email_at' => 5]);
$fresh = 'nieuw' . strtolower(wp_generate_password(8, false)) . '@example.test';
SSC_Help::set_mail($a, ' ' . strtoupper($fresh) . ' ', 'typefout', $staff);
T::same('nieuw adres, nog niet bevestigd', [$fresh, '0', true], [get_userdata($a)->user_email, SSC_Store::customer($a)->email_at, SSC_Store::customer($a)->email_set > time() - 60]);
T::same('oude wachtwoord werkt niet meer', false, wp_check_password('oud wachtwoord', get_userdata($a)->user_pass, $a));
T::same('overal uitgelogd', true, $ver($a) > $v);
T::ok('oude adres in het logboek', str_contains($log('staff_mail', $a)->note, strtolower($old)));
T::throws('adres van een ander account', 'ssc_exists', fn() => SSC_Help::set_mail($a, get_userdata($b)->user_email, 'proef', $staff));
T::throws('geen adres', 'ssc_email', fn() => SSC_Help::set_mail($a, 'geen adres', 'proef', $staff));

// Bestellingen en hun punten
$worth = SSC_Points::worth(wc_get_order($guest));
T::ok('proefbestelling is punten waard', $worth > 0);
SSC_Help::move_order($guest, $a, 'eigen bon', $staff); SSC_Points::flush();
T::same('gastbestelling gekoppeld, met punten', [$a, $worth], [$owner($guest), $sum($a)]);
T::throws('staat bij een ander: eerst vragen', 'ssc_other', fn() => SSC_Help::move_order($guest, $b, 'proef', $staff));
SSC_Help::move_order($guest, $b, 'toch van Doekhie', $staff, true); SSC_Points::flush();
T::same('verplaatst, punten mee', [$b, 0, $worth], [$owner($guest), $sum($a), $sum($b)]);
T::same('bij beide klanten in het logboek', true, $log('staff_order', $a) && $log('staff_order', $b));
T::throws('staat er al', 'ssc_same', fn() => SSC_Help::move_order($guest, $b, 'proef', $staff));
SSC_Help::move_order($guest, 0, 'van niemand', $staff); SSC_Points::flush();
T::same('losgemaakt, punten weg', [0, 0], [$owner($guest), $sum($b)]);
SSC_Points::daily();
$o = wc_get_order($guest); $o->set_customer_id($a); $o->save(); SSC_Points::flush();
T::same('later door de klant zelf gekoppeld: punten terug', $worth, $sum($a));
T::same('nooit dubbel geboekt', 1, (int) $wpdb->get_var('SELECT COUNT(*) FROM ' . SSC_Store::t('points') . " WHERE order_id=$guest"));
SSC_Points::manual((string) $a, -$worth, 'gebruikt', $staff);
T::throws('punten al gebruikt', 'ssc_points', fn() => SSC_Help::move_order($guest, $b, 'proef', $staff, true));
T::same('dan blijft de bestelling staan', $a, $owner($guest));
T::throws('onbekende bestelling', 'ssc_order', fn() => SSC_Help::move_order(99999999, $b, 'proef', $staff));
T::throws('niet naar een medewerker', 'ssc_staff', fn() => SSC_Help::move_order($guest, $staff, 'proef', $staff));

update_user_meta($b, '_ssc_email_unproven', 1);
$free = $order(0);
T::throws('niets naar een onbevestigd account', 'ssc_unproven', fn() => SSC_Help::move_order($free, $b, 'proef', $staff));
T::throws('ook niet door samenvoegen', 'ssc_unproven', fn() => SSC_Help::merge($a, $b, 'proef', $staff));
SSC_Store::set_customer($b, ['phone' => '5978777777']);
SSC_Help::move_order($free, $b, 'proef', $staff);
T::same('wel met een bevestigd nummer', $b, $owner($free));
SSC_Help::move_order($free, 0, 'proef', $staff); SSC_Points::flush();
delete_user_meta($b, '_ssc_email_unproven');

// Misschien ook van deze klant: alleen op wat bevestigd is
$m = $person('Mina', 'Vreemd', '8444444');
$theirs = [$order(0, '8444444', 'Ander'), $order(0, '', 'Ander', get_userdata($m)->user_email)];
$maybe = function () use ($m) { $ids = array_keys(SSC_Help::maybe($m)); sort($ids); return $ids; };
SSC_Store::set_customer($m, ['phone' => '5978333333']);
T::same('ingetypt nummer of mailadres geeft geen lijst', [], $maybe());
SSC_Store::set_customer($m, ['phone' => '5978444444', 'email_at' => time()]);
T::same('bevestigd nummer en mailadres wel', $theirs, $maybe());

// Punten met de hand
$key = wp_generate_uuid4();
SSC_Points::manual((string) $b, 25, 'excuus', $staff, $key); SSC_Points::manual((string) $b, 25, 'excuus', $staff, $key);
T::same('dubbel klikken boekt één keer', 25, $sum($b));
T::throws('niet onder nul', 'ssc_points', fn() => SSC_Points::manual((string) $b, -26, 'te veel', $staff));
SSC_Points::manual((string) $b, -5, 'correctie', $staff);
T::same('eraf', 20, $sum($b));

// Blokkade
$p = $person('Kees', 'Vast', '8555555');
SSC_Store::save(['code_hour' => 2]);
$code = fn() => SSC_WhatsApp::reserve_code('wa', '5978555555', null, null);
foreach ([1, 2] as $i) { $code(); SSC_Store::run('UPDATE ' . SSC_Store::t('message') . ' SET created=created-120'); }
T::throws('te veel codes', 'ssc_limit', $code);
$n = (int) $wpdb->get_var('SELECT COUNT(*) FROM ' . SSC_Store::t('message'));
SSC_Help::unblock($p, 'belde de winkel', $staff);
T::same('blokkade weg, telling voor kosten blijft', $n, (int) $wpdb->get_var('SELECT COUNT(*) FROM ' . SSC_Store::t('message')));
T::ok('nieuwe code mag', $code() > 0);
SSC_Store::log('order_proof', '5978555555', $p);
SSC_Help::unblock($p, 'proef', $staff);
T::ok('grens op bestelnummers blijft', (bool) $wpdb->get_var('SELECT 1 FROM ' . SSC_Store::t('log') . " WHERE type='order_proof' AND subject='5978555555'"));

// Samenvoegen
$x = $person('Rita', 'Dubbel'); $y = $person('Rita', 'Dubbel');
$o1 = $order($x); $o2 = $order($y, '', 'Proef', '', false);
$px = $sum($x); SSC_Points::manual((string) $y, 7, 'proef', $staff);
SSC_Login::attach_phone($x, '5978666666', 'code');
$v = $ver($x);
SSC_Help::merge($x, $y, 'zelfde persoon', $staff); SSC_Points::flush();
T::same('alles bij één account', [$y, $y, 0, $px + 7], [$owner($o1), $owner($o2), $sum($x), $sum($y)]);
T::same('oude account blijft, uitgelogd', true, get_userdata($x) && $ver($x) > $v);
T::same('nummer verhuist, telt pas na een code', [null, null, '5978666666', [$x]], [SSC_Store::customer($x)->phone, SSC_Store::customer($y)->phone, SSC_Store::customer($y)->staff_phone, SSC_Store::unlinked('5978666666')]);
T::throws('met zichzelf', 'ssc_same', fn() => SSC_Help::merge($y, $y, 'proef', $staff));
T::throws('niet met een medewerker', 'ssc_staff', fn() => SSC_Help::merge($staff, $y, 'proef', $staff));

// Scherm: alles wat een klant invult is alleen tekst
wp_set_current_user($staff);
update_user_meta($a, 'billing_phone', '<script>x</script>'); wp_update_user(['ID' => $a, 'first_name' => 'Ana"><img src=x>']);
$html = function (array $get) { $_GET = $get; ob_start(); SSC_Help::page(); $_GET = []; return ob_get_clean(); };
$h = $html(['klant' => (string) $a]);
T::ok('geen code van klanten op het scherm', !str_contains($h, '<script>x') && !str_contains($h, '<img src=x'));
foreach (['help_phone', 'help_mail', 'help_unblock', 'help_logout', 'help_points', 'help_order', 'help_merge'] as $f) T::ok("knop $f", str_contains($h, "value=\"ssc_$f\""));
T::ok('zoekwoord netjes', !str_contains($html(['zoek' => '"><script>y</script>']), '<script>y'));
T::ok('medewerker: geen knoppen', !str_contains($html(['klant' => (string) $staff]), 'ssc_help_'));

// Overzicht: elke tab opent, en wat misgaat staat bovenaan
foreach (['ssc_seen_site', 'ssc_seen_kassa', 'ssc_seen_dagtaak'] as $k) delete_option($k);
$tab = function (string $t) { $_GET = ['tab' => $t]; ob_start(); SSC_Admin::page(); $_GET = []; return ob_get_clean(); };
foreach (array_keys(SSC_Admin::TABS) as $t) T::ok("tab $t", str_contains($tab($t), 'aria-current="page"'));
$titles = fn() => implode(' | ', array_column(SSC_Admin::attention(), 0));
SSC_Store::run('DELETE FROM ' . SSC_Store::t('message'));
T::ok('niets mis: geen probleem', !preg_match('/contact|kwam|fout|controle/', $titles()));
T::site('GET', '/rates', [], null, false);
T::same('foute handtekening is geen contact', false, get_option('ssc_seen_site'));
T::site('GET', '/rates');
T::ok('contact met de site', abs(time() - (int) get_option('ssc_seen_site')) < 5);
$pos = fn(string $route, int $status) => apply_filters('rest_post_dispatch', new WP_REST_Response(null, $status), rest_get_server(), new WP_REST_Request('GET', $route));
$pos('/wc-sleepstore/v1/rates', 401); $pos('/wc/v3/orders', 200);
T::same('geweigerd of iets anders is geen contact met de kassa', false, get_option('ssc_seen_kassa'));
$pos('/wc-sspos/v1/orders', 201);
T::ok('contact met de kassa', (bool) get_option('ssc_seen_kassa'));
update_option('ssc_seen_site', time() - 2 * DAY_IN_SECONDS); update_option('ssc_seen_dagtaak', time() - 3 * DAY_IN_SECONDS);
foreach (['wa', 'wa', 'mail'] as $c) $wpdb->insert(SSC_Store::t('message'), ['channel' => $c, 'kind' => 'code', 'target' => '5978999999', 'status' => 'error', 'error' => 131026, 'created' => time()]);
foreach (['site heeft al 2 dagen geen contact', '2 WhatsApp berichten kwamen', '1 mail aan een klant', 'dagelijkse controle'] as $t) T::ok("melding: $t", str_contains($titles(), $t));
T::ok('reden bij WhatsApp', str_contains($tab('whatsapp'), 'Fout 131026 van Meta'));
delete_transient('ssc_err_' . md5('x.php:1')); SSC_Admin::failed('x.php:1'); SSC_Admin::failed('x.php:1');
T::ok('zelfde fout telt één keer', str_contains($titles(), 'Er was 1 onverwachte fout'));
foreach (['ssc_seen_site', 'ssc_seen_kassa', 'ssc_seen_dagtaak'] as $k) delete_option($k);
SSC_Store::run('DELETE FROM ' . SSC_Store::t('message'));
wp_set_current_user(0);
SSC_Store::save(['code_hour' => 3]);

// Winkelaankopen vanzelf bij het account
$k = T::customer(); wp_update_user(['ID' => $k, 'last_name' => 'van der Berg']); SSC_Login::attach_phone($k, '5978680777', 'new');
$buy = function (array $b, bool $kassa = true, string $status = 'completed') { $o = new WC_Order(); if ($kassa) $o->set_created_via('sleepstore-pos'); $o->add_product(T::product('50'), 1); $o->calculate_totals(); $o->save();
    $o->set_address($b + ['first_name' => 'A'], 'billing'); $o->set_status($status); $o->save(); SSC_Help::flush_shop(); SSC_Points::flush(); return $o->get_id(); };
$at = fn(int $id) => wc_get_order($id)->get_customer_id();
$good = ['last_name' => 'Berg', 'phone' => '868 0777'];
delete_option('ssc_points_shop');
$one = $buy($good); T::same('nummer en achternaam kloppen', $k, $at($one));
SSC_Points::flush(); T::same('vanzelf gekoppeld: meteen punten', 50, $sum($k));
SSC_Points::set_shop(false); SSC_Points::flush(); T::same('keuze uit: geen punten', 0, $sum($k));
T::same('andere achternaam', 0, $at($buy(['last_name' => 'Jansen'] + $good)));
T::same('geen achternaam', 0, $at($buy(['last_name' => ''] + $good)));
T::same('ander mailadres', 0, $at($buy($good + ['email' => 'iemand@example.test'])));
T::same('eigen mailadres', $k, $at($buy($good + ['email' => strtoupper(get_userdata($k)->user_email)])));
T::same('onbekend nummer', 0, $at($buy(['phone' => '868 0778'] + $good)));
T::same('online als gast blijft bij de eigen regels', 0, $at($buy($good, false)));
SSC_Help::move_order($one, 0, 'verkeerde klant', $staff); $o = wc_get_order($one); $o->save(); SSC_Help::flush_shop();
T::same('losgemaakt blijft los', 0, $at($one));
SSC_Help::move_order($one, $k, 'toch goed', $staff); SSC_Points::flush();
T::same('door de winkel gekoppeld: wel punten', 50, $sum($k));
SSC_Points::set_shop(true); SSC_Points::flush(); T::same('keuze aan: ook de andere', 100, $sum($k));
SSC_Points::set_shop(false); SSC_Points::flush(); T::same('keuze uit', 50, $sum($k));
delete_option('ssc_points_shop');

// Mails: een adres in de tekst is een echte link, en tekst van een klant blijft tekst
$html = ''; $spy = function ($x, $a) use (&$html) { $html = $a['message']; return true; }; add_filter('pre_wp_mail', $spy, 1, 2);
SleepStore_Core::mail('a@example.test', 'x', "Hallo <b>Jan</b>\n\nhttps://voorbeeld.test/pad?a=1&b=2\n\nGroet"); remove_filter('pre_wp_mail', $spy, 1);
T::ok('link in de mail', (bool) preg_match('~<a href="https://voorbeeld\.test/pad\?a=1&(amp|#038);b=2"[^>]*>~', $html) && str_contains($html, '&lt;b&gt;Jan'));

// Een kloon van de winkel: zelfde database en wp-config, ander adres. Dan gaat er niets naar klanten.
$place = new ReflectionMethod('SleepStore_Core', 'place'); $mark = new ReflectionMethod('SleepStore_Core', 'mark_live');
$host = 'winkel.example.test'; $at = function () use (&$host) { return "https://$host"; }; add_filter('home_url', $at);
$sent = []; $spy = function ($x, $a) use (&$sent) { $sent[] = $a['to']; return true; }; add_filter('pre_wp_mail', $spy, 1, 2);
$mail = function (string $to) use (&$sent) { $n = count($sent); return [SleepStore_Core::mail($to, 'x', 'y'), count($sent) - $n]; };
$notice = fn() => (bool) array_filter(SSC_Admin::attention(), fn($r) => str_contains($r[0], 'testkopie'));
delete_option('ssc_live');
T::same('nog niet aangezet', [false, [false, 0], true], [SleepStore_Core::is_live(), $mail('klant@example.test'), $notice()]);
T::throws('zonder vinkje niet', 'ssc_field', fn() => $mark->invoke(null, false));
$mark->invoke(null, true);
T::same('health noemt versie en onderdelen', [true, true], (fn($h) => [$h['live'], in_array('onbetaald', $h['modules'], true)])(T::site('GET', '/health')->get_data()));
T::same('echte winkel', [true, [true, 1], false], [SleepStore_Core::is_live(), $mail('klant@example.test'), $notice()]);
$host = 'kopie.example.test';
T::same('kloon met dezelfde database', [false, [false, 0], true], [SleepStore_Core::is_live(), $mail('klant@example.test'), $notice()]);
define('SLEEPSTORE_TEST_MAIL', 'Proef@example.test, tweede@example.test');
T::same('proefadres mag', [true, 1], $mail('proef@example.test'));
T::same('proefadres samen met een klant niet', [false, 0], $mail('proef@example.test,klant@example.test'));
remove_filter('home_url', $at); remove_filter('pre_wp_mail', $spy, 1); delete_option('ssc_live');

// Mijn account: de lijst heeft genoeg voor een betaalknop, bedragen en terughalen
$k = T::customer(); $wp = get_userdata($k);
wp_set_current_user(get_users(['role' => 'administrator', 'number' => 1])[0]->ID);
$place_order = function (array $meta, string $mail) use ($k) {
    $r = new WP_REST_Request('POST', '/wc/v3/orders');
    $r->set_body_params(['status' => 'pending', 'customer_id' => $k, 'payment_method' => 'bacs', 'billing' => ['email' => $mail], 'line_items' => [['product_id' => T::product('50')->get_id(), 'quantity' => 2]], 'shipping_lines' => [['method_id' => 'flat_rate', 'method_title' => 'Bezorgen', 'total' => '10']],
        'meta_data' => array_map(fn($a, $b) => ['key' => $a, 'value' => $b], array_keys($meta), $meta)]);
    return rest_do_request($r)->get_data()['id'];
};
$base = ['_ssh_source' => 'sleepstore_next', '_ssh_rate_srd' => '39', '_ssh_rate_eur' => '0.89'];
$id = $place_order($base + ['_ssc_offers' => 'yes'], 'iemand@anders.test');
T::same('aanbiedingen op een ander adres: niet bij het account', 0, (int) SSC_Store::customer($k)->mail_ok);
$place_order($base + ['_ssc_offers' => 'ja'], $wp->user_email);
T::same('andere waarde telt niet', 0, (int) SSC_Store::customer($k)->mail_ok);
$place_order($base + ['_ssc_offers' => 'yes'], strtoupper($wp->user_email));
T::ok('aanbiedingen aangevinkt', SSC_Store::customer($k)->mail_ok > 0);
$place_order($base, $wp->user_email);
T::ok('niet aangevinkt trekt niets in', SSC_Store::customer($k)->mail_ok > 0);
wp_set_current_user(0);
$row = fn() => array_column(T::site('GET', '/me/orders', ['customer' => $k, 'v' => SleepStore_Core::session_of($k)['sessionVersion']])->get_data(), null, 'id')[$id];
$o = wc_get_order($id);
T::same('bedragen en sleutel in de lijst', [$o->get_order_key(), 10.0, 0.0, SSC_Rates::order_amounts($o), 4290, null], [$row()['orderKey'], (float) $row()['shippingTotal'], (float) $row()['discount'], $row()['amounts'], $row()['amounts']['srd'] ?? 0, $row()['restore']]);
$o->update_meta_data('_ssh_cancel_reason', 'expired'); $o->update_meta_data('_ssc_closed_at', (string) time()); $o->set_status('cancelled'); $o->save();
T::same('vervallen: terug te halen', true, $row()['restore']['can'] ?? null);
