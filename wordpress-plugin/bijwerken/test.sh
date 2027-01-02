#!/usr/bin/env bash
# Proef voor bijwerken.sh in een lokale proefwinkel: van de vorige versie naar deze, terug, en zeven met opzet kapotte versies.
#   test.sh <map van WordPress>      de winkel moet draaien op localhost (WP_ENVIRONMENT_TYPE local)
# Zet de pluginmap van de proefwinkel daarna terug zoals hij was.
set -uo pipefail
hier=$(cd "$(dirname "$0")" && pwd)
root=$1
wp=${WP:-wp}
root=$(cd "$root" && pwd)
w() { (cd "$root" && "$wp" --path="$root" "$@"); }
[ "$(w --skip-plugins eval 'echo wp_get_environment_type() . parse_url(home_url(), PHP_URL_HOST);' 2>/dev/null)" = locallocalhost ] || { echo "Alleen in een lokale proefwinkel."; exit 1; }

nieuw=$hier/../sleepstore-core
hoofd=sleepstore-core.php
versie() { sed -n 's/^ \* Version: *//p' "$1/$hoofd"; }
werk=$(mktemp -d)
plugin=$root/wp-content/plugins/sleepstore-core
mv "$plugin" "$werk/eigen"
# Zoals bij Cloudways: wp-config.php laadt een bestand zonder pad.
cp -p "$root/wp-config.php" "$werk/wp-config.php"
echo '<?php' >"$root/proef-los.php"
sed -i "1a require 'proef-los.php';" "$root/wp-config.php"
trap 'cp -p "$werk/wp-config.php" "$root/wp-config.php"; rm -f "$root/proef-los.php"; rm -rf "$plugin"; mv "$werk/eigen" "$plugin"; rm -rf "$werk"' EXIT

# De vorige versie: de laatste commit met een ander versienummer.
ref=
for c in $(git -C "$nieuw" log --format=%h -- "$hoofd"); do
  v=$(git -C "$nieuw" show "$c:./$hoofd" 2>/dev/null | sed -n 's/^ \* Version: *//p')
  [ -n "$v" ] && [ "$v" != "$(versie "$nieuw")" ] && { ref=$c; break; }
done
[ -n "$ref" ] || { echo "Geen vorige versie gevonden (haal de hele geschiedenis op)."; exit 1; }
mkdir "$plugin" && (cd "$nieuw" && git archive "$ref" .) | tar -x -C "$plugin"
oud=$(versie "$plugin")

export SSC_BACKUP=$werk/kopieen SSC_WACHT=${SSC_WACHT:-3} SSC_LOKAAL=1 WP=$wp
goed=0; fout=0
ok() { if [ "$2" = "$3" ]; then goed=$((goed + 1)); echo "goed: $1"; else fout=$((fout + 1)); echo "FOUT: $1: verwacht '$2', kreeg '$3'"; sed 's/^/    /' "$werk/log"; fi; }
reden() { grep -q "$1" "$werk/log" && echo ja; }
bij() { "$hier/bijwerken.sh" "$root" "$@" >"$werk/log" 2>&1; echo $?; }

# Gegevens die elke keer precies hetzelfde moeten blijven.
w plugin activate sleepstore-core >/dev/null 2>&1
cat >"$werk/vul.php" <<'P'
<?php
$all = array_fill_keys(array_map(fn($f) => basename(dirname($f)), glob(WP_PLUGIN_DIR . '/sleepstore-core/modules/*/module.php')), true);
SSC_Store::save(['modules' => $all + ['login' => true], 'day_cap' => 123]);
P
cat >"$werk/vul2.php" <<'P'
<?php
update_option('pws_usd_to_srd', '39'); update_option('pws_usd_to_eur', '0.89');
$mail = 'bijwerken' . time() . '@example.com';
$id = wc_create_new_customer($mail, '', wp_generate_password());
$c = new WC_Customer($id); $c->set_billing_phone('8' . random_int(100000, 999999)); $c->save();
update_user_meta($id, '_ssc_email_unproven', 1);
$o = wc_create_order(['customer_id' => $id]); $o->set_billing_phone('+5978' . random_int(100000, 999999)); $o->save();
SSC_Store::customer($id);
P
cat >"$werk/lees.php" <<'P'
<?php
global $wpdb;
foreach ($wpdb->get_col("SHOW TABLES LIKE '{$wpdb->prefix}ssc\\_%'") as $t) if (!str_ends_with($t, '_log')) $all[$t] = $wpdb->get_results("SELECT * FROM `$t` ORDER BY 1, 2", ARRAY_A);
$all['meta'] = $wpdb->get_results("SELECT user_id, meta_key, meta_value FROM $wpdb->usermeta WHERE meta_key LIKE '\\_ssc\\_%' ORDER BY umeta_id", ARRAY_A);
$all['opties'] = [get_option('ssc_settings'), get_option('pws_usd_to_srd'), get_option('pws_usd_to_eur'), count(wc_get_orders(['limit' => -1, 'return' => 'ids']))];
echo array_sum(array_map('count', $all)), ' ', md5(serialize($all));
P
w eval-file "$werk/vul.php" && w eval-file "$werk/vul2.php" || exit 1
begin=$(w eval-file "$werk/lees.php")
echo "Gegevens vooraf: $begin"
gelijk() { ok "$1: alle gegevens gelijk" "$begin" "$(w eval-file "$werk/lees.php")"; }

# Een kapotte versie maken: kopie van de nieuwe met een hoger nummer en een regel PHP erbij.
kapot() {
  rm -rf "$werk/kapot"; cp -R "$nieuw" "$werk/kapot"
  sed -i 's/^ \* Version: .*/ * Version: 99.0/' "$werk/kapot/$hoofd"
  echo "$1" >>"$werk/kapot/$hoofd"
}

ok "van $oud naar $(versie "$nieuw")" 0 "$(cd "$hier" && bij ../sleepstore-core)"
ok "nieuwe versie staat erop" "$(versie "$nieuw")" "$(versie "$plugin")"
ok "geen proefbestanden op de winkel" "" "$(find "$plugin" -name test.php -o -name tests)"
gelijk "na bijwerken"
ok "dezelfde versie nog een keer" 1 "$(bij "$nieuw")"

nu=$(versie "$nieuw")
kapot 'dit is geen php('
ok "typfout: gaat niet live" 1 "$(bij "$werk/kapot")"
ok "  om de goede reden" ja "$(reden 'fout in sleepstore-core.php')"
kapot "add_action('init', fn() => bestaat_niet_echt());"
ok "kapot bij het opstarten: gaat niet live" 1 "$(bij "$werk/kapot")"
ok "  om de goede reden" ja "$(reden 'proefdraaien ging niet goed')"
kapot "add_filter('rest_endpoints', function (\$e) { unset(\$e['/sleepstore/v1/checkout/resolve']); return \$e; });"
ok "de site zou niet meer kunnen bestellen: gaat niet live" 1 "$(bij "$werk/kapot")"
ok "  om de goede reden" ja "$(reden 'proefdraaien ging niet goed')"
kapot "add_action('ssc_tab_klanten', fn() => bestaat_niet_echt());"
ok "tab kapot: gaat niet live" 1 "$(bij "$werk/kapot")"
ok "  om de goede reden" ja "$(reden 'proefdraaien ging niet goed')"
ok "vorige versie staat er nog" "$nu" "$(versie "$plugin")"
# Deze twee vallen pas op als ze echt draaien.
kapot "add_action('template_redirect', fn() => bestaat_niet_echt());"
ok "kapot voor bezoekers: vanzelf teruggezet" 2 "$(bij "$werk/kapot")"
kapot "if (str_contains(__DIR__, '/plugins/')) add_action('init', fn() => bestaat_niet_echt());"
ok "kapot na het omwisselen: vanzelf teruggezet" 2 "$(bij "$werk/kapot")"
kapot "if (str_contains(__DIR__, '/plugins/')) add_action('init', function () { global \$wpdb; \$wpdb->query('RENAME TABLE ' . SSC_Store::t('customer') . ' TO ' . SSC_Store::t('weg')); }, 20);"
ok "tabel weg: oude versie terug en om hulp gevraagd" 3 "$(bij "$werk/kapot")"
w --skip-plugins db query "RENAME TABLE $(w --skip-plugins db prefix)ssc_weg TO $(w --skip-plugins db prefix)ssc_customer" >/dev/null 2>&1
ok "na alle mislukkingen: vorige versie" "$nu" "$(versie "$plugin")"
gelijk "na de mislukkingen"

ok "terug naar $oud" 0 "$(bij --terug)"
ok "oude versie staat erop" "$oud" "$(versie "$plugin")"
gelijk "na teruggaan"
ok "en weer naar $nu" 0 "$(bij "$nieuw")"
gelijk "na opnieuw bijwerken"
w eval 'require_once ABSPATH . "wp-admin/includes/user.php"; foreach (get_users(["search" => "bijwerken*@example.com", "search_columns" => ["user_email"]]) as $u) { foreach (wc_get_orders(["customer_id" => $u->ID]) as $o) $o->delete(true); wp_delete_user($u->ID); }'
ok "niets blijven liggen" "" "$(find "$root/wp-content" -maxdepth 1 -name 'ssc-*')"

echo "$goed goed, $fout fout"
[ "$fout" = 0 ]
