# SleepStore Core veilig bijwerken

Vaste volgorde, elke keer:

1. De tests op GitHub zijn groen. Die draaien bij elke wijziging, ook van de vorige versie naar de nieuwe en terug.
2. Bijwerken op de testkopie met `bijwerken.sh`.
3. Een apart ja van de eigenaar voor de echte winkel. Dan hetzelfde script met `--live sleepstore.sr`, buiten drukke uren.
4. Pas daarna de site, als die iets nieuws van de plugin nodig heeft. De bouw van de site stopt vanzelf als de plugin te oud is
   (`scripts/core-check.mts`); de oude site blijft dan gewoon staan.

## Gebruik

Zet deze map en de map `sleepstore-core` naast elkaar op de server, buiten de openbare map, en start daar:

```bash
./bijwerken.sh /pad/public_html --meten                               # alleen kijken
./bijwerken.sh /pad/public_html ../sleepstore-core                    # testkopie
./bijwerken.sh /pad/public_html ../sleepstore-core --live sleepstore.sr
./bijwerken.sh /pad/public_html --terug [--live sleepstore.sr]        # vorige versie terug
```

Uitkomst: 0 gelukt, 1 niet begonnen, 2 mislukt en teruggezet, 3 niet hersteld, dan is hulp nodig.

## Wat het doet

1. Kijkt welke winkel dit is. De echte winkel weigert hij zonder `--live` met precies dat adres.
2. Zet de nieuwe versie klaar zonder tests, want die wissen klanten en bestellingen.
3. Maakt een reservekopie van de plugin en van alleen de gegevens van SleepStore Core, in `private_html/core-kopieen`. Daar staan
   klantgegevens in: nooit downloaden of delen. De laatste tien blijven staan.
4. Draait de nieuwe versie proef naast de oude. Gaat dat mis, dan stopt hij en heeft geen klant iets gemerkt.
5. Wisselt om (een andere naam voor de map, dus een ogenblik) en bezoekt de winkel: homepage, product, winkelmand, afrekenen, inloggen,
   de routes voor de site. Ook telt hij of er gegevens weg zijn.
6. Klopt er iets niet, dan staat de oude versie vanzelf terug.

## Regels voor wie de plugin wijzigt

* Tabellen en opties alleen uitbreiden, nooit hernoemen of verwijderen, want de vorige versie moet er ook mee kunnen werken. Opruimen
  kan een versie later.
* Een route die de site gebruikt blijft bestaan en geeft minstens dezelfde velden. Iets anders nodig? Nieuwe route of nieuw veld.
* Verhoog `Version` bij elke wijziging die naar een winkel gaat.
* Nooit de hele database terugzetten: dan zijn de bestellingen van daarna weg. Is er echt iets kwijt, zet dan met de hand alleen de
  regels terug uit `tabellen.sql.gz` of `gegevens.json`.

## Halverwege afgebroken

Valt de server uit tijdens het omwisselen, dan staat de oude versie in `wp-content/ssc-oud-...`. Haal een eventuele map
`plugins/sleepstore-core` weg en geef die oude map die naam. Daarna werkt het script weer.

## Proef

`test.sh <proefwinkel>` probeert dit alles op localhost, ook met zeven kapotte versies. Een proefwinkel maak je met
`../proefwinkel.sh`.
