<?php
/** php vergelijk.php voor.json na.json nieuwe-versie [terug|proef] : noemt alles wat na het bijwerken slechter is dan ervoor. Geen uitvoer is goed. */
[, $a, $b, $want] = $argv;
$back = ($argv[4] ?? '') === 'terug'; // de winkel is sindsdien veranderd: alleen kijken of alles er is en werkt
$web = ($argv[4] ?? '') !== 'proef'; // proefdraaien gebeurt naast de winkel, dus zonder bezoek via het web
$a = json_decode((string) @file_get_contents($a), true);
$b = json_decode((string) @file_get_contents($b), true);
$bad = [];
if (!$a || !$b) $bad[] = 'de meting is niet gelukt';
else {
    if ($b['versie'] !== $want) $bad[] = "versie is {$b['versie']} in plaats van $want";
    array_push($bad, ...$b['fouten']);
    foreach (array_diff($a['routes'] ?? [], $b['routes'] ?? []) as $r) $bad[] = "weg voor de site: $r";
    foreach (array_diff($a['tabs'] ?? [], $b['tabs'] ?? []) as $t) $bad[] = "tab weg: $t";
    foreach ($a['tabellen'] ?? [] as $t => $n) {
        if (!isset($b['tabellen'][$t])) $bad[] = "tabel weg: $t";
        // De winkel draait door, dus meer mag. Codes, berichten en logboeken ruimen zichzelf na een tijd op.
        elseif ($back) continue;
        elseif ($b['tabellen'][$t] < $n && !in_array($t, ['ssc_challenge', 'ssc_message', 'ssc_log', 'ssc_checkout', 'ssc_search'], true)) $bad[] = "minder regels in $t: {$b['tabellen'][$t]} in plaats van $n";
        elseif ($n > 20 && $b['tabellen'][$t] < $n / 2) $bad[] = "veel minder regels in $t: {$b['tabellen'][$t]} in plaats van $n";
    }
    // Een klant die net zijn mail bevestigt verliest een regel; een paar minder is dus gewoon.
    if (!$back && $b['klantgegevens'] < $a['klantgegevens'] - 3) $bad[] = "minder klantgegevens: {$b['klantgegevens']} in plaats van {$a['klantgegevens']}";
    if ($web) foreach ($a['web'] ?? [] as $what => $r) if (($b['web'][$what] ?? '') !== $r && !str_ends_with($r, 'kapot')) $bad[] = "$what: nu '" . ($b['web'][$what] ?? 'niets') . "', eerst '$r'";
    if ($web && ($b['web']['zonder sleutel'] ?? '') !== '401') $bad[] = "de plugin weigert niet zonder sleutel: antwoord " . ($b['web']['zonder sleutel'] ?? 'niets');
    // Versies van voor 0.8.0 kunnen dit nog niet zeggen.
    if (isset($b['draait']) && $b['draait'] !== $want && in_array('GET /sleepstore/v1/health', $b['routes'] ?? [], true)) $bad[] = "op het web draait '{$b['draait']}' in plaats van $want";
    if (!$back && $b['instellingen'] !== $a['instellingen']) $bad[] = 'de instellingen of koersen zijn veranderd';
}
foreach ($bad as $x) echo "  * $x\n";
exit($bad ? 1 : 0);
