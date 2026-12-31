<?php
/**
 * Plugin Name: SleepStore Testkopie slot
 * Description: Houdt een kopie van de winkel binnen: geen mail, geen WhatsApp, geen webhooks, geen tracking. Doet niets op sleepstore.sr zelf.
 * Version: 1.2.0
 *
 * Hoort in wp-content/mu-plugins/ van de KOPIE, voordat iemand de kopie voor het eerst opent.
 * Uitzonderingen, alleen in wp-config.php van de kopie en gescheiden door komma's:
 *   SLEEPSTORE_TEST_MAIL     adressen die wel mail mogen krijgen, ook via Elastic Email
 *   SLEEPSTORE_WA_ONLY       proefnummers met landcode; dezelfde regel die SleepStore Core gebruikt
 *   SLEEPSTORE_TEST_HOSTS    extra hosts waar de kopie mee mag praten
 *
 * Grens: dit houdt alles tegen wat via WordPress loopt. Een plugin die zelf curl gebruikt gaat hier langs; daarom
 * staan de bekende (pixel, WhatsApp, Jetpack) op de kopie helemaal uit. Zie README.md voor de controle.
 */

if (!defined('ABSPATH')) exit;

final class SleepStore_Testkopie {
    const LIVE = ['sleepstore.sr', 'www.sleepstore.sr'];
    const UIT = '/pixelyoursite|pixel-?your|jetpack|whats-?app|sleepstore-?wa\b|google-analytics|google-listings|facebook-for-woo/i';
    const OPEN = ['api.wordpress.org', 'downloads.wordpress.org'];

    public static function init(): void {
        // Komt het bestand ooit op de echte winkel terecht, dan doet het daar niets.
        if (in_array(self::host((string) get_option('home')), self::LIVE, true)) return;

        foreach (['option_active_plugins' => false, 'site_option_active_sitewide_plugins' => true] as $hook => $keys)
            add_filter($hook, fn($list) => is_array($list) ? ($keys
                ? array_filter($list, fn($f) => !preg_match(self::UIT, (string) $f), ARRAY_FILTER_USE_KEY)
                : array_values(array_filter($list, fn($f) => !preg_match(self::UIT, (string) $f)))) : $list, PHP_INT_MAX);

        add_filter('pre_wp_mail', [self::class, 'mail'], PHP_INT_MAX, 2);
        add_action('phpmailer_init', [self::class, 'mailer'], PHP_INT_MAX);
        add_filter('pre_http_request', [self::class, 'http'], PHP_INT_MAX, 3);
        add_filter('woocommerce_webhook_should_deliver', '__return_false', PHP_INT_MAX);
        // Wat de bezoeker zijn browser laat versturen (popup van de nieuwsbrief, pixels) komt nooit langs PHP.
        add_action('send_headers', fn() => header("Content-Security-Policy: connect-src 'self'; form-action 'self'; frame-src 'self'"), PHP_INT_MAX);
        add_filter('pre_option_blog_public', fn() => '0', PHP_INT_MAX);
        add_action('admin_notices', fn() => print('<div class="notice notice-error"><p><strong>TESTKOPIE.</strong> Mail, WhatsApp, webhooks en tracking staan dicht. Zet deze kopie nooit met Push terug naar de echte winkel: nieuwe bestellingen gaan dan verloren.</p></div>'));
    }

    /** true = de afzender denkt dat het gelukt is, er gaat niets weg. */
    public static function mail($pre, $atts) {
        $to = is_array($atts['to']) ? $atts['to'] : explode(',', (string) $atts['to']);
        $headers = is_array($atts['headers'] ?? '') ? implode("\n", $atts['headers']) : (string) ($atts['headers'] ?? '');
        return self::mag_mailen($to) && !preg_match('/^\s*b?cc\s*:/im', $headers) ? $pre : true;
    }

    /** Tweede slot, voor plugins die wp_mail vervangen: zonder ontvangers weigert PHPMailer te versturen. */
    public static function mailer($m): void {
        if (!self::mag_mailen(array_keys($m->getAllRecipientAddresses()))) $m->clearAllRecipients();
    }

    private static function mag_mailen(array $to): bool {
        $ok = array_map('strtolower', self::lijst('SLEEPSTORE_TEST_MAIL'));
        foreach ($to as $a) if (!in_array(strtolower(trim(preg_replace('/^.*<([^>]+)>\s*$/s', '$1', (string) $a))), $ok, true)) return false;
        return (bool) $to;
    }

    public static function http($pre, $args, $url) {
        $host = self::host((string) $url);
        $eigen = array_merge(self::OPEN, self::lijst('SLEEPSTORE_TEST_HOSTS'), [self::host((string) get_option('home')), 'localhost', '127.0.0.1']);
        if ($host !== 'graph.facebook.com' && in_array($host, $eigen, true)) return $pre;
        if ($host === 'graph.facebook.com' && self::mag_appen($args['body'] ?? null)) return $pre;
        if ($host === 'api.elasticemail.com' && self::mag_elastic((string) parse_url((string) $url, PHP_URL_PATH), $args)) return $pre;
        return new WP_Error('sleepstore_testkopie', "Tegengehouden op de testkopie: $host");
    }

    /** Alleen versturen (v4), en alleen als elke ontvanger op de lijst staat. Contacten en campagnes blijven dicht. */
    private static function mag_elastic(string $path, array $args): bool {
        $data = is_string($args['body'] ?? null) ? json_decode($args['body'], true) : null;
        $to = $data['Recipients'] ?? null;
        if (strtoupper((string) ($args['method'] ?? '')) !== 'POST' || rtrim($path, '/') !== '/v4/emails/transactional' || !is_array($to) || array_diff(array_keys($to), ['To', 'CC', 'BCC'])) return false;
        $all = [];
        foreach ($to as $list) foreach ((array) $list as $a) {
            if (!is_string($a)) return false;
            $all[] = $a;
        }
        return self::mag_mailen($all);
    }

    private static function mag_appen($body): bool {
        $data = is_string($body) ? json_decode($body, true) : $body;
        $to = is_array($data) && is_scalar($data['to'] ?? null) ? preg_replace('/\D/', '', (string) $data['to']) : '';
        return $to !== '' && in_array($to, preg_replace('/\D/', '', self::lijst('SLEEPSTORE_WA_ONLY')), true);
    }

    private static function host(string $url): string { return strtolower((string) parse_url($url, PHP_URL_HOST)); }

    private static function lijst(string $c): array {
        return defined($c) ? array_values(array_filter(array_map('trim', explode(',', (string) constant($c))))) : [];
    }
}

SleepStore_Testkopie::init();
