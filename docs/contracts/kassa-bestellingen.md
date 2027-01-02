# Contract: bestelling van de site aan de kassa

Tussen de kassa (sleepstore-pos) en SleepStore Core (`modules/kassa`, `modules/annuleren`). Versie 1, 2 januari 2027. Gebouwd en getest in Core.
Toegang zoals in `kassa-berichten.md`: onder `/wp-json/wc-sleepstore/v1`, met de WooCommerce sleutel van de kassa.

Waarvoor: een klant betaalt zijn bestelling van de site in de winkel. Dan mag die niet op dat moment vervallen, en de kassier moet weten of er al
een betaalbewijs ligt. Anders betaalt de klant twee keer.

## Veld `sleepstore` bij een bestelling

`GET` en `PUT /wc/v3/orders/:id` geven dit veld erbij. Niet in lijsten. Core rekent het elke keer uit, dus het loopt nooit achter. Vraagt de kassa
met `_fields` om losse velden, zet `sleepstore` er dan bij.

```jsonc
"sleepstore": {                  // null: geen bestelling van de nieuwe site
  "proof": { "status": "new", "at": "2027-01-04T14:05:00+00:00" },   // null: geen bewijs, of de bestelling is betaald
  "expired": false,              // true: vanzelf vervallen, mag weer open met hold
  "points": { "used": 300, "discount": 15 }   // korting met spaarpunten, of null. Wat de kassa ermee doet: core.md, Kassa
}
```

Er kunnen velden bij komen, bijvoorbeeld over punten. Negeer wat de kassa niet kent.

| `proof.status` | Betekenis | In de kassa |
|---|---|---|
| `new` | Er is een bewijs, nog niet gecontroleerd | "Er is al een betaalbewijs, ontvangen op 4 januari. Vraag eerst na of het geld binnen is." Verder kan alleen na een bevestiging |
| `maybe` | Er kwam een bewijs via WhatsApp dat misschien hierbij hoort. `at` is `null` | "Er is misschien al een betaalbewijs." Zelfde bevestiging |
| `rejected` | Het laatste bewijs klopte niet | Tonen, geen bevestiging nodig |
| `ok` | Gecontroleerd, maar daarna weer op onbetaald gezet. Zeldzaam | Zelfde als `new` |

De kassa krijgt nooit het bestand zelf. Dat bekijkt een medewerker in WordPress.

## POST /orders/:id/hold

Aanroepen bij "Op de bon zetten" en nog een keer bij Afrekenen, vlak voordat de klant betaalt. De kassa hoeft niet zelf te kijken of het een
bestelling van de site is: bij elke andere doet Core niets.

```jsonc
// vraag
{ "employee": "Naomi", "reopen": false }      // employee verplicht, hooguit 40 tekens; alles wat niet in een naam past valt weg
// antwoord 200
{ "site": true, "reopened": false, "proof": null, "expired": false, "soldOut": [] }
{ "site": false }                             // geen bestelling van de nieuwe site: ga gewoon door
```

- Na een 200 vervalt de bestelling 24 uur niet en krijgt de klant geen herinnering. Het loopt via hetzelfde slot als annuleren en uploaden,
  dus er zit geen moment tussen. Nog eens aanroepen mag altijd en begint opnieuw met 24 uur.
- Staat annuleren of betaalbewijs uit in Core, dan geeft hold gewoon 200. Vervallen bestellingen gaan dan niet open (`ssc_cancelled`).
- Zolang hij vaststaat, vraagt Core een medewerker die het geld op de bank ziet eerst te bevestigen dat er aan de kassa nog niet is betaald.
- Vrijgeven hoeft niet. Betaalt de klant toch niet, dan loopt de klok na een dag verder, met altijd eerst een nieuwe herinnering.
- `soldOut`: namen van artikelen die op zijn. Alleen melden; de kassa mag verkopen wat in de winkel staat.
- Hold verandert geen betaling, geen voorraad en geen status. Alleen `reopen: true` maakt een vervallen bestelling weer actief.

| Code | Status | Wat de kassa doet |
|---|---|---|
| `ssc_paid` | 409 | Al betaald, op de bank of aan een kassa. Niet afrekenen |
| `ssc_expired` | 409 | Vanzelf vervallen. Vraag "Deze bestelling is vervallen. Weer openen?" en roep bij ja opnieuw aan met `reopen: true`. `data.proof` en `data.soldOut` staan erbij |
| `ssc_cancelled` | 409 | Geannuleerd door een medewerker, of terugbetaald. Gaat niet weer open: nieuwe bon |
| `ssc_restore_points` | 409 | Vervallen, en de klant gebruikte zijn punten intussen ergens anders voor. Nieuwe bon |
| `ssc_fields` | 400 | `employee` ontbreekt |
| `ssc_not_found` | 404 | Bestelling bestaat niet |
| `ssc_busy` | 503 | Even druk. Na een seconde opnieuw |
| `rest_no_route` | 404 | Core of de module staat uit. Doorgaan zoals nu |

Antwoordt Core niet (time-out of 5xx), probeer het één keer opnieuw en ga dan door. Een storing in Core mag een betaling aan de kassa nooit tegenhouden.

**Weer openen.** De bestelling gaat naar `on-hold`, zonder mail aan de klant, met een notitie met de naam van de medewerker. Besloten door de
eigenaar op 2 januari 2027: een medewerker mag dit.

**Na de betaling.** Vindt de kassa bij het afronden toch een geannuleerde bestelling met `sleepstore.expired` op `true`, roep dan hold aan met
`reopen: true` en rond daarna af. Bij elke andere code: laten nakijken, zoals nu.

**Na het afronden** neemt Core geen betaalbewijs meer aan en staat op het betaalscherm "Betaling ontvangen".

## Herkomst en betaling

`_ssh_source` zegt waar een bestelling vandaan komt, `_sspos_transaction_id` dat hij aan de kassa betaald is. Een bestelling kan dus beide hebben.
Een meta `_sspos_busy_at` is niet nodig: die zou buiten het slot van Core om gaan.
