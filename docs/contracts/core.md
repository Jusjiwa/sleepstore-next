# Contract: SleepStore Core

Alles wat de site (sleepstore-next) en de kassa (sleepstore-pos) aan SleepStore Core vragen. Versie 1, 2 januari 2027.
Wijzigen doe je hier eerst, daarna in de code. **Nieuw** betekent: sinds Core 0.11.0, tenzij er een ander nummer bij staat. Alles hieronder is gebouwd en getest.

Apart beschreven: betaalscherm en bewijs in `betaalbewijs.md`, WhatsApp vanuit de kassa in `kassa-berichten.md`.

## Wie is de baas over wat

| Gegeven | Baas |
|---|---|
| Producten, prijzen, voorraad, bestellingen, betaald of niet | WooCommerce |
| Klant, nummer, punten, koersen, recensies, berichten | SleepStore Core (klantnummer is het WooCommerce id) |
| Wat iets kost, hoeveel punten iemand heeft, of een korting mag | Nooit de browser, nooit de site alleen. Core controleert bij het plaatsen |

## Toegang

| Wie | Basis | Hoe |
|---|---|---|
| Site | `/wp-json/sleepstore/v1` | Ondertekend met `SLEEPSTORE_CORE_SECRET`, zie `core()` in `src/lib/server/core.ts`. Alleen vanaf de server |
| Ingelogde klant | zelfde, met `customer` en `v` | Uit de sessiecookie van de site (`customerId`, `sessionVersion`), in de query of de body. Klopt het niet: `401 ssc_session`, de site logt dan uit |
| Kassa | `/wp-json/wc-sleepstore/v1` | De WooCommerce sleutel van de kassa, recht `manage_woocommerce`. Zonder sleutel 401, zonder recht 403 |

Handtekening: `X-SSC-Timestamp` (seconden) en `X-SSC-Signature` = HMAC SHA256 in hex over
`timestamp \n METHODE \n /sleepstore/v1/pad?gesorteerde query \n body`. Hooguit 300 seconden oud.

## Fouten

Altijd `{ "code": "ssc_…", "message": "…", "data": { "status": 409, … } }`. De tekst mag zo op het scherm.

| Code | Status | Betekenis |
|---|---|---|
| `ssc_busy` | 503 | Even druk, na een seconde opnieuw proberen mag |
| `ssc_db`, `ssc_error` | 500 | Storing. Niets half gedaan, opnieuw proberen mag |
| `ssc_off` | 503 | Dit onderdeel staat uit |
| `ssc_throttle`, `ssc_limit`, `ssc_resend` | 429 | Te veel. Bij `ssc_resend` staat in `data.retryAfter` hoeveel seconden wachten |
| `rest_no_route` | 404 | De module staat uit: laat het onderdeel weg op het scherm, geen foutmelding |

## Echte winkel of testkopie (**nieuw**)

Core stuurt pas iets naar klanten of naar Meta als een beheerder op de tab Instellingen klikte op "Dit is de echte winkel". Core onthoudt dan het adres,
de database en de map. Op een kloon klopt dat niet, ook als alles is meegekomen. Na een verhuizing of een ander adres moet de klik dus opnieuw; tot dan
staat er een melding op het overzicht. `GET /health` geeft `live: true` of `false`.

- Op een kopie gaat mail van Core alleen naar `SLEEPSTORE_TEST_MAIL` en WhatsApp alleen naar `SLEEPSTORE_WA_ONLY`. Een inlogcode naar een ander adres
  geeft `ssc_send` 503. Een aankoop gaat alleen naar Test Events bij Meta, en alleen met een testcode.
- Mails van WooCommerce zelf lopen niet via Core. Die houdt de plugin `sleepstore-testkopie` tegen, dus die blijft nodig op de kopie.

Tijden zijn Unix seconden, tenzij er ISO bij staat. Bedragen zonder munt zijn dollars.

# Site

## Openbaar (alleen ondertekend, geen klant nodig)

| Route | Vraag | Antwoord | Bewaren op de site |
|---|---|---|---|
| `GET /health` | | `{ version, live, modules }`. `modules` (0.12.0) is de lijst met namen van onderdelen die aan staan, bijvoorbeeld `["onbetaald", "punten"]`. Ontbreekt de lijst, dan is Core te oud | nee |
| `GET /rates` | | `{ srd, eur, updatedAt }`. Koers van één dollar. Geen betrouwbare koers: fout, toon dan geen omgerekend bedrag | 5 minuten |
| `GET /reviews` | | `{ score, count, reviews: [{ id, name, text, photo, source, month, featured, products, categories }] }` | 1 uur |
| `GET /stock` | | `{ products: [{ id, inStock, low, variations? }], at }`. Zonder aantallen | 60 seconden |
| `POST /stock-alert` | `{ productId, variationId?, phone, consent: true }` | `{ ok: true }`. Fouten: `ssc_phone` 400, `ssc_consent` 400, `ssc_product` 404, `ssc_in_stock` 409, `ssc_limit` 429 | nee |
| `POST /search-log` | `{ term, results, clicked }` | `{ ok: true }`. Wacht er niet op | nee |
| `POST /reco-log` **nieuw** | zie Aanbevelingen | `{ ok: true }`. Wacht er niet op | nee |

## Inloggen

De browser kent alleen `POST /api/account/login` van de site. De stappen en vormen staan al goed in `src/lib/server/login.ts`.

| Route | Vraag | Antwoord |
|---|---|---|
| `GET /auth/methods` | | `{ wa, countries }` |
| `POST /auth/start` | `{ channel: "wa" \| "mail", target, parent?, visitor, ip? }` | `{ token, expiresIn, resendIn }` |
| `POST /auth/verify` | `{ token, code }` | Uitkomst, zie hieronder |
| `POST /auth/order` | `{ token, order }` | Uitkomst. Extra bewijs met een oud bestelnummer |
| `POST /auth/complete` | `{ token, firstName, lastName, email?, phone?, waMarketing?, mailMarketing? }` | Uitkomst |
| `POST /auth/login`, `/auth/reset`, `/auth/reset/confirm` | mail en wachtwoord | Alleen nog voor wie een wachtwoord heeft. De site gebruikt ze niet. Sinds 0.12.0 stuurt `/auth/reset` geen link voor een nieuw wachtwoord meer, maar uitleg over inloggen met een code op `/account` |
| `POST /auth/logout-all` | klantsessie | Alle apparaten uitgelogd |

Uitkomst: `{ status: "session", customerId, sessionVersion }`, `{ status: "name", firstName?, lastName? }` of `{ status: "proof" }`.
Fouten: `ssc_code` 401, `ssc_expired` 401 of 409, `ssc_phone` 400, `ssc_country` 400, `ssc_email` 400, `ssc_fields` 400, `ssc_staff` 403,
`ssc_order` 401, `ssc_use_mail` 409, `ssc_send` 503, `ssc_full` 503.

**Te vaak een foute code.** Na 5 foute pogingen is de code op, ook voor de goede cijfers. Het antwoord blijft `ssc_code` 401 met de tekst "Deze code klopt
niet of is verlopen. Vraag een nieuwe code aan." Er is bewust geen aparte foutcode: dat helpt alleen wie raadt. Laat daarom bij `ssc_code` altijd de knop
voor een nieuwe code zien.

## Mijn account (klantsessie)

| Route | Antwoord |
|---|---|
| `GET /me`, `POST /me` | `{ id, firstName, lastName, email, phone, verifiedPhone, emailVerified, waMarketing, mailMarketing, address: { street, district } }` |
| `POST /me/phone/start`, `/me/phone/confirm`, `/me/email/start`, `/me/email/confirm` | Nummer of mailadres wijzigen met een code, zie `login.ts` |
| `GET /me/orders` | `[{ id, number, status, date, total, currency, paid, source, items, hasInvoice, orderKey, shippingTotal, discount, amounts, restore, pointsUsed, fulfilment, lines, proofs }]`, de laatste 50 |
| `GET /me/orders/:id` | Precies hetzelfde voor één bestelling (sinds 0.12.0). `lines: [{ name, qty, total, productId, variationId }]`, `proofs` zie `betaalbewijs.md` |
| `GET /me/orders/:id/invoice` | `{ filename, pdf }`, pdf als base64. Nog geen factuur: `404 ssc_no_pdf`. Sinds 0.12.2 is de factuur er zodra de bestelling `processing` of `completed` is, zonder extra mail |
| `GET /me/points` | Zie Spaarpunten |
| `POST /me/points/redeem` | Code voor in de winkel, zie Spaarpunten |

- `source` is `"kassa"` voor een aankoop in de winkel; elke andere waarde is online gekocht. Zo staan winkelaankopen gewoon tussen de andere.
  Voor Core 0.10.0 stond daar door een fout nooit `"kassa"`.
- **Nieuw**: `hasInvoice`, `orderKey`, `shippingTotal`, `discount`, `amounts` en `restore` en `pointsUsed`.
- `amounts`: `{ srd, eur }` op de koers van de bestelling, of `null` als die niet is vastgelegd (winkel en oude site). Reken dan niets om.
- Betaalscherm: `/bestelling/{id}?key={orderKey}`. Alleen tonen bij `source: "sleepstore_next"` met status `pending` of `on-hold`.
- `restore`: `{ can, until }` als de bestelling is vervallen en terug te halen is, anders `null`. Terughalen zelf gaat met `POST /payment/restore`.
- Winkelaankopen komen vanzelf bij het account als het nummer door de klant is bevestigd en de achternaam klopt (**nieuw**). De site hoeft niets te doen.
  Ze geven ook punten (0.12.1); uit te zetten met één vinkje op de tab Spaarpunten.
- Opnieuw bestellen: gebruik `productId` en `variationId` uit `lines`, en haal prijs en voorraad vers op.

## Afrekenen

1. `POST /checkout/resolve` met `{ checkoutId, customer?, v? }` geeft `{ orderId, busy, customerId }`. Is `orderId` gevuld, dan bestaat de bestelling al:
   toon die, maak geen nieuwe. `busy`: even wachten en nog eens vragen.
2. Bestelling maken bij WooCommerce (`POST /wc/v3/orders`) met `customer_id` uit stap 1 en deze meta:

| Meta | Inhoud |
|---|---|
| `_ssh_source` | `sleepstore_next`. Hieraan herkent Core alles van de nieuwe site |
| `_ssh_checkout_id` | Zelfde id bij elke poging. De database laat er hooguit één bestelling door |
| `_ssh_fulfilment` | `pickup` of `delivery` |
| `_ssh_expected_total_usd` | Wat de klant zag, ook na puntenkorting |
| `_ssh_consent` | `granted`, `denied` of `unset`. Zonder `granted` gaat er nooit iets naar Meta |
| `_ssh_fbp`, `_ssh_fbc`, `_ssh_client_ip`, `_ssh_user_agent` | Alleen bij `granted` |
| `_wc_order_attribution_session_entry` | Adres waar de klant binnenkwam |
| `_ssc_offers` **nieuw** | `yes` als de klant "Stuur mij aanbiedingen per e-mail" aanvinkte. Anders weglaten. Nooit vooraf aangevinkt. Is de klant ingelogd en is het hetzelfde mailadres, dan zet Core `mailMarketing` aan. Bij een gast blijft het alleen op de bestelling staan |
| `_ssh_currency` **nieuw** | `SRD`, `USD` of `EUR`: de munt die de klant koos. Komt terug als `currency` in `/payment/view`. Alleen voor het scherm, de bestelling blijft in dollars |
| `_ssc_points_use` **nieuw** | Zie hieronder. Alleen als de klant punten gebruikt |

Maak hem aan met status `pending`, `payment_method: "bacs"`, `set_paid: false`. Nooit `coupon_lines` meesturen. Controleer `total` en zet hem daarna op
`on-hold`. Pas dan stuurt WooCommerce de mails, één keer. Bij geen van beide gaat er voorraad af; dat gebeurt pas na betaling (getest).

**Halverwege blijven steken (0.12.0, module onbetaald).** Staat een bestelling van de site langer dan een uur op `pending` zonder dat hij ooit `on-hold` was,
dan annuleert Core hem, met `_ssh_cancel_reason: "unfinished"`. Niemand krijgt bericht en gebruikte punten komen terug. Core kijkt elk uur, dus het
gebeurt na één tot twee uur. Komt de klant daarna terug met hetzelfde checkout id, dan geeft `resolve` `orderId: null` en maakt de site een nieuwe.
Een bestelling die aan de kassa vastligt of een betaalbewijs heeft, blijft staan.

### Punten gebruiken (**nieuw**)

`GET /me/points` zegt wat kan; WooCommerce en Core beslissen bij het plaatsen.

1. Laat de keuze alleen zien als `usable` minstens `cost` is. Aan of uit, geen invulveld en geen code.
2. Aantal = de kleinste van `usable` en `floor((producten in centen - 1) / (value * 100)) * cost`. De korting blijft zo altijd onder het bedrag
   van de producten, verzendkosten niet meegerekend. Korting in dollars = aantal / `cost` * `value`.
3. Stuur meta `_ssc_points_use` met dat aantal mee, als tekst: `"300"`. Dus een veelvoud van 100.
4. Core schrijft de punten af in hetzelfde verzoek als de bestelling, achter een slot. Het antwoord van WooCommerce heeft dan één regel in
   `coupon_lines` met code `spaarpunten`, en `total` en `discount_total` na korting. Vergelijk `total` met wat de klant zag, zoals nu.

Mag het niet, dan komt er **geen bestelling** en geeft `POST /wc/v3/orders`:

| Code | Status | Wat de site doet |
|---|---|---|
| `ssc_points` | 409 | Saldo is intussen lager. `data.usable` is het nieuwe aantal. Toon het nieuwe totaal en laat de klant opnieuw kiezen |
| `ssc_points_max` | 409 | Meer korting dan mag. `data.max` is het hoogste aantal. Zelfde afhandeling |
| `ssc_points_order` | 400 | Aantal is geen veelvoud van 100, of de bestelling heeft geen klant. Fout in de site |
| `ssc_off` | 503 | Punten staan uit. Keuze weghalen en het volle totaal tonen |
| `ssc_busy` | 503 | Opnieuw met hetzelfde checkout id |

Nooit vanzelf opnieuw plaatsen tegen een ander bedrag: de klant ziet het nieuwe totaal eerst.

Wordt de bestelling geannuleerd, mislukt hij of is alles terugbetaald, dan komen de punten vanzelf terug, ook als de site hem zelf annuleert.
Wordt hij weer actief, dan gaan ze er weer af. Bij een deel terug blijven ze gebruikt. De site hoeft daar niets voor te doen.

## Spaarpunten

`GET /me/points`:

```jsonc
{
  "total": 420, "available": 320, "pending": 100,  // pending: nog in de 14 dagen na betaling
  "nextAt": 1767830400,                            // wanneer de volgende punten vrijkomen, 0 = geen
  "expiresAt": 1798761600,                         // 12 maanden na de laatste aankoop, 0 = geen punten
  "cost": 100, "value": 5,                         // 100 punten is 5 dollar
  "usable": 400,                                   // nieuw: bij afrekenen te gebruiken, al in stappen van 100.
                                                   // Ongebruikte winkelcodes tellen mee: Core zet die zo nodig zelf terug
  "coupons": [{ "code": "SS-7K3M-Q9PD", "amount": 5, "used": false, "usedAt": 0, "expires": 1798761600, "status": "open" }],
  "history": [{ "type": "earned", "points": 141, "order": "12345", "date": 1767225600, "availableAt": 1768435200 }]
}
```

- `status` van een code (**nieuw**): `open`, `used` (doorstrepen) of `expired`. Codes die zijn teruggezet naar punten staan er niet meer bij.
  `usedAt` (0.12.0) is het moment van gebruik, 0 als hij niet is gebruikt.
- `type` in `history`: `earned` verdiend, `correction` aangepast na annuleren of terugbetalen, `redeemed` winkelcode gemaakt, `spent` gebruikt bij een
  bestelling (**nieuw**, met bestelnummer), `returned` teruggekregen, `expired` vervallen, `manual` door de winkel aangepast.
- `total` kan onder nul staan: een bestelling is geannuleerd nadat de punten waren uitgegeven. Toon dan 0. `available`, `pending` en `usable` zijn nooit
  onder nul, en `expiresAt` is dan 0. Nieuwe punten vullen eerst het tekort aan.

`POST /me/points/redeem` met `{ customer, v, key }`, `key` is 16 tot 64 tekens (een uuid). Maakt een code van 5 dollar voor **in de winkel**, 12 maanden geldig,
één keer. Dezelfde `key` geeft dezelfde code terug. Antwoord: de code zoals in `coupons`, plus het saldo. Fouten: `ssc_key` 400, `ssc_points` 409.
Bij een bestelling op de site werkt zo'n code niet: daar zijn de punten zelf voor.

## Voorraad en betalen (**nieuw**)

Voorraad gaat er bij een bestelling van de nieuwe site pas af als een medewerker hem op betaald zet. Tot die tijd kan een ander hem kopen.

- Zet nergens dat artikelen zijn gereserveerd. Wel: je bestelling staat vast zodra we je betaling hebben.
- Of alles er nog is, staat in `POST /payment/view` (`state: "soldout"`, `soldOut`). Reken dat niet zelf uit `/stock`.

## Aanbevelingen meten (**nieuw**)

`POST /reco-log`, hooguit 20 regels per keer, bij voorkeur gebundeld:

```jsonc
{ "events": [{ "type": "shown", "place": "cart", "from": 101, "to": 202 }] }
```

- `type`: `shown` (in beeld geweest, één keer per bezoek per paar) of `added` (toegevoegd met de knop bij de aanbeveling).
- `place`: `cart`, `product` of `checkout`. `from` is het product waar de aanbeveling bij hoort, `to` het aanbevolen product. Altijd product id, geen variatie.
- Geen klant, geen bezoeker, geen IP, dus geen toestemming nodig. Fouten negeren.
- Bestelt de klant het, zet dan bij die regel van de bestelling meta `_ssc_reco` = `"cart:101"` (`place:from`). Core telt hem als verkocht na betaling.

## Meta Purchase (**nieuw**)

Core stuurt `Purchase` zodra een medewerker de bestelling op betaald zet, ook als de klant hem aan de kassa betaalt. Eén keer per bestelling, `event_id` is `purchase-{order id}`, waarde in dollars.
De site stuurt zelf **nooit** `Purchase`, ook niet op de bedankpagina. `content_ids` is het variatie id, of het product id zonder variatie: gebruik bij
`ViewContent` en `AddToCart` hetzelfde.

# Kassa

| Route | Vraag | Antwoord |
|---|---|---|
| `GET /rates` | | `{ srd, eur, updatedAt }` |
| `GET /customer?phone=` | Nummer in elke schrijfwijze | `{ found: false }` of `{ found: true, id, firstName, lastName, phone, points }`. `ssc_phone` 400 |
| `GET /customers/:id/points` | | `{ total, available, pending, nextAt, expiresAt, cost, value }`. `ssc_not_found` 404 |
| `POST /customers/:id/points/redeem` | `{ key, employee? }` | Code van 5 dollar plus saldo, zie Spaarpunten. `ssc_points` 409 |
| `POST /stock-alert` | `{ productId, variationId?, phone, consent: true }` | `{ ok: true }` |
| `GET` en `POST /orders/:id/messages` | | Zie `kassa-berichten.md` |
| `POST /orders/:id/hold` | `{ employee, reopen? }` | Bestelling van de site aan de kassa, zie `kassa-bestellingen.md`. Ook het veld `sleepstore` bij `GET /wc/v3/orders/:id` |

Wat de kassa moet aanpassen:

1. **Klant zoeken op nummer** via `GET /customer`, niet via `wc/v3/customers?search`: die vindt een nummer alleen bij precies dezelfde schrijfwijze.
   Alleen nummers die de klant zelf bevestigde worden gevonden.
2. **Puntencodes uit de lijst met kortingen.** Codes van klanten beginnen met `ss-`. Core geeft ze niet meer terug in `wc/v3/coupons`, ook niet met
   `search`. Alleen `wc/v3/coupons?code=` met de hele code vindt er een. De kassa hoeft hier niets voor te doen.
3. **Code gebruiken** zoals elke coupon: in `coupon_lines`, bij het maken van het concept. Zie "Dezelfde code op twee bonnen" hieronder.
4. **Klant aan de bon** met `customer_id`. Punten komen daarna vanzelf, ook bij terugbetalen. De kassa rekent nooit zelf punten uit.
   Zonder klant aan de bon koppelt Core hem als naam en bevestigd nummer kloppen. Ook die aankoop geeft punten (uit te zetten op de tab Spaarpunten).
5. Core herkent een kassabestelling aan `created_via: "sleepstore-pos"` of de meta `_sspos_transaction_id`. Die twee niet wijzigen.

Een onbetaalde sitebestelling haalt geen voorraad van de kassa weg; de kassa zelf boekt af zoals nu.

## Dezelfde code op twee bonnen (**nieuw**)

De code is van de eerste bon waarvan het concept in WooCommerce staat. WooCommerce telt hem dan meteen als gebruikt.

- Komt de tweede kassa later, dan staat `usage_count` al op 1 en weigert de kassa de code bij Afrekenen, vóór het betalen.
- Komen ze echt tegelijk, dan krijgt precies één concept de code. Het andere verzoek geeft 400 `woocommerce_rest_invalid_coupon`, en er ontstaat geen
  concept. Core regelt dat met een slot, ook bij de companion. Zonder dat slot kwamen in de proef 5 tot 8 van de 8 verzoeken door.
- **Te bouwen in de kassa:** krijgt het concept die 400 en heeft de bon een code, laat dat dan meteen zien en neem nog geen geld aan: "Deze code is net
  gebruikt. Haal hem van de bon." Nu gaat de verkoop zonder concept door. De klant betaalt dan te weinig en de bon komt pas daarna bij "nakijken".
- Gaat een concept naar de prullenbak, dan is de code meteen weer vrij.
- **Verlaten concept:** WooCommerce wist een concept dat een dag niet is aangeraakt, één keer per dag. De code komt dus na één tot twee dagen vrij (0.12.0; eerder
  bleef hij voorgoed gebruikt). Sneller kan alleen de kassa: zoek bij het annuleren van een bon na een time-out het concept op met
  `wc-sspos/v1/orders/by-transaction/:key` en gooi het weg. Core doet dit niet zelf eerder, want een bon kan nog open staan.
- Gebruikte de klant zijn punten net online, dan is de code teruggezet en verlopen. Glipt hij er toch door, dan gaan de punten er alsnog af, desnoods onder nul.

## Een sitebestelling aan de kassa afrekenen (**nieuw**)

De bestelling blijft een bestelling van de site (`_ssh_source`), ook als de kassa er `_sspos_transaction_id` op zet.

| Onderwerp | Wat Core doet | Wat de kassa doet |
|---|---|---|
| Klant | Stuurt de kassa `customer_id: 0`, dan blijft het account van de klant staan. De punten komen daar. Een andere klant meesturen mag | Niets. Een sitebestelling losmaken van een account kan alleen in WordPress |
| Gebruikte punten | `sleepstore.points` op de bestelling: `{ "used": 300, "discount": 15 }`, of `null` | Toon de korting op de bon en trek hem af van het totaal |
| Korting houden | Stuur bij het vervangen van de regels `coupon_lines: [{ "code": "spaarpunten" }]` mee. De korting wordt weer `discount` en er gaat niets extra van het saldo af | Alleen als de producten samen meer kosten dan `discount`. Controleer dat vóór het betalen: bij minder geeft WooCommerce minder korting en blijven alle punten afgeschreven |
| Korting weglaten | Zonder die regel vervalt de korting en krijgt de klant de punten meteen terug | Reken dan het volle bedrag |
| Winkelcode (`ss-`) | Weigert hem op een bestelling van de site: 400 `woocommerce_rest_invalid_coupon`. WooCommerce heeft de nieuwe regels dan al opgeslagen, zonder korting | **Weigert een code die met `ss-` begint vooraf** op een bon met een sitebestelling, dus vóór het betalen. Punten gebruiken op een sitebestelling kan alleen online, bij het bestellen |
| Voorraad | Gaat er één keer af, zodra de bestelling betaald is. Niet bij het kort op `pending` zetten en niet bij het vervangen van regels | Niets |
| Meta | Telt als verkoop van de site: één keer `Purchase` na betaling, met het bedrag van dat moment | Niets |
| Factuur of kassabon | Kassabon, want de betaling staat op de kassa | Niets |

`spaarpunten` is geen gewone code. Op een bestelling zonder gebruikte punten geeft hij 400, en in `wc/v3/coupons` staat hij niet.

Niet laten vervallen terwijl de klant betaalt, en zien of er al een betaalbewijs is: `hold` en het veld `sleepstore`, zie `kassa-bestellingen.md`.
