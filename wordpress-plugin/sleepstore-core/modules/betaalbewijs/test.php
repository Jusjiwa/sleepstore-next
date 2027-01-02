<?php
// Bestanden gaan naar een eigen map die na afloop weg is.
$dir = sys_get_temp_dir() . '/ssc-bewijs-' . getmypid();
if (!defined('SLEEPSTORE_PROOF_DIR')) define('SLEEPSTORE_PROOF_DIR', $dir);
$dir = SLEEPSTORE_PROOF_DIR;
$files = fn() => count(array_filter(glob(SLEEPSTORE_PROOF_DIR . '/*') ?: [], 'is_file'));
$image = function (string $kind = 'png', int $w = 300, int $h = 600, int $tint = 200): string {
    $im = imagecreatetruecolor($w, $h);
    imagefill($im, 0, 0, imagecolorallocate($im, $tint, 30, 30));
    imagefilledrectangle($im, 0, 0, $w, intdiv($h, 4), imagecolorallocate($im, 255, 255, 255)); // wit boven
    ob_start();
    $kind === 'jpeg' ? imagejpeg($im) : ($kind === 'webp' ? imagewebp($im) : imagepng($im));
    return ob_get_clean();
};
$pdf = fn(string $in = '') => "%PDF-1.4\n1 0 obj\n<< /Type /Catalog $in >>\nendobj\n2 0 obj\n<< /Length 9 >>\nstream\n/JS x /JS\nendstream\nendobj\ntrailer << /Root 1 0 R >>\n%%EOF\n";
$make = function (string $status = 'pending', int $user = 0, array $meta = []) {
    $o = new WC_Order();
    $o->set_customer_id($user);
    $o->set_billing_first_name('Anita');
    $o->set_billing_phone('8123456');
    $o->add_product(T::product('48', ['name' => 'Hotel Verenkussen']), 2);
    $o->set_payment_method('bacs');
    foreach ($meta + ['_ssh_source' => 'sleepstore_next', '_ssh_fulfilment' => 'pickup'] as $k => $v) $o->update_meta_data($k, $v);
    $o->calculate_totals();
    $o->save();
    if ($status !== 'pending') $o->update_status($status);
    return wc_get_order($o->get_id());
};
$as = fn(WC_Order $o, bool $payer = false) => ['order' => $o->get_id()] + ($payer ? ['code' => SSC_Proof::payer_code($o)] : ['key' => $o->get_order_key()]);
$post = fn(string $path, array $body) => T::site('POST', $path, [], $body);
$view = fn(WC_Order $o, bool $payer = false) => $post('/payment/view', $as($o, $payer))->get_data();
$up = fn(WC_Order $o, string $raw, bool $payer = false, array $more = []) => $post('/payment/proof', $more + ['file' => base64_encode($raw)] + $as($o, $payer));
$code = fn(WP_REST_Response $r) => $r->get_status() . ' ' . ($r->get_data()['code'] ?? 'goed');
$notes = fn(WC_Order $o) => implode("\n", array_column(wc_get_order_notes(['order_id' => $o->get_id()]), 'content'));
$staff = T::customer('shop_manager');
update_option('pws_usd_to_srd', '39'); update_option('pws_usd_to_eur', '0.89');

// Wat er al is: hetzelfde als het bericht na betaling
$coming = T::product('48', ['manage_stock' => true, 'stock_quantity' => 0, 'backorders' => 'notify']); $single = T::product('48', ['manage_stock' => true, 'stock_quantity' => 1]);
$with = function (array $extra, bool $only = false) use ($make) { $o = $make(); if ($only) $o->remove_order_items('line_item'); foreach ($extra as $p) $o->add_product(wc_get_product($p->get_id()), 1); $o->save(); $o->update_status('on-hold'); return wc_get_order($o->get_id()); };
$ready = fn(WC_Order $o) => $view(wc_get_order($o->get_id()))['ready'];
T::same('klaar, deels, pre order, nog niet geplaatst', ['all', 'some', 'none', ''], array_map($ready, [$with([]), $some = $with([$coming]), $none = $with([$coming], true), $make()]));
T::ok('de betaler ziet het niet', !array_key_exists('ready', $view($some, true)));
$none->update_status('processing'); T::same('pre order betaald', ['paid', 'none'], [$view($none)['state'], $ready($none)]);
T::ok('bericht zegt hetzelfde', str_contains(SSC_WhatsApp::order_params(wc_get_order($none->get_id()), 'order_paid')[0][1], 'nog niet op voorraad'));
$none->update_status('completed'); T::same('afgerond: de klant heeft hem', 'all', $ready($none));
$first = $with([$single]); $second = $with([$single]); $first->update_status('processing');
T::same('intussen op, niet betaald', ['soldout', ''], [$view($second)['state'], $ready($second)]);
$second->update_status('processing'); T::same('betaald maar te weinig', ['paid', ''], [$view($second)['state'], $ready($second)]);

// Wie mag erbij
$o = $make();
$missing = '404 ssc_not_found';
T::same('handtekening nodig', 401, T::site('POST', '/payment/view', [], $as($o), false)->get_status());
T::same('sleutel klopt', 200, $post('/payment/view', $as($o))->get_status());
foreach (['verkeerde sleutel' => ['key' => 'wc_order_fout'], 'geen sleutel' => [], 'lijst als sleutel' => ['key' => ['a']], 'code van een ander' => ['code' => SSC_Proof::payer_code($make())], 'betaalcode als sleutel' => ['key' => SSC_Proof::payer_code($o)], 'sleutel als betaalcode' => ['code' => $o->get_order_key()]] as $what => $with) {
    T::same($what, $missing, $code($post('/payment/view', ['order' => $o->get_id()] + $with)));
}
T::same('bestaat niet', $missing, $code($post('/payment/view', ['order' => 999999, 'key' => 'x'])));
foreach (['andere bron' => ['_ssh_source' => 'sleepstore_december_v1'], 'kassa' => ['_ssh_source' => ''], 'bij afrekenen teruggedraaid' => ['_ssh_cancel_reason' => 'total_mismatch:12']] as $what => $meta) {
    $x = $make('pending', 0, $meta);
    T::same($what, $missing, $code($post('/payment/view', $as($x))));
}

// Betaalscherm
$v = $view($o);
T::same('bedragen één keer omgerekend', ['usd' => '96.00', 'srd' => 3744, 'eur' => 85], $v['amounts']);
T::same('open', ['open', false, true, 'pickup', [['name' => 'Hotel Verenkussen', 'qty' => 2, 'total' => '96.00', 'productId' => $v['lines'][0]['productId'], 'variationId' => 0]], '0.00', [], null, false], [$v['state'], $v['payer'], $v['canUpload'], $v['fulfilment'], $v['lines'], $v['shipping'], $v['soldOut'], $v['restore'], $v['restoring']]);
T::same('geen punten, geen account, munt onbekend', [null, false, null], [$v['points'], $v['account'], $v['currency']]);
T::ok('tekst voor WhatsApp met code', preg_match('/#' . $o->get_order_number() . ', code [A-Z2-9]{4}\.$/', $v['whatsapp']['text']) === 1 && $v['whatsapp']['number'] === null);
$p = $view($o, true);
T::same('de betaler krijgt alleen dit', ['state', 'payer', 'number', 'amounts', 'proofs', 'canUpload', 'whatsapp'], array_keys($p));
T::ok('niets van de klant in beide antwoorden', !preg_match('/Anita|8123456|wc_order/', wp_json_encode([$v, $p])));
T::ok('de sleutel staat niet in de code', !str_contains($o->get_order_key(), SSC_Proof::payer_code($o)));

// Uploaden
$shot = $image();
$r = $up($o, $shot);
$a = $r->get_data();
T::same('eerste bewijs', [201, 'new', true, false, false], [$r->get_status(), $a['proof']['status'], $a['proof']['mine'], $a['proof']['pdf'], $a['restored']]);
T::same('status en voorraad blijven', 'pending', wc_get_order($o->get_id())->get_status());
$r = $up($o, $shot);
T::same('zelfde bestand opnieuw: geen dubbele', [200, $a['proof']['id'], $a['token'], 1], [$r->get_status(), $r->get_data()['proof']['id'], $r->get_data()['token'], $files()]);
T::ok('notitie met link, zichtbaar in de app', str_contains($notes($o), 'Betaalbewijs ontvangen (klant)') && str_contains($notes($o), 'action=ssc_proof'));
$v = $view($o);
T::same('met bewijs: geen betaallink en geen WhatsApp knop meer', [null, null, 1], [$v['payerCode'], $v['whatsapp'], count($v['proofs'])]);
T::same('de betaler ziet het bewijs van de klant niet', [], $view($o, true)['proofs']);
$r = $up($o, $image('jpeg', 300, 600, 90), true);
T::same('een doorgestuurde betaallink blijft werken', 201, $r->get_status());
T::same('de klant ziet dat het er is, niet dat het van hem is', [true, false], array_column($view($o)['proofs'], 'mine'));
$row = SSC_Proof::get($a['proof']['id']);
$saved = SSC_Proof_File::read($row->file);
T::ok('opnieuw opgeslagen als foto', $row->mime === 'image/jpeg' && str_starts_with($saved, "\xFF\xD8") && $saved !== $shot);
T::ok('willekeurige naam zonder extensie, alleen voor de server zelf', preg_match('/^[0-9a-f]{40}$/', $row->file) === 1 && (fileperms("$dir/$row->file") & 0077) === 0);

// Vervangen en weghalen
$b = $up($o, $image('webp', 300, 600, 120), false, ['replace' => ['id' => $a['proof']['id'], 'token' => $a['token']]])->get_data();
T::same('vervangen: oude is echt weg', [null, null, 2], [SSC_Proof::get($a['proof']['id']), SSC_Proof_File::read($row->file), $files()]);
$same = $up($o, $image('webp', 300, 600, 120), false, ['replace' => ['id' => $a['proof']['id'], 'token' => $a['token']]]);
T::same('antwoord kwijt en nog eens vervangen', [200, $b['proof']['id']], [$same->get_status(), $same->get_data()['proof']['id']]);
$rm = fn(WC_Order $o, int $id, $token, bool $payer = false, array $more = []) => $code($post('/payment/proof/remove', $more + ['proof' => $id, 'token' => $token] + $as($o, $payer)));
$gone = '404 ssc_proof_gone';
T::same('weghalen zonder token', $gone, $rm($o, $b['proof']['id'], ''));
T::same('weghalen met de link van de betaler', $gone, $rm($o, $b['proof']['id'], $b['token'], true));
T::same('weghalen via een andere bestelling', $gone, $rm($make(), $b['proof']['id'], $b['token']));
T::same('zelf weghalen', '200 goed', $rm($o, $b['proof']['id'], $b['token']));
T::same('bestand weg', [null, 1], [SSC_Proof::get($b['proof']['id']), $files()]);

// Ingelogd
$u = T::customer(); $other = T::customer();
$o = $make('on-hold', $u);
$c = $up($o, $shot)->get_data()['proof']['id'];
$sign = fn(int $id) => ['customer' => $id, 'v' => 1];
$mine = fn(int $id, int $user) => T::site('GET', "/me/proofs/$id", ['customer' => (string) $user, 'v' => '1']);
T::same('eigen bewijs terugzien', ['image/jpeg', SSC_Proof_File::read(SSC_Proof::get($c)->file)], [$mine($c, $u)->get_data()['mime'], base64_decode($mine($c, $u)->get_data()['file'])]);
T::same('bewijs van een ander niet', $gone, $code($mine($c, $other)));
$d = $up($o, $image('png', 200, 200), true)->get_data()['proof']['id'];
T::same('bewijs van de betaler niet', $gone, $code($mine($d, $u)));
T::same('ingelogde ander haalt niets weg', $gone, $rm($o, $c, '', false, $sign($other)));
T::same('verlopen sessie', 401, $post('/payment/proof/remove', ['proof' => $c, 'customer' => $u, 'v' => 99] + $as($o))->get_status());
T::same('ingelogd weghalen zonder token', '200 goed', $rm($o, $c, '', false, $sign($u)));
T::same('bij Mijn account', [$d], array_column(apply_filters('ssc_order_view', [], $o)['proofs'], 'id'));

// Bestanden nakijken
$o = $make();
$bad = fn(string $raw) => $code($up($o, $raw));
T::same('tekst', '415 ssc_proof_type', $bad('hallo'));
T::same('php met een plaatje ervoor is geen plaatje', '415 ssc_proof_type', $bad("GIF89a<?php echo 1;"));
T::same('gif', '415 ssc_proof_type', $bad(base64_decode('R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==')));
T::same('svg', '415 ssc_proof_type', $bad('<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>'));
T::same('afgekapte foto', '422 ssc_proof_unreadable', $bad(substr($image('png', 800, 800), 0, 60)));
T::same('geen base64', '422 ssc_proof_unreadable', $code($post('/payment/proof', ['file' => '***'] + $as($o))));
T::same('geen bestand', '422 ssc_proof_unreadable', $code($post('/payment/proof', $as($o))));
T::same('te groot', '413 ssc_proof_size', $bad(str_repeat('a', SSC_Proof_File::MAX_BYTES + 1)));
T::same('iPhone foto zonder HEIC op de server', class_exists('Imagick') ? 1 : '422 ssc_proof_unreadable', class_exists('Imagick') ? 1 : $bad("\0\0\0\x18ftypheic" . str_repeat("\0", 64)));
$bomb = $image('png', 10, 10); // maten in de kop op 30000 bij 30000
T::same('klein bestand, reusachtig beeld', '413 ssc_proof_size', $bad(substr($bomb, 0, 16) . pack('NN', 30000, 30000) . substr($bomb, 24)));
T::same('niets bewaard na fouten', [], SSC_Proof::of($o->get_id()));
foreach (['script' => '/OpenAction << /S /JavaScript /JS (app.alert(1)) >>', 'vermomd script' => '/AA << /S /J#61vaScript >>', 'wachtwoord' => '/Encrypt 5 0 R', 'bijlage' => '/Names << /EmbeddedFiles 3 0 R >>', 'programma starten' => '/S /Launch'] as $what => $in) T::same("pdf met $what", '422 ssc_proof_unreadable', $bad($pdf($in)));
T::same('afgekapte pdf', '422 ssc_proof_unreadable', $bad(substr($pdf(), 0, 60)));
$r = $up($o, $pdf('/OpenAction [3 0 R /FitH null]'));
T::same('gewone pdf, ook met /JS in ingepakte inhoud', [201, true], [$r->get_status(), $r->get_data()['proof']['pdf']]);
// Foto die op zijn kant is gemaakt en een locatie bevat: rechtop en zonder gegevens.
$jpg = $image('jpeg', 600, 300);
$exif = "Exif\0\0MM\0*\0\0\0\x08\0\x02\x01\x0e\0\x02\0\0\0\x08\0\0\0\x26\x01\x12\0\x03\0\0\0\x01\0\x06\0\0\0\0\0\0GEHEIM!\0";
[$mime, $clean] = SSC_Proof_File::clean("\xFF\xD8\xFF\xE1" . pack('n', strlen($exif) + 2) . $exif . substr($jpg, 2));
$im = imagecreatefromstring($clean);
T::same('gedraaid', [300, 600], [imagesx($im), imagesy($im)]);
T::ok('wit zit nu rechts', (imagecolorat($im, 290, 300) & 0xFF) > 200 && (imagecolorat($im, 10, 300) & 0xFF) < 100);
T::ok('geen verborgen gegevens', !str_contains($clean, 'GEHEIM') && !str_contains($clean, 'Exif'));
$im = imagecreatefromstring(SSC_Proof_File::clean($image('jpeg', 1000, 4000))[1]);
T::same('lange schermafbeelding kleiner, verhouding blijft', [750, 3000], [imagesx($im), imagesy($im)]);
$im = imagecreatetruecolor(50, 50); imagesavealpha($im, true); imagefill($im, 0, 0, imagecolorallocatealpha($im, 0, 0, 0, 127)); ob_start(); imagepng($im);
$im = imagecreatefromstring(SSC_Proof_File::clean(ob_get_clean())[1]);
T::ok('doorzichtig wordt wit, niet zwart', (imagecolorat($im, 25, 25) & 0xFF) > 250);

// Hooguit vijf
$o = $make();
for ($i = 0; $i < 5; $i++) $up($o, $image('png', 100 + $i, 100));
T::same('zesde', ['409 ssc_proof_max', false], [$code($up($o, $image('png', 99, 99))), $view($o)['canUpload']]);
SSC_Proof::add($o->get_id(), 'winkel', $image('png', 98, 98), null, $staff);
T::same('een medewerker mag er altijd een bij hangen', 6, count(SSC_Proof::of($o->get_id())));
T::same('iemand anders heeft zijn eigen vijf', '201 goed', $code($up($o, $image('png', 97, 97), true)));
SSC_Proof::reject((int) SSC_Proof::of($o->get_id())[0]->id, 'unreadable', $staff); as_unschedule_all_actions('ssc_notify');
T::same('afgekeurd telt niet mee', [true, '201 goed'], [$view($o)['canUpload'], $code($up($o, $image('png', 96, 96)))]);

// Controleren
$o = $make('on-hold', $u);
$first = $up($o, $shot)->get_data();
$copy = $make(); $up($copy, $shot);
T::ok('staat in de notitie', str_contains($notes($copy), 'precies dit bestand hangt ook aan bestelling ' . $o->get_order_number()));
T::throws('zonder reden niet', 'ssc_reason', fn() => SSC_Proof::reject($first['proof']['id'], 'zomaar', $staff));
SSC_Proof::reject($first['proof']['id'], 'unreadable', $staff);
$v = $view($o);
T::same('afgekeurd: reden, betaallink en WhatsApp terug', ['rejected', 'unreadable', true, true], [$v['proofs'][0]['status'], $v['proofs'][0]['reason'] ?? '', $v['payerCode'] !== null, $v['whatsapp'] !== null]);
T::ok('afgekeurd houdt annuleren niet tegen', !SSC_Proof::live($o->get_id()));
T::throws('twee keer afkeuren', 'ssc_checked', fn() => SSC_Proof::reject($first['proof']['id'], 'amount', $staff));
T::same('afgekeurd bewijs haalt niemand weg', '409 ssc_proof_checked', $rm($o, $first['proof']['id'], $first['token']));
$r = $up($o, $shot, false, ['replace' => ['id' => $first['proof']['id'], 'token' => $first['token']]]);
T::same('zelfde bestand na afkeuren telt als nieuw, oude blijft staan', [201, 2], [$r->get_status(), count(SSC_Proof::of($o->get_id()))]);
$again = $r->get_data();

// Verplaatsen
$to = $make('pending', $other);
T::throws('naar een onbekende bestelling', 'ssc_order', fn() => SSC_Proof::move($again['proof']['id'], 999999, $staff));
$nr = fn($n, $o) => $o->get_id() === $to->get_id() ? '900' . $n : $n;
add_filter('woocommerce_order_number', $nr, 10, 2);
T::throws('nummer dat bij een andere bestelling hoort', 'ssc_order', fn() => SSC_Proof::move($again['proof']['id'], $to->get_id(), $staff));
remove_filter('woocommerce_order_number', $nr);
$clock = wc_get_order($to->get_id()); $clock->update_meta_data('_ssc_reminded_at', '1'); $clock->save();
SSC_Proof::move($again['proof']['id'], $to->get_id(), $staff);
T::same('de klok van de andere bestelling begint opnieuw', '', SSC_Store::fresh_order($to->get_id())->get_meta('_ssc_reminded_at'));
T::same('hangt nu bij de ander, die het bestand niet ziet', [1, false, $gone], [count($view($to)['proofs']), $view($to)['proofs'][0]['mine'], $code($mine($again['proof']['id'], $other))]);
T::same('de eerste klant kan er niet meer bij', $gone, $rm($o, $again['proof']['id'], $again['token']));

// Geld is binnen
wp_set_current_user($staff);
T::ok('melding', str_contains(SSC_Proof::paid($to->get_id(), $staff), 'betaald'));
$paid = wc_get_order($to->get_id());
T::same('betaald, en het bewijs is gecontroleerd', [true, true, 'ok'], [$paid->is_paid(), (bool) $paid->get_date_paid(), SSC_Proof::get($again['proof']['id'])->status]);
$till = $make('on-hold'); $up($till, $image('png', 91, 91)); $box = function () use (&$till) { ob_start(); SSC_Proof::page(); return ob_get_clean(); };
T::ok('gewoon: geen extra vinkje', !str_contains($box(), 'name="till"'));
SSC_Expire::till($till->get_id(), 'Naomi', false);
T::ok('klant aan de kassa: eerst aanvinken', str_contains($box(), 'name="till" value="1" required'));
T::throws('zonder vinkje niet', 'ssc_till', fn() => SSC_Proof::paid($till->get_id(), $staff));
T::ok('met vinkje wel', str_contains(SSC_Proof::paid($till->get_id(), $staff, true), 'betaald'));
T::throws('twee keer klikken', 'ssc_paid', fn() => SSC_Proof::paid($to->get_id(), $staff));
T::throws('bewijs van een betaalde bestelling blijft bewaard', 'ssc_checked', fn() => SSC_Proof::delete($again['proof']['id'], $staff));
T::throws('en verhuist niet', 'ssc_checked', fn() => SSC_Proof::move($again['proof']['id'], $o->get_id(), $staff));
$v = $view($to);
T::same('na betalen: geen bewijzen, geen upload', ['paid', [], false, null, null], [$v['state'], $v['proofs'], $v['canUpload'], $v['whatsapp'], $v['payerCode']]);
T::same('uploaden na betalen', '409 ssc_proof_closed', $code($up($to, $shot)));
// Betaald gezet in de app van WooCommerce: telt net zo.
$app = $make('on-hold'); $x = $up($app, $shot)->get_data();
wc_get_order($app->get_id())->update_status('processing');
T::same('via WooCommerce zelf betaald', 'ok', SSC_Proof::get($x['proof']['id'])->status);
T::same('gecontroleerd bewijs haalt niemand weg', '409 ssc_proof_checked', $rm($app, $x['proof']['id'], $x['token']));

// Geannuleerd, terugbetaald en 30 dagen
$o = $make('cancelled');
$v = $view($o);
T::same('geannuleerd: wel uploaden, geen betaallink', ['cancelled', true, null, true], [$v['state'], $v['canUpload'], $v['payerCode'], $v['whatsapp'] !== null]);
T::same('ik heb al betaald', 201, $up($o, $shot)->get_status());
T::same('blijft geannuleerd', 'cancelled', wc_get_order($o->get_id())->get_status());
$age = function (WC_Order $o, int $days) { $o = wc_get_order($o->get_id()); $o->get_date_paid() ? $o->set_date_paid(time() - $days * DAY_IN_SECONDS) : $o->update_meta_data('_ssc_closed_at', (string) (time() - $days * DAY_IN_SECONDS)); $o->save(); return wc_get_order($o->get_id()); };
T::same('29 dagen na vervallen', 200, $post('/payment/view', $as($age($o, 29)))->get_status());
T::same('31 dagen na vervallen', [$missing, $missing], [$code($post('/payment/view', $as($age($o, 31)))), $code($up($o, $shot))]);
T::same('31 dagen na betaling', [200, $missing], [$post('/payment/view', $as($age($to, 29)))->get_status(), $code($post('/payment/view', $as($age($to, 31))))]);
wc_get_order($o->get_id())->update_status('on-hold');
T::same('weer actief: de klok is gewist', 200, $post('/payment/view', $as($o))->get_status());
$back = $make('processing'); wc_get_order($back->get_id())->update_status('refunded');
T::same('terugbetaald: niets meer te doen', ['cancelled', false, null], [$view($back)['state'], $view($back)['canUpload'], $view($back)['whatsapp']]);
T::same('en geen bewijs meer', '409 ssc_proof_closed', $code($up($back, $shot)));
T::throws('of op betaald zetten', 'ssc_paid', fn() => SSC_Proof::paid($back->get_id(), $staff));

// Uitverkocht: pas na betaling wordt er iets vastgehouden
$last = T::product('48', ['name' => 'Laatste kussen', 'manage_stock' => true, 'stock_quantity' => 1]);
$buy = function () use ($make, $last) { $o = $make(); foreach ($o->get_items() as $i) $o->remove_item($i->get_id()); $o->add_product($last, 1); $o->calculate_totals(); $o->save(); $o->update_status('on-hold'); return wc_get_order($o->get_id()); };
[$one, $two, $three] = [$buy(), $buy(), $buy()];
$up($two, $shot);
T::same('bestellen en een bewijs sturen houdt niets vast', ['open', 'open', 1], [$view($one)['state'], $view($two)['state'], wc_get_product($last->get_id())->get_stock_quantity()]);
SSC_Proof::paid($three->get_id(), $staff);
$v = $view($one);
T::same('iemand anders betaalde eerst: uitverkocht, geen betaallink, wel uploaden', [0, 'soldout', ['Laatste kussen'], null, true], [wc_get_product($last->get_id())->get_stock_quantity(), $v['state'], $v['soldOut'], $v['payerCode'], $v['canUpload']]);
T::same('de betaler hoort niet wat er op is', ['soldout', false], [$view($one, true)['state'], isset($view($one, true)['soldOut'])]);
T::same('wie al een bewijs stuurde blijft open', 'open', $view($two)['state']);
ob_start(); SSC_Proof::page();
T::ok('en de winkel ziet het tekort', str_contains(ob_get_clean(), 'Uitverkocht: Laatste kussen'));

// Mail
$mail = function (WC_Order $o, bool $admin = false, bool $plain = false) { ob_start(); SSC_Proof::mail_button(wc_get_order($o->get_id()), $admin, $plain); return ob_get_clean(); };
$o = $make('on-hold');
$link = SleepStore_Core::site_url() . '/bestelling/' . $o->get_id() . '?key=' . $o->get_order_key();
T::ok('knop in de mail', str_contains($mail($o), $link) && str_contains($mail($o, false, true), $link));
T::same('niet naar de winkel, niet na betaling, niet bij andere bestellingen', ['', '', ''], [$mail($o, true), $mail($to), $mail($make('on-hold', 0, ['_ssh_source' => '']))]);

// Beheer
ob_start(); SSC_Proof::page(); $html = ob_get_clean();
T::ok('lijst toont naam, bedrag en knoppen', str_contains($html, 'Anita') && str_contains($html, 'SRD 3.744') && str_contains($html, 'Geld is binnen') && str_contains($html, 'Zelfde bestand als bij bestelling'));
ob_start(); SSC_Proof::box($copy); $box = ob_get_clean();
T::ok('blok bij de bestelling, zonder formulier in het formulier', str_contains($box, 'Foto bekijken') && !str_contains($box, '<form'));
T::ok('aandacht', (bool) array_filter(apply_filters('ssc_todo', []), fn($l) => str_contains($l[0], 'wachten op controle')));

// Tegelijk en opruimen
$o = $make();
$in = var_export(['order' => $o->get_id(), 'file' => base64_encode($image('png', 120, 120))], true);
$out = T::parallel(4, "define('SLEEPSTORE_PROOF_DIR', " . var_export($dir, true) . "); \$in=$in; [\$p, \$new] = SSC_Proof::add(\$in['order'], 'klant', base64_decode(\$in['file'])); echo \$p->id, \$new ? 'n' : 'o';");
T::same('vier keer tegelijk hetzelfde bestand: één bewijs', [1, 1], [count(SSC_Proof::of($o->get_id())), count(array_filter($out, fn($x) => str_ends_with($x, 'n')))]);
$before = $files();
wc_get_order($o->get_id())->delete(true);
T::same('bestelling echt gewist: bestand ook', [0, $before - 1], [count(SSC_Proof::of($o->get_id())), $files()]);

// Via WhatsApp
(function () use ($wpdb, $make, $image, $pdf, $notes, $staff, $files) { require __DIR__ . '/test-whatsapp.php'; })();

// Rem
$o = $make();
for ($i = 0; $i < 21; $i++) $last = $code($up($o, 'x'));
T::same('te vaak', '429 ssc_throttle', $last);
array_map('unlink', glob("$dir/*")); rmdir($dir);
