# Sjablonen voor WhatsApp

Deze teksten moeten bij Meta worden aangemeld en goedgekeurd voordat er echt iets verstuurd kan worden. Taal: Nederlands
(`nl`). De naam moet precies zo zijn als hieronder. `{{1}}` en `{{2}}` vult de plugin in.

In geen enkel bericht staat een naam of adres: met een typefout in het nummer komt het bij een vreemde aan.

## 1. `sleepstore_inlogcode`, categorie Authentication

Meta bepaalt de tekst zelf. Kies bij het aanmaken:

- Beveiligingsadvies aan ("Deel deze code niet met anderen").
- Vervaltijd aan: 10 minuten.
- Knop: code kopiëren.

## 2. `sleepstore_bestelling_ontvangen`, categorie Utility

> We hebben je bestelling {{1}} ontvangen. Hij is nog niet betaald.
>
> Te betalen: {{2}}. Zet het bestelnummer in de omschrijving van je overboeking.
>
> Je bestelling is definitief zodra je betaling binnen is.

Gaat alleen als een medewerker hem stuurt. Bij het bestellen zelf gaat er geen WhatsApp uit.

Knop, website met variabel eind: tekst "Bekijk hoe je betaalt", adres `https://sleepstore.sr/bestelling/{{1}}`

Voorbeeld: 7547, "SRD 1.482 of USD 38,00 of EUR 35", knop `7547?key=wc_order_voorbeeld`

## 3. `sleepstore_betaling_ontvangen`, categorie Utility

> Je betaling voor bestelling {{1}} is binnen. Dank je wel.
>
> {{2}} Vragen? Bel 468 000.

Gaat als de bestelling op In behandeling komt, één keer. `{{2}}` is één van deze zinnen:

- ophalen: "Je kunt hem ophalen in Hermitage Mall, Unit 54."
- bezorgen: "We bezorgen hem zaterdag 9 januari." (op zaterdag betaald: de zaterdag erna)
- alles pre order: "Hij is nog niet op voorraad. We sturen je een bericht zodra hij binnen is."
- deels pre order: "Een deel kun je ophalen in Hermitage Mall, Unit 54." of "Een deel bezorgen we zaterdag 9 januari.", met daarachter "De rest is nog niet
  op voorraad. We sturen je een bericht zodra die binnen is."
- niet zeker: "Op je bestelpagina zie je hoe je hem ontvangt."

Knop: tekst "Bekijk je bestelling", adres `https://sleepstore.sr/bestelling/{{1}}`

## 4. `sleepstore_bestelling_klaar`, categorie Utility

> Je bestelling {{1}} is klaar. {{2}} Vragen? Bel 468 000.

Voorbeeld: 7547, "Je kunt hem ophalen in Hermitage Mall, Unit 54." of "We bezorgen hem zaterdag." Geen knop.

## 5. `sleepstore_nummer_gewijzigd`, categorie Utility

> De gegevens van je klantaccount bij SleepStore zijn bijgewerkt. Berichten over je bestellingen gaan vanaf nu naar het telefoonnummer dat eindigt op {{1}}. Heb jij dit niet gedaan? Bel dan meteen 468 000.

Voorbeeld: 1177. Geen knop.

## 6. `sleepstore_weer_op_voorraad`, categorie Marketing

> Goed nieuws: {{1}} is weer op voorraad. Je vroeg ons om een bericht zodra het binnen was.
>
> We houden niets vast tot je bestelt, dus wacht niet te lang als je het graag wilt hebben.

Knop, website met variabel eind: tekst "Bekijk het product", adres `https://sleepstore.sr/{{1}}`

Voorbeeld: "Memory Foam hoofdkussen", knop `product/memory-foam-hoofdkussen`. Dit bericht gaat één keer, alleen naar wie zich zelf
voor dit product heeft aangemeld (module voorraadmelding). Reken op het tarief voor marketing, ongeveer 6 dollarcent per bericht.

## 7. `sleepstore_recensie`, categorie Marketing

> Bevalt je aankoop bij SleepStore? Met een korte recensie help je andere mensen in Suriname kiezen. Dat duurt één minuut.
>
> Liever geen berichten? Stuur STOP of bel 468 000.

Knop, website met vast adres: tekst "Schrijf een recensie", adres `https://www.facebook.com/sleepstore.sr/reviews`, hetzelfde als bij
de instelling in de module recensies. Geen variabelen. Dit bericht gaat hooguit eens per jaar, alleen naar wie aanbiedingen via WhatsApp
goed vindt (module recensies). Bied er nooit iets voor aan: dat mag niet van Google en Facebook.

## 8. `sleepstore_factuur`, categorie Utility

Kop: document (PDF).

> Hier is je factuur van bestelling {{1}}. Vragen? Bel 468 000.

Voorbeeld: 7547. Geen knop. Gaat alleen als een medewerker hem vanuit de bestelling stuurt. Op de factuur staan naam en adres, dus
is het nummer niet door de klant zelf bevestigd, dan moet de medewerker aanvinken dat het is nagekeken.

## 9. `sleepstore_kassabon`, categorie Utility

Kop: document (PDF).

> Hier is de bon van je aankoop {{1}} bij SleepStore. Vragen? Bel 468 000.

Voorbeeld: 7547. Geen knop. Gaat alleen als een medewerker hem stuurt, met dezelfde controle van het nummer als bij de factuur.

## Over een openstaande betaling

Houd deze vier zakelijk. Een aansporing om te kopen maakt er bij Meta marketing van: dan kosten ze ongeveer 6 cent in plaats van 0,8 cent
en is er toestemming nodig. Kan WhatsApp niet, dan gaat dezelfde tekst per mail. Knop bij alle vier: tekst "Open je bestelling", adres
`https://sleepstore.sr/bestelling/{{1}}`, voorbeeld `7547?key=wc_order_voorbeeld`.

## 10. `sleepstore_betaling_herinnering`, categorie Utility

> We hebben nog geen betaalbewijs voor je bestelling {{1}}. Zonder betaalbewijs vervalt hij op {{2}}.
>
> Heb je betaald? Open dan je bestelling en stuur je betaalbewijs.

Voorbeeld: 7547, "9 jan 2027"

## 11. `sleepstore_uitverkocht`, categorie Utility

> Niet alles uit je bestelling {{1}} is nog op voorraad. Betaal daarom niet meer.
>
> Heb je al betaald? Open dan je bestelling en stuur je betaalbewijs. Vragen? Bel 468 000.

## 12. `sleepstore_bestelling_geannuleerd`, categorie Utility

> Je bestelling {{1}} is geannuleerd, omdat we geen betaalbewijs hebben ontvangen.
>
> Heb je wel betaald? Open dan je bestelling en stuur je betaalbewijs. Vragen? Bel 468 000.

## 13. `sleepstore_betaalbewijs_afgekeurd`, categorie Utility

> We konden je betaalbewijs voor bestelling {{1}} niet goedkeuren: {{2}}.
>
> Open je bestelling en stuur een nieuw betaalbewijs. Vragen? Bel 468 000.

Voorbeeld: 7547, "het bedrag klopt niet"
