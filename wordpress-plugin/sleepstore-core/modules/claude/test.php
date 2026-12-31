<?php
// Draait mee met modules/test.php.
require_once ABSPATH . 'wp-admin/includes/user.php';
delete_option('ssc_claude');
$admin = T::customer('administrator');
$cb = 'https://claude.ai/api/mcp/auth_callback';
$url = rest_url('sleepstore/v1/claude');
$verifier = str_repeat('a', 64);
$q = ['client_id' => 'sleepstore-claude', 'redirect_uri' => $cb, 'response_type' => 'code', 'code_challenge_method' => 'S256', 'code_challenge' => rtrim(strtr(base64_encode(hash('sha256', $verifier, true)), '+/', '-_'), '='), 'resource' => $url];

// Toestemming
T::same('goede aanvraag', '', SSC_Claude::wrong($q));
foreach (['redirect_uri' => 'https://claude.ai.kwaad.test/api/mcp/auth_callback', 'client_id' => 'x', 'code_challenge_method' => 'plain', 'code_challenge' => 'kort', 'resource' => 'https://elders.test', 'response_type' => 'token'] as $k => $v) T::ok("geweigerd: $k", SSC_Claude::wrong([$k => $v] + $q) !== '');
T::same('aanmelden alleen met het adres van Claude', [400, 201], [SSC_Claude::register(['redirect_uris' => ['https://kwaad.test/']])[0], SSC_Claude::register(['redirect_uris' => [$cb]])[0]]);

// Sleutels
$swap = fn(string $code, array $more = []) => SSC_Claude::token($more + ['grant_type' => 'authorization_code', 'code' => $code, 'redirect_uri' => $cb, 'code_verifier' => $verifier, 'client_id' => 'sleepstore-claude', 'resource' => $url]);
$code = SSC_Claude::grant($q, $admin, false);
T::same('verkeerd bewijs', 400, $swap($code, ['code_verifier' => str_repeat('b', 64)])[0]);
T::same('daarna is de code op', 400, $swap($code)[0]);
$code = SSC_Claude::grant($q, $admin, false);
[$st, $keys] = $swap($code);
T::same('code ingewisseld', 200, $st);
T::same('code werkt één keer', 400, $swap($code)[0]);
T::ok('sleutel nergens leesbaar opgeslagen', !str_contains(serialize(get_option('ssc_claude')), $keys['access_token']) && !str_contains(serialize(get_option('ssc_claude')), $keys['refresh_token']));
$renew = fn(string $r) => SSC_Claude::token(['grant_type' => 'refresh_token', 'refresh_token' => $r, 'client_id' => 'sleepstore-claude']);
[$st, $next] = $renew($keys['refresh_token']);
T::same('vernieuwd', 200, $st);
T::same('oude sleutel werkt niet meer', null, SSC_Claude::link("Bearer {$keys['access_token']}"));
T::same('meteen nog eens mag', 200, $renew($keys['refresh_token'])[0]);
T::same('onbekende sleutel verbreekt niets', [400, true], [$renew('x')[0], isset(get_option('ssc_claude')['link'])]);
$s = get_option('ssc_claude'); $s['link']['old_at'] = time() - 600; update_option('ssc_claude', $s);
T::same('oude sleutel later: alles dicht', [400, []], [$renew($keys['refresh_token'])[0], get_option('ssc_claude')]);

// Verzoeken
$ask = function (string $method, array $params = [], string $token = '', $id = 1) {
    $r = new WP_REST_Request('POST', '/sleepstore/v1/claude');
    $r->set_header('Content-Type', 'application/json');
    if ($token) $r->set_header('Authorization', "Bearer $token");
    $r->set_body(wp_json_encode(['jsonrpc' => '2.0', 'method' => $method, 'params' => $params] + ($id === null ? [] : ['id' => $id])));
    return rest_do_request($r);
};
$r = $ask('tools/list');
T::ok('zonder sleutel 401 met verwijzing', $r->get_status() === 401 && str_contains($r->get_headers()['WWW-Authenticate'], $url . '/resource'));
$look = $swap(SSC_Claude::grant($q, $admin, false))[1]['access_token'];
$names = fn(string $t) => array_column(json_decode(wp_json_encode($ask('tools/list', [], $t)->get_data()), true)['result']['tools'], 'name');
T::ok('meekijken: geen wijzigingen in de lijst', !array_intersect(['klant_aanpassen', 'bericht_sturen', 'instellen'], $names($look)) && in_array('status', $names($look), true));
$tool = fn(string $t, string $name, array $args = []) => $ask('tools/call', ['name' => $name, 'arguments' => $args], $t)->get_data()['result'];
T::ok('meekijken: wijzigen geweigerd', $tool($look, 'instellen', ['wat' => 'onderdeel', 'naam' => 'zoeken', 'waarde' => 'uit', 'uitvoeren' => true])['isError'] && SSC_Store::enabled('zoeken'));
T::same('kennismaken', ['2025-06-18', '2025-11-25'], [$ask('initialize', ['protocolVersion' => '2025-06-18'], $look)->get_data()['result']['protocolVersion'], $ask('initialize', ['protocolVersion' => '1999'], $look)->get_data()['result']['protocolVersion']]);
T::same('melding zonder antwoord', 202, $ask('notifications/initialized', [], $look, null)->get_status());
T::same('onbekende vraag', -32601, $ask('resources/list', [], $look)->get_data()['error']['code']);

// Afschermen
T::same('afschermen', 'bel +597 •••102 of j•••@voorbeeld.sr, #24123, 31 dec 2026 16:16, SRD 5.811, +597 •••102, •••102', SSC_Claude::mask('bel +597 868 0102 of jan.de-wit@voorbeeld.sr, #24123, 31 dec 2026 16:16, SRD 5.811, 5978680102, 868-0102'));
if ($x = email_exists('anaproef@example.test')) wp_delete_user($x); // van een vorige keer
$u = T::customer();
wp_update_user(['ID' => $u, 'first_name' => 'Ana', 'last_name' => 'Proef', 'user_email' => 'anaproef@example.test']);
SSC_Store::set_customer($u, ['phone' => '5978680102', 'phone_at' => time(), 'email_at' => time()]);
update_user_meta($u, 'billing_address_1', 'Geheimstraat 1');
$o = new WC_Order(); $o->set_customer_id($u); $o->add_product(T::product('48'), 2); $o->set_billing_phone('8680102'); $o->set_billing_address_1('Geheimstraat 1'); $o->calculate_totals(); $o->set_status('completed'); $o->save();
$all = '';
foreach ([['status', []], ['klant_zoeken', ['zoek' => '8680102']], ['klant_bekijken', ['klant' => $u]], ['bestelling_bekijken', ['bestelling' => $o->get_id()]], ['berichten_bekijken', []], ['winkel_bekijken', []], ['logboek_bekijken', []]] as [$n, $a]) {
    $r = $tool($look, $n, $a);
    T::ok("$n werkt", !$r['isError'] && is_array(json_decode($r['content'][0]['text'], true)));
    $all .= $r['content'][0]['text'];
}
T::ok('gevonden', str_contains($all, 'Ana Proef') && str_contains($all, '2 x Testkussen'));
T::ok('geen nummer, mail, adres of geheim', !preg_match('/8680102|868 ?0102|anaproef@|Geheimstraat/', $all) && !str_contains($all, SLEEPSTORE_CORE_SECRET));
T::ok('geen medewerkers', $tool($look, 'klant_bekijken', ['klant' => $admin])['isError'] && !str_contains($tool($look, 'klant_zoeken', ['zoek' => (string) $admin])['content'][0]['text'], "\"klant\":$admin"));
T::ok('verkeerde soort veld', $tool($look, 'klant_bekijken', ['klant' => "1' OR 1=1"])['isError'] && $tool($look, 'klant_zoeken', ['zoek' => 'x', 'sql' => 'x'])['isError'] && $tool($look, 'klant_zoeken')['isError']);

// Wijzigen
$do = $swap(SSC_Claude::grant($q, $admin, true))[1]['access_token'];
T::same('nieuwe koppeling vervangt de oude', 401, $ask('ping', [], $look)->get_status());
$fix = fn(string $act, array $more = []) => $tool($do, 'klant_aanpassen', $more + ['klant' => $u, 'actie' => $act, 'reden' => 'test van Claude']);
$has = fn() => SSC_Points::sums($u)['total'];
$start = $has();
T::ok('eerst alleen vertellen', str_contains($fix('punten', ['punten' => 50])['content'][0]['text'], 'nog niets gewijzigd') && $has() === $start);
$fix('punten', ['punten' => 50, 'uitvoeren' => true]); $fix('punten', ['punten' => 50, 'uitvoeren' => true]);
T::same('twee keer sturen boekt één keer', $start + 50, $has());
$who = $wpdb->get_row('SELECT * FROM ' . SSC_Store::t('points') . " WHERE type='manual' ORDER BY id DESC LIMIT 1");
T::same('wie en waarom', [(string) $admin, 'Claude: test van Claude'], [$who->staff_id, $who->note]);
T::ok('klant eerst controleren', str_contains($fix('mail_wijzigen', ['mail' => 'n@example.test', 'uitvoeren' => true])['content'][0]['text'], 'gecontroleerd') && get_userdata($u)->user_email === 'anaproef@example.test');
T::ok('nummer koppelen', !$fix('nummer_koppelen', ['nummer' => '8680103', 'klant_gecontroleerd' => true, 'uitvoeren' => true])['isError'] && SSC_Store::customer($u)->staff_phone === '5978680103');
T::same('reden in het logboek', 'Claude: test van Claude', $wpdb->get_var('SELECT note FROM ' . SSC_Store::t('log') . " WHERE type='staff_link' ORDER BY id DESC LIMIT 1"));
T::ok('niet aan medewerkers', $tool($do, 'klant_aanpassen', ['klant' => $admin, 'actie' => 'overal_uitloggen', 'reden' => 'test', 'uitvoeren' => true])['isError']);
$fix('bestelling_losmaken', ['bestelling' => $o->get_id(), 'uitvoeren' => true]);
T::same('bestelling los', 0, wc_get_order($o->get_id())->get_customer_id());
SSC_Rates::set('39', '0.89', true, $admin);
$set = fn(string $wat, string $naam, string $waarde, bool $go = true) => $tool($do, 'instellen', ['wat' => $wat, 'naam' => $naam, 'waarde' => $waarde, 'uitvoeren' => $go]);
$set('koers', 'srd', '40', false);
T::same('koers nog hetzelfde', 3900, SSC_Rates::current()['srd']);
$set('koers', 'srd', '39,5');
T::same('koers gewijzigd, euro blijft', ['srd' => 3950, 'eur' => 89], SSC_Rates::current());
T::ok('typefout in de koers', $set('koers', 'srd', '395')['isError'] && SSC_Rates::current()['srd'] === 3950);
$set('bericht', 'order_paid', 'aan');
T::ok('één bericht aan', SSC_Messages::auto('order_paid') && !SSC_Messages::auto('order_received'));
$cap = SSC_Store::setting('day_cap');
$set('limiet', 'code_hour', '4');
T::same('één limiet', [4, $cap], [SSC_Store::setting('code_hour'), SSC_Store::setting('day_cap')]);
$set('onderdeel', 'zoeken', 'uit');
T::ok('onderdeel uit, de rest blijft', !SSC_Store::enabled('zoeken') && SSC_Store::enabled('punten'));
$set('onderdeel', 'zoeken', 'aan');
T::ok('eigen schakelaar niet', $set('onderdeel', 'claude', 'uit')['isError'] && SSC_Store::enabled('claude'));
T::ok('factuur of bericht dat niet kan', $tool($do, 'bericht_sturen', ['bestelling' => $o->get_id(), 'soort' => 'order_received', 'uitvoeren' => true])['isError']);
T::same('daarna is niemand ingelogd als beheerder', '', SSC_Store::$via);
set_transient('ssc_ml_' . md5('claude'), 30, 60);
T::ok('rem op wijzigingen', $set('limiet', 'code_hour', '3')['isError'] && !$set('limiet', 'code_hour', '3', false)['isError']);
delete_transient('ssc_ml_' . md5('claude'));
(new WP_User($admin))->set_role('customer');
T::same('geen beheerder meer, geen toegang', 401, $ask('ping', [], $do)->get_status());
delete_option('ssc_claude');
SSC_Store::save(['send' => [], 'code_hour' => 3]);
