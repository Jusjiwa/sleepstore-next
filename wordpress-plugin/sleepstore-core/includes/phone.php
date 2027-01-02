<?php
/**
 * Eén schrijfwijze voor telefoonnummers: alleen cijfers, met landcode (5978123456). Zelfde regels als normalizePhone in
 * src/lib/phone.ts van de site; beide draaien op tests/phone-cases.json. Wijzig ze altijd samen.
 *
 * Suriname volgens het nummerplan bij de ITU (stand 2026): vast 6 cijfers vanaf 2 tot en met 5, mobiel 7 cijfers vanaf
 * 7 of 8, en 7 cijfers vanaf 6 of 9 voor overige diensten. Alles wat daar niet in past is onduidelijk: niet raden.
 */

if (!defined('ABSPATH')) exit;

final class SSC_Phone {
    /** Landcode => [minste, meeste cijfers na de landcode]. De nul vooraan (binnenlands kiezen) valt weg. */
    const COUNTRIES = [
        '31' => [9, 9], '32' => [8, 9], '33' => [9, 9], '44' => [9, 10], '49' => [7, 11],
        '592' => [7, 7], '594' => [9, 9], '599' => [7, 8], '297' => [7, 7], '55' => [10, 11], '1' => [10, 10],
    ];

    /** ['digits' => '5978123456', 'whatsapp' => true], of null als het nummer onduidelijk is. */
    public static function normalize(string $raw): ?array {
        $s = preg_replace('/[\p{Cf}\p{Cc}]+/u', '', $raw); // onzichtbare tekens, zoals bij plakken uit contacten
        $s = $s === null ? null : preg_replace('/[\p{Z}\p{Pd}.\x{2212}]+/u', '', $s);
        if ($s === null) return null;
        $s = str_replace(['(', ')'], '', preg_replace('/(?<=.)\(0\)/', '', $s));
        if (!preg_match('/^\+?[0-9]{6,20}$/D', $s)) return null;
        if ($s[0] === '+') return self::international(preg_replace('/^\+(00)?/', '', $s));
        if (str_starts_with($s, '00')) return self::international(substr($s, 2));
        // Zonder landcode: alleen vormen die maar één ding kunnen betekenen. 0597 met 6 cijfers is ook een Nederlands netnummer.
        if (preg_match('/^0?([6-9][0-9]{6}|[2-5][0-9]{5})$/', $s, $m)) return self::international('597' . $m[1]);
        if (preg_match('/^(597[0-9]{6,8}|0597[6-9][0-9]{6})$/', $s)) return self::international(ltrim($s, '0'));
        if (preg_match('/^(?:310?|0)(6[0-9]{8})$/', $s, $m)) return self::international('31' . $m[1]);
        return null;
    }

    private static function international(string $d): ?array {
        if (str_starts_with($d, '597')) {
            // "+597 5978123456": landcode gekozen en nog eens getypt.
            if (!preg_match('/^597(?:597)?0?([6-9][0-9]{6}|[2-5][0-9]{5})$/', $d, $m)) return null;
            return ['digits' => '597' . $m[1], 'whatsapp' => (bool) preg_match('/^[78][0-9]{6}$/', $m[1])];
        }
        foreach (self::COUNTRIES as $code => [$min, $max]) {
            $code = (string) $code;
            if (!str_starts_with($d, $code)) continue;
            $n = preg_replace('/^0/', '', substr($d, strlen($code)));
            if (strlen($n) < $min || strlen($n) > $max || $n[0] === '0') return null;
            return ['digits' => $code . $n, 'whatsapp' => $code !== '31' || $n[0] === '6'];
        }
        return preg_match('/^[1-9][0-9]{7,14}$/', $d) ? ['digits' => $d, 'whatsapp' => true] : null;
    }

    /** Voor velden die mensen lezen: +5978123456. */
    public static function display(string $digits): string {
        return $digits === '' ? '' : '+' . $digits;
    }
}
