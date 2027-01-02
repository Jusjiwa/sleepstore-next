#!/usr/bin/env bash
# Maakt een lege proefwinkel op localhost:8099 voor de tests van SleepStore Core. Nooit op een server gebruiken.
#   proefwinkel.sh <lege map> [WooCommerce versie, bijvoorbeeld 11.1]
# Nodig: PHP, WP-CLI (in $WP of als wp) en MySQL met een lege database via DB_NAME, DB_USER, DB_PASS en DB_HOST.
set -euo pipefail
hier=$(cd "$(dirname "$0")" && pwd)
root=$1; serie=${2:-}
[ ! -e "$root/wp-config.php" ] || { echo "Daar staat al een WordPress."; exit 1; }
mkdir -p "$root"
w() { "${WP:-wp}" --path="$root" "$@"; }

w core download --version="${WP_VERSIE:-7.1.4}"
w config create --dbname="${DB_NAME:-shop}" --dbuser="${DB_USER:-shop}" --dbpass="${DB_PASS:-shop}" --dbhost="${DB_HOST:-127.0.0.1}" --extra-php <<'P'
define('WP_ENVIRONMENT_TYPE', 'local');
define('SLEEPSTORE_WA_MODE', 'fake');
define('SLEEPSTORE_CORE_SECRET', 'proef-proef-proef-proef-proef-proef-proef');
define('SLEEPSTORE_WA_APP_SECRET', 'app-geheim');
define('SLEEPSTORE_WA_VERIFY_TOKEN', 'woord');
define('DISABLE_WP_CRON', true);
define('WP_DEBUG', true); define('WP_DEBUG_DISPLAY', false); define('WP_DEBUG_LOG', dirname(__DIR__) . '/wordpress.log');
P
w core install --url=http://localhost:8099 --title=Proefwinkel --admin_user=proef --admin_password="$(openssl rand -hex 16)" --admin_email=proef@example.com --skip-email
versie=
[ -z "$serie" ] || versie=$(curl -fsS 'https://api.wordpress.org/plugins/info/1.0/woocommerce.json' | jq -r --arg s "$serie." '.versions | keys[] | select(startswith($s) and test("^[0-9.]+$"))' | sort -V | tail -1)
[ -z "$serie" ] || [ -n "$versie" ] || { echo "WooCommerce $serie bestaat niet."; exit 1; }
w plugin install woocommerce ${versie:+--version="$versie"} --activate
w rewrite structure '/%postname%/'
w wc tool run install_pages --user=1 || true
w option update woocommerce_currency USD
w option update woocommerce_price_num_decimals 0
w option update woocommerce_default_country SR
w option update woocommerce_custom_orders_table_enabled yes
ln -s "$hier/sleepstore-core" "$root/wp-content/plugins/sleepstore-core"
w plugin activate sleepstore-core
w plugin list --fields=name,version,status
