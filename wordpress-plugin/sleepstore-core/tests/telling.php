<?php
/**
 * Wat gebeurt er als de bestaande klanten van deze winkel met hun nummer inloggen? Leest alleen en toont alleen aantallen,
 * nooit een nummer, naam of adres. Mag dus op een kopie van de winkel, nadat de nummers zijn ingelezen.
 *   wp eval-file wp-content/plugins/sleepstore-core/tests/telling.php
 */
if (!defined('ABSPATH')) exit;
if (!get_option('ssc_backfill')) exit("Eerst de nummers inlezen: WooCommerce, SleepStore.\n");

Closure::bind(function () {
    global $wpdb;
    $out = ['meteen ingelogd' => 0, 'vraagt de naam' => 0, 'extra bewijs' => 0, 'krijgt code per mail (vast of ander land)' => 0];
    $why = ['langer dan ' . (int) SSC_Store::setting('months') . ' maanden stil' => 0, 'meer dan één achternaam' => 0, 'meer dan één mailadres' => 0, 'er is een account' => 0];
    $only = ['met achternaam' => 0, 'zonder achternaam' => 0];
    $cutoff = strtotime('-' . max(1, (int) SSC_Store::setting('months')) . ' months');
    foreach ($wpdb->get_col('SELECT DISTINCT phone FROM ' . SSC_Store::t('phone') . " WHERE phone<>''") as $phone) {
        if (!(SSC_Phone::normalize('+' . $phone)['whatsapp'] ?? false) || !SSC_WhatsApp::allowed_country($phone)) { $out['krijgt code per mail (vast of ander land)']++; continue; }
        $d = self::decide($phone);
        $out[is_array($d) ? 'meteen ingelogd' : ($d === 'name' ? 'vraagt de naam' : 'extra bewijs')]++;
        if ($d !== 'proof') continue;
        $h = self::history($phone);
        // Eén nummer kan om meer redenen extra bewijs vragen; deze aantallen tellen dus niet op tot het totaal.
        $hit = [!array_filter($h, fn($r) => $r['live'] && $r['created'] > $cutoff), count(array_unique(array_filter(array_column($h, 'last')))) > 1, count(array_unique(array_filter(array_column($h, 'email')))) > 1, self::indexed_users($phone) || array_filter(array_column($h, 'customer'))];
        foreach (array_keys($why) as $i => $k) $why[$k] += (int) (bool) $hit[$i];
        if ($hit[0] && !$hit[1] && !$hit[2] && !$hit[3]) $only[array_filter(array_column($h, 'last')) ? 'met achternaam' : 'zonder achternaam']++;
    }
    echo "Verschillende nummers\n";
    foreach ($out as $k => $v) echo "  $k: $v\n";
    echo "Waarom extra bewijs\n";
    foreach ($why as $k => $v) echo "  $k: $v\n";
    echo "Alleen omdat het lang stil was: gastbestellingen van één persoon, geen account\n";
    foreach ($only as $k => $v) echo "  $k: $v\n";

    // Vorm van wat niet te lezen was: elk cijfer na de eerste twee wordt #, elke letter a.
    $raw = Closure::bind(fn() => self::raw_phones(), null, SSC_Store::class)();
    $shapes = [];
    foreach (array_merge($raw['user'], $raw['order']) as $r) {
        if (SSC_Phone::normalize((string) $r->phone)) continue;
        $n = 0;
        $s = preg_replace_callback('/\p{L}|\d/u', function ($m) use (&$n) { return ctype_digit($m[0]) ? (++$n > 2 ? '#' : $m[0]) : 'a'; }, trim((string) $r->phone)) ?? '?';
        $shapes[$s] = ($shapes[$s] ?? 0) + 1;
    }
    arsort($shapes);
    echo "Vorm van de onduidelijke nummers\n";
    foreach ($shapes as $s => $v) echo "  $s: $v\n";
    $orders = array_sum(array_map(fn($s) => (int) wc_orders_count(substr($s, 3)), array_keys(wc_get_order_statuses())));
    $top = $wpdb->get_col('SELECT COUNT(*) n FROM ' . SSC_Store::t('phone') . " WHERE source='order' AND phone<>'' GROUP BY phone ORDER BY n DESC LIMIT 5");
    echo 'Klantaccounts: ', (int) (count_users()['avail_roles']['customer'] ?? 0), ', bestellingen: ', $orders, ', zonder nummer: ', $orders - count($raw['order']), "\n";
    echo 'Meeste bestellingen op één nummer: ', implode(', ', $top), "\n";
}, null, SSC_Login::class)();
