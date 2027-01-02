#!/usr/bin/env bash
# Werkt SleepStore Core bij op een winkel: reservekopie, omwisselen, controleren, en bij een fout vanzelf terug.
# Draait op de server van de winkel zelf. Uitleg in README.md.
#
#   bijwerken.sh <map van WordPress> <map met de nieuwe plugin> [--live sleepstore.sr]
#   bijwerken.sh <map van WordPress> --terug [--live sleepstore.sr]      vorige versie terugzetten
#   bijwerken.sh <map van WordPress> --meten                             alleen kijken, niets veranderen
#
# Uitkomst: 0 gelukt, 1 niet begonnen, 2 mislukt en teruggezet, 3 mislukt en niet hersteld (dan is hulp nodig).
set -uo pipefail

hier=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
zeg() { echo "$(date +%H:%M:%S) $*"; }
stop() { zeg "STOP: $*"; exit 1; }

[ $# -ge 2 ] || { sed -n '2,10p' "${BASH_SOURCE[0]}"; exit 1; }
root=$(cd "$1" 2>/dev/null && pwd) || stop "map $1 bestaat niet"
[ -f "$root/wp-config.php" ] || stop "in $root staat geen WordPress"
actie=$2; shift 2
live=
while [ $# -gt 0 ]; do case $1 in --live) live=${2:-}; shift; [ $# -gt 0 ] && shift ;; *) stop "onbekende keuze $1" ;; esac; done

case $actie in --terug | --meten) ;; *) actie=$(cd "$actie" 2>/dev/null && pwd) || stop "de map met de nieuwe plugin bestaat niet" ;; esac
[ -z "${SSC_BACKUP:-}" ] || [[ $SSC_BACKUP == /* ]] || stop "SSC_BACKUP moet een volledig pad zijn"
cd "$root" || exit 1 # wp-config.php van Cloudways laadt een bestand zonder pad en werkt alleen vanuit deze map

wp=${WP:-wp}
command -v "$wp" >/dev/null || stop "WP-CLI ontbreekt"
kaal() { "$wp" --path="$root" --skip-plugins --skip-themes "$@"; }

# Welke winkel is dit? De echte winkel alleen met --live en precies dat adres.
adres=$(kaal option get home 2>/dev/null) || stop "WordPress antwoordt niet"
host=$(php -r 'echo parse_url($argv[1], PHP_URL_HOST);' "$adres")
soort=$(kaal eval 'echo wp_get_environment_type();' 2>/dev/null)
zeg "Winkel: $host ($soort)"
if [ "$soort" = production ] || [ "${host#www.}" = sleepstore.sr ]; then
  [ "$actie" = --meten ] || [ "$live" = "$host" ] || stop "dit is een echte winkel. Alleen met een apart ja van de eigenaar, en dan met --live $host"
elif [ -n "$live" ]; then
  stop "--live gegeven, maar dit is niet de echte winkel"
fi

plugins=$root/wp-content/plugins
plugin=$plugins/sleepstore-core
rest=$(ls -1d "$root"/wp-content/ssc-oud-* 2>/dev/null | tail -1)
[ -z "$rest" ] || stop "een vorige update is halverwege afgebroken. De oude versie staat in $rest; zie README.md"
[ -f "$plugin/sleepstore-core.php" ] || stop "SleepStore Core staat er nog niet; de eerste keer installeren gaat met de hand"
[ -L "$plugin" ] && stop "de pluginmap is een snelkoppeling"
kaal plugin is-active sleepstore-core 2>/dev/null || stop "SleepStore Core staat uit"

kopieen=${SSC_BACKUP:-$(dirname "$root")/private_html/core-kopieen}
case "$kopieen/" in "$root"/*) stop "reservekopieen mogen niet in de openbare map staan" ;; esac
mkdir -p "$kopieen" && chmod 700 "$kopieen" || stop "kan $kopieen niet maken"
exec 9>"$kopieen/.bezig"
flock -n 9 || stop "er loopt al een update"

versie() { sed -n 's/^ \* Version: *\([0-9.]*\).*/\1/p' "$1/sleepstore-core.php" 2>/dev/null | head -1; }
meet() { # $1: bestand, $2: seconden wachten voor de controle via het web
  rm -f "$1"
  # Eerst de plugin zelf laden: een kapotte versie valt hier binnen een paar tellen door de mand.
  SSC_METING=$1 timeout 120 "$wp" --path="$root" eval-file "$hier/meting.php" >"$1.log" 2>&1 || { grep -m2 -iE 'fatal|error|geladen' "$1.log" | cut -c1-300; return; }
  sleep "${2:-0}"
  SSC_METING=$1 timeout 400 "$wp" --path="$root" --skip-plugins --skip-themes eval-file "$hier/web.php" >>"$1.log" 2>&1
}
goed() { php "$hier/vergelijk.php" "$@"; } # voor, na, versie, eventueel: terug of proef

nu=$(versie "$plugin")
stempel=$(date +%Y%m%d-%H%M%S)

if [ "$actie" = --meten ]; then
  m=$(mktemp -d); trap 'rm -rf "$m"' EXIT
  meet "$m/nu.json"; cat "$m/nu.json"; echo
  goed "$m/nu.json" "$m/nu.json" "$nu" && zeg "SleepStore Core $nu werkt."
  exit $?
fi

if [ "$actie" = --terug ]; then
  bron=$(cat "$kopieen/laatste" 2>/dev/null)
  [ -f "$bron/sleepstore-core/sleepstore-core.php" ] || stop "geen reservekopie gevonden"
  bron=$bron/sleepstore-core
else
  bron=$actie
fi
nieuw=$(versie "$bron")
[ -n "$nieuw" ] || stop "in $bron staat geen SleepStore Core"
[ "$nieuw" != "$nu" ] || stop "versie $nu staat er al"
if [ "$actie" != --terug ] && ! php -r 'exit(version_compare($argv[1], $argv[2], ">") ? 0 : 1);' "$nieuw" "$nu"; then
  stop "$nieuw is ouder dan $nu; gebruik --terug"
fi
zeg "Van $nu naar $nieuw"

# Klaarzetten op dezelfde schijf, zodat omwisselen alleen een andere naam geven is.
klaar=$root/wp-content/ssc-nieuw-$stempel
oud=$root/wp-content/ssc-oud-$stempel
fase=voor
wacht=${SSC_WACHT:-5} # PHP op het web leest gewijzigde bestanden pas na een paar tellen opnieuw
terugzetten() {
  zeg "Terugzetten naar $nu"
  if [ -d "$oud" ]; then
    [ -d "$plugin" ] && mv "$plugin" "$klaar"
    mv "$oud" "$plugin" || return 1
  fi
  meet "$map/hersteld.json" "$wacht"
  goed "$map/voor.json" "$map/hersteld.json" "$nu"
}
einde() {
  code=$?
  trap - EXIT
  trap '' HUP INT TERM
  if [ "$fase" = gewisseld ]; then
    if terugzetten; then zeg "TERUGGEZET. $nu draait weer zoals voorheen."; code=2
    else zeg "LET OP: terugzetten is niet helemaal gelukt. Reservekopie: $map"; code=3; fi
  fi
  rm -rf "$klaar"
  exit "$code"
}
trap einde EXIT
trap 'exit 1' HUP INT TERM

mkdir "$klaar" && cp -R "$bron/." "$klaar/" || stop "klaarzetten mislukt"
# De proeven wissen klanten en bestellingen en horen nooit op een server.
rm -rf "$klaar/tests"; find "$klaar" -name 'test.php' -delete
[ -z "$(find "$klaar" -type l)" ] || stop "er zitten snelkoppelingen in de nieuwe versie"
while IFS= read -r f; do php -l "$f" >/dev/null 2>&1 || stop "fout in ${f#"$klaar"/}"; done < <(find "$klaar" -name '*.php')
find "$klaar" -type d -exec chmod "$(stat -c %a "$plugin")" {} +
find "$klaar" -type f -exec chmod "$(stat -c %a "$plugin/sleepstore-core.php")" {} +

# Reservekopie: de plugin zelf en alleen de gegevens van SleepStore Core. Nooit de hele winkel, want bestellingen lopen door.
map=$kopieen/core-$nu-$stempel
mkdir -m 700 "$map" && cp -a "$plugin" "$map/sleepstore-core" || stop "reservekopie mislukt"
voor=$(kaal db prefix 2>/dev/null)
tabellen=$(kaal db query "SHOW TABLES LIKE '${voor}ssc\\_%'" --skip-column-names 2>/dev/null | paste -sd,)
[ -n "$tabellen" ] || stop "tabellen van SleepStore Core niet gevonden"
kaal db export "$map/tabellen.sql" --single-transaction --tables="$tabellen" >"$map/kopie.log" 2>&1 && grep -q '^-- Dump completed' "$map/tabellen.sql" && gzip "$map/tabellen.sql" &&
  SSC_BESTAND=$map/gegevens.json kaal eval-file "$hier/gegevens.php" >>"$map/kopie.log" 2>&1 && [ -s "$map/gegevens.json" ] ||
  stop "reservekopie van de gegevens mislukt, zie $map/kopie.log"
rm -f "$map/kopie.log"
zeg "Reservekopie: $map"

meet "$map/voor.json"
if [ "$actie" = --terug ]; then
  # De huidige versie mag kapot zijn. Vergelijken met hoe het was toen de vorige versie nog draaide.
  mv "$plugin" "$oud" && mv "$klaar" "$plugin" || { fase=gewisseld; exit 1; }
  meet "$map/na.json" "$wacht"
  rm -rf "$oud"
  echo "$map" >"$kopieen/laatste"
  goed "$(dirname "$bron")/voor.json" "$map/na.json" "$nieuw" terug && { zeg "GELUKT. SleepStore Core $nieuw draait weer."; exit 0; }
  zeg "LET OP: $nieuw staat terug, maar niet alles klopt. Reservekopie van $nu: $map"
  exit 3
fi
goed "$map/voor.json" "$map/voor.json" "$nu" || stop "de winkel is nu al niet in orde, eerst dat oplossen (of --terug)"

# Proefdraaien naast de versie die klanten zien: opstarten, tabellen bijwerken, routes en alle tabs.
SSC_KLAAR=$klaar SSC_METING=$map/proef.json timeout 120 "$wp" --path="$root" --skip-plugins=sleepstore-core --require="$hier/proefladen.php" eval-file "$hier/meting.php" >"$map/proef.json.log" 2>&1 ||
  grep -m2 -iE 'fatal|error|geladen' "$map/proef.json.log" | cut -c1-300
goed "$map/voor.json" "$map/proef.json" "$nieuw" proef || stop "proefdraaien ging niet goed. Klanten hebben hier niets van gemerkt, $nu draait gewoon door"
zeg "Proefdraaien goed"

fase=gewisseld
mv "$plugin" "$oud" && mv "$klaar" "$plugin" || exit 1
zeg "Omgewisseld, nu controleren"
meet "$map/na.json" "$wacht"
klacht=$(goed "$map/voor.json" "$map/na.json" "$nieuw")
if [[ $klacht == *"op het web draait"* ]]; then
  zeg "Het web gebruikt nog de oude bestanden, nog een keer kijken"
  meet "$map/na.json" $((wacht * 6))
  klacht=$(goed "$map/voor.json" "$map/na.json" "$nieuw")
fi
[ -z "$klacht" ] || { echo "$klacht"; zeg "Controle niet goed"; exit 1; }

fase=klaar
rm -rf "$oud"
echo "$map" >"$kopieen/laatste"
zeg "GELUKT. SleepStore Core $nieuw draait. Terug kan met --terug."
# De laatste tien reservekopieen blijven staan; alleen mappen die dit script zelf maakte.
ls -1dt "$kopieen"/core-*-[0-9]*-[0-9]* 2>/dev/null | tail -n +11 | while IFS= read -r d; do [ -f "$d/tabellen.sql.gz" ] && rm -rf "$d"; done
exit 0
