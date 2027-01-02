<?php
// php tests/phone-test.php : de gedeelde testgevallen, zonder WordPress.
define('ABSPATH', __DIR__);
require __DIR__ . '/../includes/phone.php';
$bad = 0;
$cases = json_decode(file_get_contents(__DIR__ . '/phone-cases.json'), true)['cases'];
foreach ($cases as $c) {
    $r = SSC_Phone::normalize($c['in']);
    $want = $c['digits'] === null ? null : ['digits' => $c['digits'], 'whatsapp' => $c['whatsapp']];
    if ($r !== $want) { $bad++; echo 'FOUT ', json_encode($c['in']), ' gaf ', json_encode($r), ' verwacht ', json_encode($want), "\n"; }
}
if (SSC_Phone::normalize("\xff8123456") !== null) { $bad++; echo "FOUT kapotte tekens\n"; }
echo count($cases), " gevallen, $bad fout\n";
exit($bad ? 1 : 0);
