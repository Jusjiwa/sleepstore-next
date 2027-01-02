# Contract: WhatsApp berichten met de hand vanuit de kassa

Tussen de kassa (sleepstore-pos) en SleepStore Core (`includes/messages.php`, `modules/kassa`). Versie 1, 2 januari 2027.
Hetzelfde verzenden zit al in WordPress bij elke bestelling; de kassa gebruikt dezelfde functies. Er is dus één plek voor teksten, regels en geschiedenis.

**Een bericht sturen of opnieuw sturen verandert nooit een betaling, voorraad of status.** Daar is een test voor in Core.

## Toegang

Onder `/wp-json/wc-sleepstore/v1`, met de WooCommerce sleutel die de kassa al heeft. WooCommerce controleert de sleutel, Core daarna het recht
`manage_woocommerce`. Zonder sleutel 401, zonder recht 403. De sleutel blijft op de server van de kassa.

Welke medewerker iets mag, bepaalt de kassa. Core krijgt de naam mee en schrijft die in de geschiedenis en het logboek. Voorstel: elke
ingelogde medewerker mag versturen.

## GET /orders/:id/messages

Werkt voor elke bestelling in WooCommerce: nieuwe site, december site, kassa en oude webwinkel. `:id` is het WooCommerce id.

```jsonc
{
  "on": true,                            // false: WhatsApp versturen staat uit. Toon dan alleen de links
  "phone": {
    "display": "868 0101",               // null als het nummer op de bestelling geen mobiel nummer is
    "digits": "5978680101",
    "confirmed": true,                   // de klant bevestigde dit nummer zelf met een code
    "ok": true                           // false: naar dit nummer kan Core niets sturen
  },
  "choices": [                           // alleen wat nu bij deze bestelling past, in deze volgorde
    {
      "kind": "order_received",
      "label": "Hoe je betaalt",
      "text": "We hebben je bestelling 12345 ontvangen. …",   // zoals de klant hem krijgt
      "file": false,                     // true: er gaat een PDF mee
      "check": false,                    // true: eerst het nummer nakijken met de klant, zie sure
      "last": "2027-01-04T14:05:00+00:00",  // laatst verstuurd, ook automatisch; null = nog nooit
      "link": "https://wa.me/597…"       // opent WhatsApp met de tekst, om zelf te sturen; null bij een PDF
    }
  ],
  "history": [                           // hooguit 20, nieuwste eerst
    { "kind": "order_paid", "label": "Betaling ontvangen", "status": "read", "statusLabel": "Gelezen", "channel": "wa", "at": "…", "by": null }
  ]                                      // by: naam van de medewerker, null = automatisch. channel: wa of mail
}
```

`status`: `reserved` (onderweg), `sent`, `delivered`, `read`, `failed` (kwam niet aan), `error` (niet verstuurd).

## POST /orders/:id/messages

```jsonc
{
  "kind": "order_received",
  "key": "0b6c…",          // uuid, één per geopend venster: dubbel tikken geeft één bericht
  "employee": "Naomi",     // verplicht, hooguit 40 tekens: naam of nummer van de medewerker
  "again": false,          // true = bewust nog een keer
  "sure": "5978680101"     // alleen nodig bij check: phone.digits dat de medewerker met de klant nakeek
}
```

Antwoord 200: `{ "sent": true, "label": "Hoe je betaalt", "history": [ … ] }`. Verstuurd betekent: aangenomen door Meta. Aangekomen en gelezen volgen in `history`.

**Tegen per ongeluk dubbel sturen** zijn er twee sloten:

1. Dezelfde `key` verstuurt nooit twee keer, ook niet bij twee verzoeken tegelijk. Herhaal na een time-out dus met dezelfde `key`:
   was hij al weg, dan komt er gewoon `sent: true` terug.
2. Ging hetzelfde soort bericht al eerder naar deze klant voor deze bestelling (met de hand of automatisch), dan komt er `409 ssc_again` met `data.last`.
   Vraag dan "Al gestuurd op 4 januari om 11:05. Nog een keer sturen?" en stuur bij ja opnieuw met `again: true` en dezelfde `key`.

## De berichten

| `kind` | Knop | Wanneer te kiezen | Wat Justin vroeg |
|---|---|---|---|
| `order_received` | Hoe je betaalt | Nieuwe site, nog niet betaald | Orderbevestiging, betaalinstructies |
| `payment_reminder` | Vraag om het betaalbewijs | Nieuwe site, geen bewijs, en hij vervalt straks vanzelf | Andere ordercommunicatie |
| `order_paid` | Betaling ontvangen | Nieuwe site, betaald | Betaalbevestiging, orderbevestiging |
| `order_ready` | Klaar om op te halen, of We bezorgen zaterdag | Betaald; het label hangt af van ophalen of bezorgen | Afhaalbevestiging, bestelling ligt klaar, bezorginformatie |
| `invoice` | Factuur als PDF | Betaald, niet van de kassa | Factuur |
| `receipt` | Kassabon als PDF | Betaald, van de kassa | Kassabon |
| `order_cancelled` | Bestelling geannuleerd | Nieuwe site, vanzelf vervallen | Andere ordercommunicatie |
| `review_ask` | Vraag om recensie | Afgerond, klant gaf toestemming | Andere ordercommunicatie |

- De kassa toont wat in `choices` staat en kent deze lijst dus niet zelf. Een nieuw bericht in Core verschijnt vanzelf.
- In `history` kunnen ook `order_soldout` en `proof_rejected` staan. Die gaan alleen automatisch.
- Berichten over een openstaande betaling gaan per mail als WhatsApp niet lukt; dan is `channel` gelijk aan `mail`.
- Betaalinstructies zijn een link naar het betaalscherm, nooit een rekeningnummer: dat verbiedt Meta in een WhatsApp bericht.
- De kassabon is de PDF die de factuurplugin van die kassabestelling maakt. Een aparte PDF van de papieren bon bestaat niet.
- Een bericht waar een vaste tekst voor nodig is, kan pas echt weg als Meta die tekst heeft goedgekeurd (`sjablonen.md`).

## Fouten

`{ "code": "ssc_…", "message": "…" }`, tekst mag zo op het scherm.

| Code | Status | Betekenis |
|---|---|---|
| `ssc_not_found` | 404 | Bestelling bestaat niet |
| `ssc_kind` | 409 | Past niet meer bij deze bestelling: haal de keuzes opnieuw op |
| `ssc_fields` | 400 | `key` of `employee` ontbreekt of klopt niet |
| `ssc_again` | 409 | Al eerder verstuurd, zie hierboven. `data.last` |
| `ssc_sure` | 409 | Nummer eerst nakijken. Op de PDF staan naam en adres |
| `ssc_phone` | 422 | Naar dit nummer kan geen WhatsApp |
| `ssc_consent` | 403 | Klant gaf geen toestemming voor dit soort bericht |
| `ssc_no_pdf` | 422 | De PDF kon niet worden gemaakt |
| `ssc_limit` | 429 | Te veel berichten voor deze bestelling (10 per dag), of de maandlimiet is bereikt |
| `ssc_off` | 503 | WhatsApp versturen staat uit: gebruik `link` |
| `ssc_send` | 502 | WhatsApp weigerde het bericht of gaf geen antwoord |

## Tijdens het bouwen

Lokaal met `SLEEPSTORE_WA_MODE` op `fake`. Op de testkopie gaat er alleen iets naar nummers in `SLEEPSTORE_WA_ONLY`; elk ander nummer geeft `ok: false`.
