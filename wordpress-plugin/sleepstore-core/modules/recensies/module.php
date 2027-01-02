<?php
/**
 * Recensies zelf invoeren, in plaats van Trustindex. Alleen echte recensies van Facebook of Google overnemen, met de datum en
 * naam zoals ze daar staan. In WordPress staan ze op de tab Recensies; de site haalt ze op via /reviews.
 *
 * Vraagt ook om een recensie: één WhatsApp bericht, een paar dagen nadat een bestelling is afgerond. Alleen aan wie zijn nummer
 * bevestigde en aanbiedingen via WhatsApp goed vindt, en hooguit eens per jaar. Staat standaard uit.
 */

if (!defined('ABSPATH')) exit;
require_once __DIR__ . '/../hulp.php';

final class SSC_Reviews {
    const TYPE = 'ssc_review';
    const SOURCES = ['google' => 'Google', 'facebook' => 'Facebook', 'overig' => 'Anders (zonder logo)'];

    public static function all(): array {
        $posts = get_posts(['post_type' => self::TYPE, 'post_status' => 'publish', 'numberposts' => 500, 'orderby' => ['menu_order' => 'ASC', 'date' => 'DESC']]);
        $list = array_map(fn($p) => [
            'id' => $p->ID,
            'name' => $p->post_title,
            'text' => trim(wp_strip_all_tags($p->post_content)),
            // Klein vierkant plaatje van WordPress; de site maakt het rond. Zonder foto: null.
            'photo' => get_the_post_thumbnail_url($p, 'thumbnail') ?: null,
            'source' => (string) get_post_meta($p->ID, '_ssc_source', true),
            'month' => (string) get_post_meta($p->ID, '_ssc_month', true),
            'featured' => (bool) get_post_meta($p->ID, '_ssc_featured', true),
            'products' => array_map('intval', array_filter(explode(',', (string) get_post_meta($p->ID, '_ssc_products', true)))),
            'categories' => array_values(array_filter(explode(',', (string) get_post_meta($p->ID, '_ssc_categories', true)))),
        ], $posts);
        return ['score' => (string) SSC_Store::setting('review_score'), 'count' => (int) SSC_Store::setting('review_count'), 'reviews' => $list];
    }

    public static function box(WP_Post $p): void {
        wp_nonce_field('ssc_review', 'ssc_review_nonce');
        $v = fn(string $k) => (string) get_post_meta($p->ID, "_ssc_$k", true);
        echo '<p>Zet de volledige naam in de titel en de tekst van de recensie in het tekstvak, precies zoals de klant het schreef.</p><p><label>Waar geplaatst <select name="ssc_source">';
        foreach (self::SOURCES as $k => $label) echo '<option value="' . esc_attr($k) . '"' . selected($v('source') ?: 'google', $k, false) . '>' . esc_html($label) . '</option>';
        echo '</select></label></p>';
        echo '<p><label>Maand en jaar <input type="month" name="ssc_month" value="' . esc_attr($v('month')) . '" placeholder="2026-12"></label></p>';
        echo '<p><label>Productnummers, met komma ertussen <input name="ssc_products" value="' . esc_attr($v('products')) . '"></label></p>';
        $chosen = explode(',', $v('categories'));
        echo '<p>Eerst tonen bij:<br>';
        foreach (get_terms(['taxonomy' => 'product_cat', 'hide_empty' => false]) ?: [] as $t) echo '<label style="margin-right:12px"><input type="checkbox" name="ssc_categories[]" value="' . esc_attr($t->slug) . '"' . checked(in_array($t->slug, $chosen, true), true, false) . '> ' . esc_html($t->name) . '</label>';
        echo '</p><p><label><input type="checkbox" name="ssc_featured" value="1"' . checked($v('featured'), '1', false) . '> Uitgelicht op de homepage</label></p>';
    }

    public static function save(int $id): void {
        if (!isset($_POST['ssc_review_nonce']) || !wp_verify_nonce(sanitize_key($_POST['ssc_review_nonce']), 'ssc_review') || !current_user_can('edit_post', $id) || wp_is_post_revision($id)) return;
        self::store($id, wp_unslash($_POST));
    }

    public static function store(int $id, array $in): void {
        $source = SSC_Module::text($in['ssc_source'] ?? '', 20);
        $month = SSC_Module::text($in['ssc_month'] ?? '', 7);
        update_post_meta($id, '_ssc_source', isset(self::SOURCES[$source]) ? $source : 'overig');
        update_post_meta($id, '_ssc_month', preg_match('/^20\d\d-(0[1-9]|1[0-2])$/D', $month) ? $month : '');
        update_post_meta($id, '_ssc_products', implode(',', array_filter(array_map('absint', explode(',', SSC_Module::text($in['ssc_products'] ?? '', 200))))));
        update_post_meta($id, '_ssc_categories', implode(',', array_filter(array_map('sanitize_title', array_filter((array) ($in['ssc_categories'] ?? []), 'is_string')))));
        update_post_meta($id, '_ssc_featured', empty($in['ssc_featured']) ? '' : '1');
    }

    // Vragen om een recensie

    /** Bij het afronden inplannen. Of het echt mag, wordt pas bij het versturen bekeken. */
    public static function plan($order_id): void {
        if (!SSC_Store::setting('review_ask') || !function_exists('as_schedule_single_action') || as_has_scheduled_action('ssc_review_ask', [(int) $order_id, 1], 'sleepstore-core')) return;
        as_schedule_single_action(SSC_Alerts::daytime(time() + (int) SSC_Store::setting('review_days') * DAY_IN_SECONDS), 'ssc_review_ask', [(int) $order_id, 1], 'sleepstore-core');
    }

    public static function ask(int $order_id, int $attempt = 1): string {
        $o = wc_get_order($order_id);
        if (!SSC_Store::setting('review_ask') || !$o instanceof WC_Order || !$o->has_status('completed') || (float) $o->get_total_refunded() > 0) return 'skipped';
        $user = (int) $o->get_customer_id();
        if (!$user || !get_userdata($user) || SSC_Login::is_staff($user)) return 'skipped';
        $c = SSC_Store::customer($user);
        if (!$c->phone || !$c->phone_at || !$c->wa_ok || (int) get_user_meta($user, '_ssc_review_asked', true) > time() - YEAR_IN_SECONDS) return 'skipped';
        $result = SSC_WhatsApp::deliver($c->phone, 'review_ask', [], null, "review:$user:" . gmdate('Y'));
        if ($result === 'sent') update_user_meta($user, '_ssc_review_asked', time());
        if ($result === 'retry' && $attempt < 4) as_schedule_single_action(SSC_Alerts::daytime(time() + HOUR_IN_SECONDS), 'ssc_review_ask', [$order_id, $attempt + 1], 'sleepstore-core');
        return $result;
    }

    public static function admin(): void {
        echo SSC_Module::form('review_score', '<label>Cijfer <input type="text" name="score" size="4" value="' . esc_attr((string) SSC_Store::setting('review_score')) . '"></label> <label>Aantal recensies <input name="count" type="number" size="6" value="' . esc_attr((string) SSC_Store::setting('review_count')) . '"></label>', 'Opslaan', true);
        SSC_Module::split('Automatisch vragen via WhatsApp', 'Eén bericht per klant per jaar, nadat een bestelling is afgerond. Alleen aan klanten die aanbiedingen via WhatsApp goed vinden.' . (SSC_WhatsApp::mode() === 'off' ? ' WhatsApp staat nu uit, dus er gaat nog niets weg.' : ''));
        echo SSC_Module::form('review_ask', '<label><input type="checkbox" name="on" value="1"' . checked((bool) SSC_Store::setting('review_ask'), true, false) . '> Vraag klanten om een recensie</label><label class="naast">Dagen na het afronden <input type="number" name="days" min="1" max="60" value="' . (int) SSC_Store::setting('review_days') . '"></label><label>Pagina waar klanten een recensie schrijven <input type="url" name="url" placeholder="https://" value="' . esc_attr((string) SSC_Store::setting('review_url')) . '"></label>', 'Opslaan', true);
        SSC_Module::split('Recensies op de site', '', '<a class="button" href="' . esc_url(admin_url('post-new.php?post_type=' . self::TYPE)) . '">Recensie toevoegen</a>');
        SSC_Module::table(['Foto', 'Naam', 'Recensie', 'Status', ''], array_map(fn($p) => [
            ['html' => get_the_post_thumbnail($p, [40, 40], ['alt' => '', 'style' => 'width:40px;height:40px;border-radius:50%;object-fit:cover;display:block'])],
            $p->post_title, wp_trim_words($p->post_content, 18, '...'), $p->post_status === 'publish' ? 'Zichtbaar' : 'Niet zichtbaar',
            ['html' => '<a href="' . esc_url((string) get_edit_post_link($p->ID)) . '">Aanpassen</a>'],
        ], get_posts(['post_type' => self::TYPE, 'post_status' => ['publish', 'draft', 'pending', 'private'], 'numberposts' => 200, 'orderby' => 'menu_order date'])), 'Er staan nog geen recensies op de site.');
    }

    public static function boot(): void {
        add_filter('ssc_defaults', fn($d) => $d + ['review_score' => '4.8', 'review_count' => 19, 'review_ask' => false, 'review_days' => 7]); // opgegeven door Justin, 28 dec 2026
        add_action('init', function () {
            add_theme_support('post-thumbnails', [self::TYPE]); // niet elk thema zet dit zelf aan
            $caps = array_fill_keys(['edit_post', 'read_post', 'delete_post', 'edit_posts', 'edit_others_posts', 'delete_posts', 'publish_posts', 'read_private_posts', 'create_posts'], 'manage_woocommerce');
            register_post_type(self::TYPE, [
                'labels' => ['name' => 'Recensies', 'singular_name' => 'Recensie', 'add_new_item' => 'Recensie toevoegen', 'edit_item' => 'Recensie bewerken',
                    'featured_image' => 'Foto van de klant (mag leeg blijven)', 'set_featured_image' => 'Foto kiezen of uploaden', 'remove_featured_image' => 'Foto weghalen', 'use_featured_image' => 'Gebruik deze foto'],
                'public' => false, 'show_ui' => true, 'show_in_menu' => false, 'show_in_rest' => false,
                'supports' => ['title', 'editor', 'thumbnail', 'page-attributes'], 'capabilities' => $caps, 'map_meta_cap' => false,
                'register_meta_box_cb' => fn() => add_meta_box('ssc_review', 'Gegevens', [self::class, 'box'], self::TYPE, 'normal', 'high'),
            ]);
        });
        add_action('save_post_' . self::TYPE, [self::class, 'save']);
        add_filter('ssc_templates', fn($t) => $t + ['review_ask' => ['name' => 'sleepstore_recensie', 'marketing' => true]]);
        add_action('woocommerce_order_status_completed', [self::class, 'plan']);
        add_action('ssc_review_ask', [self::class, 'ask'], 10, 2);
        SSC_Module::action('review_ask', function (array $p) {
            $days = absint($p['days'] ?? 0);
            if ($days < 1 || $days > 60) throw new SSC_Error('ssc_days', 'Kies 1 tot 60 dagen.', 400);
            $url = trim(SSC_Module::text($p['url'] ?? '', 300));
            if ($url !== '' && !(str_starts_with($url, 'https://') && wp_http_validate_url($url))) throw new SSC_Error('ssc_url', 'Plak het hele adres, met https:// ervoor.', 400);
            SSC_Store::save(['review_ask' => !empty($p['on']), 'review_days' => $days, 'review_url' => $url]);
            return empty($p['on']) ? 'Opgeslagen. Er wordt niet om recensies gevraagd.' : 'Opgeslagen. Geldt voor bestellingen die vanaf nu worden afgerond.';
        });
        SSC_Module::route('GET', '/reviews', fn() => self::all());
        SSC_Module::section('recensies', '', [self::class, 'admin']);
        SSC_Module::action('review_score', function (array $p) {
            $score = str_replace(',', '.', SSC_Module::text($p['score'] ?? '', 4));
            if (!preg_match('/^[0-5](\.\d)?$/D', $score) || (float) $score > 5) throw new SSC_Error('ssc_score', 'Vul een cijfer in van 0 tot 5, met hooguit één cijfer achter de komma.', 400);
            SSC_Store::save(['review_score' => $score, 'review_count' => absint($p['count'] ?? 0)]);
            return 'Opgeslagen.';
        });
    }
}

SSC_Module::register('recensies', 'Recensies', [SSC_Reviews::class, 'boot']);
