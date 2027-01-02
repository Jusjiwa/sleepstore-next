<?php
// Hoort bij test.php: een bewijs via WhatsApp. Gebruikt $make, $image, $pdf, $notes, $staff en $files van daar.
$n = 0;
$media = []; // id bij Meta => bytes, null (even weg) of onwaar (niet te krijgen)
$give = function ($v, $id) use (&$media) { return $media[$id] ?? null; };
add_filter('ssc_fake_media', $give, 10, 2);
$hook = function (array $messages, bool $sign = true) { $b = wp_json_encode(['entry' => [['changes' => [['value' => ['messages' => $messages]]]]]]); $q = new WP_REST_Request('POST', '/sleepstore/v1/wa/webhook'); $q->set_body($b); $q->set_header('X-Hub-Signature-256', 'sha256=' . ($sign ? hash_hmac('sha256', $b, SLEEPSTORE_WA_APP_SECRET) : str_repeat('0', 64))); return rest_do_request($q)->get_status(); };
$m = function (string $type, array $body, string $from = '5978123456') use (&$n) { return ['from' => $from, 'id' => 'wamid.' . ++$n . wp_generate_password(6, false), 'timestamp' => (string) time(), 'type' => $type, $type => $body]; };
$say = fn(string $text, string $from = '5978123456') => $m('text', ['body' => $text], $from);
$pic = function (string $caption = '', string $from = '5978123456', ?string $raw = null) use ($m, &$media, &$n, $image) { $id = (string) (700000 + ++$n); $media[$id] = $raw ?? $image('jpeg', 300, 600, $n % 250); return $m('image', ['id' => $id, 'mime_type' => 'image/jpeg', 'sha256' => 'x'] + ($caption !== '' ? ['caption' => $caption] : []), $from); };
$run = function (string $from = '5978123456', int $attempt = 1, int $later = 120) { T::$sent = []; SSC_Proof_Inbox::process($from, $attempt, time() + $later); return array_map(fn($x) => $x[2][0], T::$sent); };
$wait = fn() => (int) $wpdb->get_var('SELECT COUNT(*) FROM ' . SSC_Store::t('inbox') . " WHERE file<>''");
$clear = function () use ($wpdb) { foreach ($wpdb->get_col('SELECT file FROM ' . SSC_Store::t('inbox') . " WHERE file<>''") as $f) SSC_Proof_File::delete($f); SSC_Store::run('DELETE FROM ' . SSC_Store::t('inbox')); SSC_Store::run('DELETE FROM ' . SSC_Store::t('message')); as_unschedule_all_actions('ssc_proof_inbox'); $wpdb->query("DELETE FROM $wpdb->options WHERE option_name LIKE '%ssc_ml_%'"); wp_cache_flush(); };
foreach (wc_get_orders(['limit' => -1, 'type' => 'shop_order', 'status' => array_keys(wc_get_order_statuses())]) as $x) $x->delete(true);
$clear();
$phone = function (WC_Order $o, string $p) { $o->set_billing_phone($p); $o->save(); return $o; };
$ours = fn(WC_Order $o) => array_column(SSC_Proof::of($o->get_id()), 'via');
$id = fn(WC_Order $o) => $o->get_order_number();

// Het gewone verloop: tekst van de knop, en de foto als los bericht
$o = $make('on-hold');
$text = SSC_Proof::view($o, 'klant')['whatsapp']['text'];
T::same('zonder handtekening niets', [401, 0], [$hook([$say($text)], false), (int) $wpdb->get_var('SELECT COUNT(*) FROM ' . SSC_Store::t('inbox'))]);
$a = $say($text, '31612345678'); $b = $pic('', '31612345678');
T::same('binnen', [200, 200], [$hook([$a]), $hook([$b])]);
T::same('melding dubbel: één keer', [200, 2], [$hook([$a, $b]), (int) $wpdb->get_var('SELECT COUNT(*) FROM ' . SSC_Store::t('inbox'))]);
T::same('er komt nog iets bij: wachten', [[], 0], [$run('31612345678', 1, 0), count($ours($o))]);
$r = $run('31612345678');
T::same('onbekend nummer met de juiste code: gekoppeld', [['whatsapp'], 'on-hold', 0], [$ours($o), wc_get_order($o->get_id())->get_status(), $wait()]);
T::ok('bevestiging met alleen het bestelnummer', count($r) === 1 && str_contains($r[0], 'bestelling ' . $id($o) . ' ontvangen') && !preg_match('/Anita|Verenkussen|8123456/', $r[0]));
T::same('nog eens draaien doet niets', [[], 1], [$run('31612345678'), count($ours($o))]);
T::ok('notitie bij de bestelling', str_contains($notes($o), 'Betaalbewijs ontvangen (whatsapp)'));
T::same('nummer van de betaler komt nergens bij de klant', [0, '8123456'], [SSC_Store::owner('31612345678'), wc_get_order($o->get_id())->get_billing_phone()]);

// Tekst eerst, foto pas veel later; en andersom
$clear(); $o = $make('on-hold'); $text = SSC_Proof::view($o, 'klant')['whatsapp']['text'];
$hook([$say($text, '31612345678')]);
T::ok('alleen de tekst: vraagt om de foto', str_contains($run('31612345678')[0] ?? '', 'Stuur nu een foto'));
$hook([$pic('', '31612345678')]); $run('31612345678');
T::same('foto daarna hoort bij die tekst', ['whatsapp'], $ours($o));
$clear(); $o = $make('on-hold'); $code = SSC_Proof::short_code($o);
$hook([$pic('', '31612345678')]);
T::ok('foto zonder iets van een onbekende: vraagt het bestelnummer', str_contains($run('31612345678')[0] ?? '', 'Stuur het bestelnummer'));
$hook([$say("Het is {$id($o)} code " . strtolower($code), '31612345678')]); $run('31612345678');
T::same('antwoord koppelt alsnog', [['whatsapp'], 0], [$ours($o), $wait()]);

// Zonder code telt alleen het nummer van de klant zelf
$clear(); $o = $make('on-hold');
$hook([$pic("bestelling {$id($o)}", '31612345678')]); $r = $run('31612345678');
T::same('bestelnummer zonder code van een vreemde: niet gekoppeld, wel voorgesteld', [[], 1, (string) $o->get_id()], [$ours($o), $wait(), $wpdb->get_var('SELECT order_id FROM ' . SSC_Store::t('inbox') . " WHERE file<>''")]);
T::ok('en die hoort niets over de bestelling', str_contains($r[0] ?? '', 'zoeken er de bestelling bij') && !str_contains($r[0], $id($o)));
T::ok('houdt annuleren van die bestelling wel tegen', SSC_Proof_Inbox::maybe($o));
$hook([$pic('bestelling 99999999', '31612345679')]);
T::same('een nummer dat niet bestaat geeft hetzelfde antwoord', $r, $run('31612345679'));
$hook([$pic("{$id($o)} code AAAA", '31612345677')]); $run('31612345677');
T::same('verkeerde code', [], $ours($o));
// Codes raden: hooguit 3 per keer, en na 5 foute is het klaar voor die dag
$clear(); $z = $make('on-hold'); $code = SSC_Proof::short_code($z); $g = '31612345676';
$hook([$pic("{$id($z)} code AAAA code BBBB code CCCC code $code", $g)]); $run($g);
T::same('vierde code telt niet', [], $ours($z));
for ($i = 0; $i < 4; $i++) { $hook([$pic("{$id($z)} code AAA" . 'BCDE'[$i], $g)]); $run($g); }
$hook([$pic("{$id($z)} code $code", $g)]); $r = $run($g);
T::same('na 5 foute codes ook de goede niet meer: een medewerker kijkt ernaar', [[], true], [$ours($z), str_contains($r[0] ?? '', 'zoeken er de bestelling bij')]);
$hook([$pic("{$id($z)} code $code", '31612345675')]); $run('31612345675');
T::same('een ander heeft daar geen last van', ['whatsapp'], $ours($z));
$z->delete(true);
$clear();
$hook([$pic("bestelling {$id($o)}")]); $run();
T::same('zelfde, maar van het nummer op de bestelling', ['whatsapp'], $ours($o));

// Klant zonder bestelnummer
$clear(); $o->update_status('cancelled'); $o = $make('on-hold');
$hook([$pic()]); $r = $run();
T::same('één open bestelling: gekoppeld, met het nummer in het antwoord', [['whatsapp'], true], [$ours($o), str_contains($r[0] ?? '', $id($o))]);
$clear(); $o2 = $make('on-hold');
$hook([$pic('3744 srd overgemaakt')]); $run();
T::same('een bedrag is geen bestelnummer', ['whatsapp'], $ours($o2));
$clear(); $a = $make('on-hold'); $b = $make('on-hold');
$hook([$pic()]); $run();
T::same('twee open: knoppen', [$a->get_id(), $b->get_id()], (function () { $k = array_keys(T::$sent[0][2][1] ?? []); sort($k); return $k; })());
$hook([$m('interactive', ['type' => 'button_reply', 'button_reply' => ['id' => (string) $b->get_id(), 'title' => 'Bestelling']])]); $run();
T::same('de gekozen bestelling krijgt hem', [[], ['whatsapp'], 0], [$ours($a), $ours($b), $wait()]);
$clear(); $hook([$pic(), $pic("{$id($a)} en {$id($b)}")]); $run();
T::same('twee bonnen voor twee bestellingen', [2, 3], [count($ours($a)), count($ours($b))]);

// Meta verbergt het nummer
$clear(); $o = $make('on-hold'); $bsuid = 'SR.13491208655302741918';
$x = $pic(SSC_Proof::view($o, 'klant')['whatsapp']['text'], ''); unset($x['from']); $x['from_user_id'] = $bsuid;
$hook([$x]); $run($bsuid);
T::same('verborgen nummer met code: gekoppeld en beantwoord', [['whatsapp'], $bsuid], [$ours($o), T::$sent[0][0] ?? '']);

// Andere berichten, foute bestanden en storingen
$clear();
$hook([$say('Hoe laat zijn jullie open?')]);
T::ok('een vraag gaat naar de klantenservice', str_contains($run()[0] ?? '', 'wa.me/31850602269'));
$hook([$say('Hallo?'), $m('audio', ['id' => '1'])]);
T::same('hooguit één keer per dag', [], $run());
$hook([$m('reaction', ['emoji' => 'x']), $say('STOP')]);
T::same('reacties en STOP krijgen geen antwoord', [], $run());
$clear(); $o = $make('on-hold');
$hook([$pic('', '5978123456', 'MZ dit is een programma')]);
T::same('geen foto of pdf', [[SSC_Proof_File::UNREADABLE], []], [$run(), $ours($o)]);
$x = $pic(); $key = array_key_last($media); $good = $media[$key]; $media[$key] = null; $hook([$x]);
T::same('Meta even weg: niets kwijt, geen antwoord', [[], 1, true], [$run(), count(array_filter(as_get_scheduled_actions(['hook' => 'ssc_proof_inbox', 'status' => 'pending', 'per_page' => 50]), fn($j) => $j->get_args()[1] === 2)), SSC_Proof_Inbox::maybe($o)]);
$media[$key] = $good; $run('5978123456', 2);
T::same('daarna alsnog gekoppeld', ['whatsapp'], $ours($o));
$clear();
for ($i = 0; $i < 40; $i++) $hook([$say("bericht $i")]);
T::same('hooguit 30 per dag per afzender', 30, (int) $wpdb->get_var('SELECT COUNT(*) FROM ' . SSC_Store::t('inbox')));

SSC_Store::run('UPDATE ' . SSC_Store::t('inbox') . ' SET created=created-7200'); as_unschedule_all_actions('ssc_proof_inbox');
SSC_Proof_Inbox::daily();
T::same('blijven liggen door een storing: weer opgepakt', 1, count(as_get_scheduled_actions(['hook' => 'ssc_proof_inbox', 'status' => 'pending', 'per_page' => 50])));
SSC_Store::run('UPDATE ' . SSC_Store::t('inbox') . " SET created=created-%d, status='done'", 9 * DAY_IN_SECONDS); SSC_Proof_Inbox::daily();
T::same('na 8 dagen weg', 0, (int) $wpdb->get_var('SELECT COUNT(*) FROM ' . SSC_Store::t('inbox')));

// Al betaald: bewaren voor de winkel
$clear(); $o = $make('on-hold'); $code = SSC_Proof::short_code($o); $o->update_status('processing');
$hook([$pic("{$id($o)} code $code")]); $r = $run();
T::ok('al betaald: blijft op de lijst', $wait() === 1 && !$ours($o) && str_contains($r[0] ?? '', 'zoeken er de bestelling bij'));

// De winkel koppelt of gooit weg
wp_set_current_user($staff); $clear(); $o = $make('on-hold'); $phone($o, '8999999');
$hook([$pic("van mijn zus <b>{$id($o)}</b>", '31612345678'), $pic('', '31612345678', $pdf())]); $run('31612345678');
ob_start(); SSC_Proof_Inbox::page(); $html = ob_get_clean();
T::ok('lijst met afzender, tekst en voorstel', str_contains($html, '+31612345678') && str_contains($html, 'van mijn zus') && str_contains($html, 'Misschien bestelling ' . $id($o)) && str_contains($html, 'Pdf downloaden') && !str_contains($html, '<b>'));
T::ok('bovenaan te zien', (bool) preg_grep('/2 betaalbewijzen via WhatsApp/', array_column(apply_filters('ssc_todo', []), 0)));
[$x, $y] = array_map('intval', $wpdb->get_col('SELECT id FROM ' . SSC_Store::t('inbox') . " WHERE file<>'' ORDER BY id"));
T::throws('bestaat niet', 'ssc_order', fn() => SSC_Proof_Inbox::staff_link($x, 999999, $staff));
$before = $files();
SSC_Proof_Inbox::staff_link($x, $o->get_id(), $staff);
T::same('gekoppeld, geen los bestand over', [['whatsapp'], 1, $before], [$ours($o), $wait(), $files()]);
T::throws('twee keer koppelen', 'ssc_proof_gone', fn() => SSC_Proof_Inbox::staff_link($x, $o->get_id(), $staff));
SSC_Proof_Inbox::staff_delete($y, $staff);
T::same('weggegooid', [0, $before - 1], [$wait(), $files()]);
wp_set_current_user(0);

// Ophalen bij Meta: onze sleutel gaat alleen naar Meta
$calls = []; $reply = [];
$catch = function ($p, $a, $url) use (&$calls, &$reply) { $calls[] = $url; return ['response' => ['code' => $reply[count($calls) - 1][0] ?? 500], 'body' => $reply[count($calls) - 1][1] ?? '', 'headers' => [], 'cookies' => []]; };
add_filter('pre_http_request', $catch, 10, 3);
$live = function (array $r, int $max = 100) use (&$calls, &$reply) { $calls = []; $reply = $r; $f = new ReflectionMethod('SSC_WhatsApp', 'download'); $f->setAccessible(true); return $f->invoke(null, '123', $max); };
$info = fn(string $url, int $size = 5) => [200, wp_json_encode(['url' => $url, 'file_size' => $size])];
$lookaside = 'https://lookaside.fbsbx.com/whatsapp_business/attachments/?mid=1';
T::same('opgehaald', ['bytes', $lookaside], [$live([$info($lookaside), [200, 'bytes']]), $calls[1]]);
foreach (['http://lookaside.fbsbx.com/x', 'https://fbsbx.com.evil.test/x', 'https://evil.test/?a=https://lookaside.fbsbx.com/', 'https://a@evil.test/.fbsbx.com/'] as $url) T::same("niet naar $url", [false, 1], [$live([$info($url), [200, 'x']]), count($calls)]);
T::same('te groot: niet eens ophalen', [false, 1], [$live([$info($lookaside, 101)]), count($calls)]);
T::same('weg, sleutel verlopen, storing, adres verlopen', [false, null, null, null], [$live([[404, '']]), $live([[401, '']]), $live([[503, '']]), $live([$info($lookaside), [404, '']])]);
remove_filter('pre_http_request', $catch, 10);
remove_filter('ssc_fake_media', $give, 10);
$clear();
