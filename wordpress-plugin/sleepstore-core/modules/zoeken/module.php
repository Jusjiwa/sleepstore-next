<?php
/**
 * Zoeklogboek: waar mensen naar zoeken en wat ze niet vinden. Alleen opgeteld per dag en woord, nooit wie er zocht.
 * De site stuurt een zoekopdracht pas als iemand klaar is met typen, en wacht niet op het antwoord.
 */

if (!defined('ABSPATH')) exit;
require_once __DIR__ . '/../hulp.php';

final class SSC_Search {
    const MAX_DAY = 2000; // verschillende woorden per dag; daarboven is het een robot

    private static function t(): string {
        return SSC_Store::t('search');
    }

    /** Null als het geen zoekwoord is, of als het op een mailadres, telefoonnummer of ordernummer lijkt. */
    public static function term($raw): ?string {
        if (!is_string($raw)) return null;
        $s = mb_strtolower(trim((string) preg_replace('/\s+/u', ' ', sanitize_text_field($raw))));
        if (mb_strlen($s) < 2 || mb_strlen($s) > 60 || str_contains($s, '@') || preg_match_all('/\d/', $s) >= 6) return null;
        return $s;
    }

    public static function add(array $in): array {
        $term = self::term($in['term'] ?? null);
        if ($term === null) return ['ok' => true];
        global $wpdb;
        $day = wp_date('Y-m-d');
        $click = empty($in['clicked']) ? 0 : 1;
        $results = min(999, absint($in['results'] ?? 0));
        $known = SSC_Store::run('UPDATE ' . self::t() . ' SET searches=searches+%d, clicks=clicks+%d, results=IF(%d,results,%d) WHERE day=%s AND term=%s', 1 - $click, $click, $click, $results, $day, $term);
        if ($known || $click) return ['ok' => true]; // een klik hoort altijd bij een zoekopdracht die er al staat
        if ((int) $wpdb->get_var($wpdb->prepare('SELECT COUNT(*) FROM ' . self::t() . ' WHERE day=%s', $day)) >= self::MAX_DAY) return ['ok' => true];
        SSC_Store::run('INSERT INTO ' . self::t() . ' (day, term, results, searches) VALUES (%s,%s,%d,1) ON DUPLICATE KEY UPDATE searches=searches+1', $day, $term, $results);
        return ['ok' => true];
    }

    public static function top(bool $nothing_found, int $days = 30): array {
        global $wpdb;
        return $wpdb->get_results($wpdb->prepare('SELECT term, SUM(searches) n, SUM(clicks) clicks FROM ' . self::t() . ' WHERE day>=%s' . ($nothing_found ? ' AND results=0' : '') . ' GROUP BY term ORDER BY n DESC, term LIMIT 40', wp_date('Y-m-d', time() - $days * DAY_IN_SECONDS)));
    }

    public static function admin(): void {
        SSC_Module::split('Meest gezocht', 'De afgelopen 30 dagen, zonder te bewaren wie er zocht.');
        SSC_Module::table(['Zoekwoord', 'Keer gezocht', 'Keer doorgeklikt'], array_map(fn($r) => [$r->term, $r->n, $r->clicks], self::top(false)));
        SSC_Module::split('Niets gevonden');
        SSC_Module::table(['Zoekwoord', 'Keer gezocht'], array_map(fn($r) => [$r->term, $r->n], self::top(true)));
    }

    public static function boot(): void {
        SSC_Module::tables('search', '1', fn($c) => ['search' => 'CREATE TABLE ' . self::t() . " (
            day date NOT NULL,
            term varchar(60) NOT NULL,
            results smallint(5) unsigned NOT NULL DEFAULT 0,
            searches int(10) unsigned NOT NULL DEFAULT 0,
            clicks int(10) unsigned NOT NULL DEFAULT 0,
            PRIMARY KEY  (day,term)
        ) $c;"]);
        add_action('ssc_daily', fn() => SSC_Store::run('DELETE FROM ' . self::t() . ' WHERE day<%s', wp_date('Y-m-d', time() - 2 * YEAR_IN_SECONDS)));
        SSC_Module::route('POST', '/search-log', fn($req) => self::add(SSC_Module::body($req)));
        SSC_Module::section('zoeken', '', [self::class, 'admin']);
        SSC_Module::todo(function () {
            $r = self::top(true)[0] ?? null;
            return $r && $r->n >= 5 ? [["Klanten zoeken naar \"{$r->term}\" en vinden niets", "{$r->n} keer in de afgelopen 30 dagen.", 'Zoekwoorden', SSC_Admin::url('zoeken'), 'kort' => 'Klanten zoeken vaak naar iets dat ze niet vinden, zie winkel_bekijken']] : [];
        });
    }
}

SSC_Module::register('zoeken', 'Zoeklogboek', [SSC_Search::class, 'boot']);
