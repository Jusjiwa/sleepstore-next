# Contract: betaalscherm en betaalbewijs

Tussen de site (sleepstore-next) en SleepStore Core (`modules/betaalbewijs`, `modules/annuleren`). Versie 2, 2 januari 2027.
De regels zijn van Justin (2 januari). Wijzigen doe je hier eerst, daarna in de code.

**Nieuw in versie 2:** `productId` en `variationId` per regel, `points`, `account` en `currency`; een bestelling die aan de kassa is betaald toont `paid`; de
laatste dag telt helemaal mee; na terughalen 3 dagen voor een bewijs; de grens van 5 bewijzen geldt per afzender.

## Wie is de baas over wat

| Gegeven | Baas |
|---|---|
| Is er betaald | WooCommerce. Alleen een medewerker zet een bestelling op betaald. Een bewijs doet dat nooit |
| Toestand van het betaalscherm, bedragen in SRD, USD en EUR, termijnen, wel of niet uploaden | SleepStore Core, via `POST /payment/view`. De site rekent niets na en beslist niets zelf |
| Bankrekeningen, teksten, vormgeving | De site (`src/config/site.ts`) |
| Bestanden | Core, in een map buiten de webmap. De site bewaart nooit een bestand |

De site vraagt het betaalscherm dus niet meer zelf op bij WooCommerce. `getOrderSummary` in `src/lib/server/order-view.ts` vervalt;
`summaryFromWooOrder` blijft alleen voor het antwoord direct na het bestellen.

## Adressen op de site

| Pagina | Voor wie | Adres |
|---|---|---|
| Betaalscherm | de klant | `/bestelling/{id}?key={orderKey}` (bestaat al) |
| Betaallink | iemand anders die betaalt | `/betalen/{id}?code={payerCode}` |

Deze adressen staan vast: Core zet ze in mails en WhatsApp berichten. Allebei `noindex`, `Cache-Control: no-store` en
`Referrer-Policy: no-referrer`. `{id}` is het WooCommerce id, niet het bestelnummer dat de klant ziet (`number`).

## Alle routes

Onder `/wp-json/sleepstore/v1`, ondertekend zoals alle andere (`core()` in `src/lib/server/core.ts`). Alles is `POST` met JSON, zodat de
sleutel nooit in een adres of serverlog staat. De browser praat alleen met de site, nooit met Core.

Elke route wil weten om welke bestelling het gaat en wie het vraagt:

```jsonc
{ "order": 4711, "key": "wc_order_abc" }   // de klant
{ "order": 4711, "code": "9f2c…" }         // iemand anders, met de betaallink
```

Klopt het paar niet, is de bestelling niet van de nieuwe site, of is de link verlopen: altijd hetzelfde antwoord, `404 ssc_not_found`.
Maakt niet uit hoe er is betaald: aan de kassa betaald geeft gewoon `state: "paid"`.

Core telt foute pogingen niet, want die ziet alleen het adres van de site. **De site remt dus zelf**: `rateLimit` per IP op elke route hieronder, en
bij `404 ssc_not_found` strenger (bijvoorbeeld 10 per uur).

| Route | Wie | Wat |
|---|---|---|
| `POST /payment/view` | klant, betaler | Alles wat het scherm nodig heeft |
| `POST /payment/proof` | klant, betaler | Bewijs uploaden, of een eigen bewijs vervangen |
| `POST /payment/proof/remove` | klant, betaler | Eigen bewijs weghalen |
| `POST /payment/restore` | alleen de klant | Een vervallen bestelling terughalen |
| `GET /me/proofs/:id` | ingelogde klant | Eigen bewijs bekijken in Mijn account |

Staat de module uit, dan bestaan de routes niet en geeft WordPress `404 rest_no_route`. De site toont dan de melding
"We kunnen deze bestelling niet tonen" met WhatsApp en telefoon.

## POST /payment/view

```jsonc
{
  "state": "open",                       // open | soldout | paid | cancelled, zie hieronder
  "payer": false,                        // true bij de betaallink
  "number": "12345",                     // bestelnummer voor de klant, ook de omschrijving bij de overboeking
  "amounts": { "usd": "334.00", "srd": 13026, "eur": 297 },   // eenmalig omgerekend met de koers van de bestelling
  "proofs": [
    { "id": 7, "at": "2027-01-04T14:05:00+00:00", "status": "new", "mine": true, "pdf": false }
  ],
  "canUpload": true,                     // toon het uploadvak
  "whatsapp": {                          // voor de knop Stuur betaalbewijs via WhatsApp; null = knop niet tonen
    "number": null,                      // alleen cijfers, of null = gebruik SITE.whatsapp.number, tot het nieuwe nummer werkt
    "text": "Hier is mijn betaalbewijs voor bestelling #12345, code K7QM."
  },

  // Alleen voor de klant; ontbreekt bij de betaallink:
  "createdAt": "2027-01-02T10:00:00+00:00",
  "fulfilment": "pickup",                // pickup | delivery
  "ready": "all",                        // 0.12.3: all | some | none | "", zie hieronder. Ontbreekt bij een oudere Core
  "lines": [{ "name": "Hotel Verenkussen", "qty": 2, "total": "96.00", "productId": 31, "variationId": 0 }],   // dollars, inclusief BTW en na korting; 0 = geen variatie
  "shipping": "10.00",
  "points": null,                        // null | { "used": 300, "discount": "15.00" }: dollars, al verwerkt in lines en amounts
  "account": true,                       // de bestelling hoort bij een account
  "currency": "SRD",                     // SRD | USD | EUR, gekozen bij het bestellen (meta _ssh_currency), of null. Alleen welke munt eerst staat
  "payerCode": "9f2c…",                  // null = toon "Laat iemand anders betalen" niet
  "soldOut": [],                         // namen van wat er niet meer is, bij soldout en bij terughalen
  "restore": null,                       // null | { "can": true, "until": "2027-01-16" }
  "restoring": false                     // de klant haalt hem terug; wordt actief zodra er een bewijs is
}
```

Nooit in dit antwoord: naam, adres, telefoon, mail, de reden van afkeuren door een medewerker in eigen woorden, of iets over de klant aan de betaler.

### De toestanden

| `state` | Wanneer | Scherm van de klant | Scherm van de betaler |
|---|---|---|---|
| `open` | Nog niet betaald, alles leverbaar of er is al een bewijs | Bedrag, bankgegevens, uploadvak. "Betaal binnen 3 dagen, dan houden we je bestelling voor je vast." | Bedrag, bankgegevens, bestelnummer, uploadvak |
| `soldout` | Nog niet betaald, geen bewijs, en iets is intussen op | Geen bankgegevens. Wat er op is, hoe je ons bereikt, en het uploadvak voor wie al had betaald | "Maak niets meer over." met het uploadvak |
| `paid` | Een medewerker bevestigde de betaling | "Betaling ontvangen" met de bestelling. Geen bankgegevens, geen bewijzen (`proofs` is leeg) | "Deze bestelling is al betaald. Maak niets meer over." |
| `cancelled` | Vervallen, geannuleerd of terugbetaald (dan zonder uploadvak: `canUpload` is onwaar) | Geen bankgegevens. "Bestelling terughalen" als `restore.can`, en het uploadvak bij "Ik heb al betaald" | "Deze bestelling is vervallen. Maak niets meer over." met het uploadvak |

- `ready` zegt of alles op voorraad is: `all` ja, `some` een deel is pre order, `none` alles is pre order, `""` niet zeker. Niet zeker is: nog niet
  geplaatst, iets is intussen op, betaald maar te weinig voorraad, of de module onbetaald staat uit. Beloof dan niets. Het is dezelfde regel als
  in het WhatsApp bericht na betaling. Vóór de betaling is het de stand van nu: betaalt iemand anders eerder, dan kan `all` nog `none` of `""` worden.
  Bij Afgerond is het altijd `all`.
- Bankgegevens staan er alleen bij `open`. Dat is de enige regel die de site daarvoor nodig heeft.
- `soldout` is een voorstel dat Justin nog niet zag. Terugdraaien kan in Core, de site hoeft dan niets te wijzigen.
- Een bewijs in `proofs` heeft status `new` (wordt gecontroleerd), `ok` (gecontroleerd) of `rejected`. Bij `rejected` staat er ook
  `"reason"`: `unreadable`, `amount` of `missing` (niet ontvangen). De site heeft daar eigen teksten voor.
- `mine` is waar voor bewijzen die met dezelfde soort link zijn gestuurd. De betaler ziet de bewijzen van de klant niet, en de klant ziet van
  die van de betaler alleen dat ze er zijn (`mine: false`).
- `payerCode` en `whatsapp` worden `null` zodra er een bewijs is dat niet is afgekeurd. Keurt een medewerker het af, dan komen ze terug.
  Een betaallink die al is doorgestuurd, blijft gewoon werken: soms betaalt iemand in delen.

### Termijnen

De klant leest 3 dagen. Het systeem is ruimer, en dat staat nergens op het scherm.

| Dag | Wat |
|---|---|
| 3 | Betaaltermijn die de klant leest: vaste tekst op de site. Geen aftelklok. `SITE.paymentWindowHours` en `src/lib/deadline.ts` vervallen |
| 6 | Zonder bewijs: herinnering aan de klant. Is iets op, dan een bericht dat het is uitverkocht |
| 7 | Laatste dag, genoemd in de herinnering. Hij telt helemaal mee. Ging de herinnering later uit, dan schuift dit mee |
| 8 | In de ochtend, zonder bewijs: vanzelf geannuleerd, met bericht |
| 15 | Tot en met deze dag kan de klant hem terughalen (7 dagen na het annuleren, `restore.until`). Daarna heeft hij 3 dagen om een bewijs te sturen |
| 30 | Na de betaling of na het annuleren: de link geeft `404 ssc_not_found`. Daarna alleen nog ingelogd in Mijn account |

Dagen tellen in Surinaamse tijd. Een onbetaalde bestelling waar een bewijs op wacht, vervalt nooit.
Staat de klant aan de kassa, dan wacht de klok 24 uur: zie `kassa-bestellingen.md`.

## POST /payment/proof

```jsonc
// verzoek, naast order en key of code
{ "file": "<base64>", "replace": { "id": 7, "token": "…" } }   // replace mag weg
// antwoord 201, of 200 als precies dit bestand er al hing
{ "proof": { "id": 8, "at": "…", "status": "new", "mine": true, "pdf": false }, "token": "…", "restored": false }
```

- Het bestand gaat meteen weg na het kiezen, zonder knop Versturen.
- Hooguit 4 MB. De site maakt een foto eerst kleiner in de browser: langste zijde 2000, JPEG. Lukt dat niet (sommige HEIC foto's), stuur dan
  het origineel. Vercel laat hooguit 4,5 MB per verzoek door: stuur het van browser naar site als kaal bestand, pas daarna als base64 naar Core.
- Core kijkt naar de inhoud, niet naar de naam: JPG, PNG, WEBP, PDF, en HEIC als de server dat kan. Geef geen bestandsnaam mee.
- `token` is het bewijs dat deze browser de bon stuurde. Bewaar hem in `sessionStorage`, samen met `proof.id`. Daarmee kan de klant vervangen of
  weghalen. Het voorbeeld in beeld komt uit de browser zelf (`URL.createObjectURL`), niet van Core.
- Opent de klant de link later opnieuw, dan is er geen token en geen voorbeeld: toon "Ontvangen op 4 januari, 11:05".
- Hooguit 5 bewijzen per bestelling van de klant en 5 van de betaler; wat is afgekeurd telt niet mee. Na een fout blijft het uploadvak staan; opnieuw proberen maakt nooit een dubbele.
- `restored: true`: dit bewijs maakte een teruggehaalde bestelling weer actief.
- Zet op de route van de site `sameOrigin`, `rateLimit` (20 per uur per IP) en `maxDuration` 30. Geef `core()` voor deze route 25 seconden.

## POST /payment/proof/remove

Verzoek: `{ "proof": 7, "token": "…" }` naast order en key of code. Antwoord: `{ "ok": true }`. Het bestand wordt echt gewist. Was het de enige bon,
dan loopt de klok weer door, met altijd eerst nog een herinnering.

Een ingelogde klant kan zonder token vervangen en weghalen: stuur dan `customer` en `v` uit de sessie mee, zoals bij de routes onder `/me`.

## POST /payment/restore

Verzoek: alleen order en key. Antwoord: hetzelfde als `/payment/view`, nu met `state: "open"` en `restoring: true`. De prijs en de koers blijven die van
de bestelling. In WooCommerce blijft hij geannuleerd tot er een bewijs is; komt dat niet binnen 3 dagen, dan is het
voorbij en kan het niet nog eens. Raakt er intussen iets op, dan wordt het `soldout`. Er wordt niets apart gelegd: artikelen staan pas vast na betaling.

## GET /me/proofs/:id

Query `customer` en `v`, zoals elke route onder `/me`. Antwoord: `{ "mime": "image/jpeg", "file": "<base64>" }`. Alleen bewijzen die met de
link van de klant zelf zijn gestuurd bij een bestelling van deze klant. `GET /me/orders/:id` krijgt er `"proofs"` bij, in dezelfde vorm als hierboven.
De site geeft het bestand door met `Content-Type` uit `mime`, `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store` en bij
een pdf `Content-Disposition: inline; filename="betaalbewijs.pdf"`.

## Fouten

Altijd `{ "code": "ssc_…", "message": "…" }`. De tekst mag zo op het scherm.

| Code | Status | Tekst |
|---|---|---|
| `ssc_not_found` | 404 | We kunnen deze bestelling niet tonen. |
| `ssc_proof_type` | 415 | Dit soort bestand kunnen we niet gebruiken. Stuur een foto, schermafbeelding of pdf. |
| `ssc_proof_unreadable` | 422 | Dit bestand kunnen we niet lezen. Stuur een schermafbeelding of pdf. |
| `ssc_proof_size` | 413 | Dit bestand is te groot. Stuur een schermafbeelding. |
| `ssc_proof_max` | 409 | Er hangen al 5 bewijzen bij deze bestelling. Stuur ons een bericht via WhatsApp. |
| `ssc_proof_closed` | 409 | Deze bestelling is al betaald. |
| `ssc_proof_checked` | 409 | Dit bewijs is al gecontroleerd. |
| `ssc_proof_gone` | 404 | Dit bewijs is er niet meer. Ververs de pagina. |
| `ssc_restore_soldout` | 409 | Niet alles is nog op voorraad. Het antwoord heeft ook `data.soldOut` met de namen |
| `ssc_restore_late` | 409 | Terughalen kan niet meer. Je kunt wel opnieuw bestellen. |
| `ssc_restore_points` | 409 | Je hebt de punten van deze bestelling intussen gebruikt. Plaats een nieuwe bestelling. |
| `ssc_throttle` | 429 | Te veel pogingen. Probeer het later opnieuw. |
| `ssc_off` | 503 | Uploaden kan nu niet. Stuur je betaalbewijs via WhatsApp. |
| `ssc_busy`, `ssc_db`, `ssc_error` | 503, 500 | Algemene storing, opnieuw proberen mag |

## Mail en WhatsApp met deze link

De bestelmail van WooCommerce krijgt de knop "Betaal je bestelling" naar het betaalscherm. Dat doet Core, alleen bij onbetaalde bestellingen van de
nieuwe site. Herinnering, annulering en uitverkocht gaan via WhatsApp, en per mail als WhatsApp uit staat, mislukt of de maandlimiet bereikt is.
Rekeningnummers staan nooit in een WhatsApp bericht.

Stuurt de klant zijn bewijs naar het nieuwe nummer, dan hangt Core het vanzelf bij de bestelling. De site hoeft daar niets voor te doen:
`/payment/view` toont het als een bewijs met `mine: false`.
