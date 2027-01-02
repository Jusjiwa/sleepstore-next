# Wat de schermen van de server krijgen

Voor wie een scherm bouwt. Alles hieronder werkt ook in de demo (`DEMO_MODE` niet op `false`), zonder sleutels en zonder dat er iets naar een winkel gaat.
De afspraken met WordPress staan in `docs/contracts`; die hoef je voor een scherm niet te lezen.

Drie regels:

- Functies uit `src/lib/server` alleen in server componenten en server actions. Types en hulpjes uit `src/lib/payment.ts`, `src/lib/checkout-schema.ts` en `src/lib/cart.ts` mogen ook in de browser.
- Elke route antwoordt bij een fout met `{ ok: false, code, message }`. `message` mag zo op het scherm. Kies gedrag op `code`, nooit op de tekst.
- Aanroepen vanaf de eigen site. Andere herkomst krijgt `403 origin`, te vaak `429 rate_limited`. Gebruik bij elke POST `postJson()` uit `src/lib/verzoek.ts`: die zet de kop `x-sleepstore: 1` erbij.
  `/account`, `/bestelling` en `/betalen` hebben `Referrer-Policy: strict-origin`: alleen het domein gaat mee, nooit een pad of sleutel, en een gewoon formulier stuurt zijn herkomst mee.

## Betaalscherm: `/bestelling/[id]`

```ts
import { getPaymentPage } from "@/lib/server/payment";
const r = await getPaymentPage((await params).id, await searchParams);   // binnen <Suspense>
```

`r.status`:

| Waarde | Tonen |
|---|---|
| `ok` | `r.view`. `r.access` gaat mee bij uploaden, weghalen en terughalen. `r.currency` is de munt uit `?munt=`, anders die van het bestellen, of `null`. `r.signedIn`: er is iemand ingelogd |
| `not_found` | "We kunnen deze bestelling niet tonen." Verkeerde sleutel, onbekend en verlopen link zijn bewust niet te onderscheiden |
| `unavailable` | Storing, of te veel foute links vanaf dit adres. Zelfde scherm, met opnieuw proberen |

`r.view` is een `CustomerPaymentView` (`src/lib/payment.ts`, elk veld heeft uitleg):

| Veld | Betekenis |
|---|---|
| `state` | `open`, `soldout`, `paid`, `cancelled` |
| `transfer` | Bank, begunstigde, omschrijving en per munt rekening, bedrag om te tonen (`label`) en om te kopiëren (`copy`). `null`: nergens bankgegevens tonen |
| `amounts` | `usdCents`, `srd`, `eur`. Een munt zonder vastgelegde koers is `null` en ontbreekt in `transfer.options` |
| `proofs` | `id`, `at` (toon met `receivedLabel`), `status` (`new`, `ok`, `rejected`), `mine`, `pdf`, `reason` (`unreadable`, `amount`, `missing`; kan ontbreken) |
| `canUpload` | Uploadvak tonen |
| `whatsappUrl`, `payerPath` | Knop WhatsApp en "Laat iemand anders betalen". `null`: weglaten. `payerPath` is zonder domein |
| `soldOut` | Namen van wat er niet meer is |
| `restore` | `null`, of `{ can, until }`. Toon `until` met `dayLabel` |
| `restoring` | Wordt teruggehaald, weer actief zodra er een bewijs is |
| `lines`, `shippingCents`, `points`, `createdAt`, `fulfilment` | De bestelling. Regels zijn na puntenkorting. `productId` en `variationId` per regel voor een foto; bij een oudere Core of een verwijderd product ontbreken ze of is er geen foto. `points` zijn de punten die de bestelling oplevert |
| `spent` | Gebruikte spaarpunten: `{ used, discountCents }` of `null`. De korting zit al in `lines` en `amounts`, niet nog eens aftrekken |
| `account` | `true` of `false`: de bestelling hoort bij een account. Ontbreekt bij een oudere Core |
| `chosenCurrency` | Munt van het bestellen; `r.currency` houdt er al rekening mee |

Termijn voor de klant: `PAYMENT_TERM_DAYS` (3). Geen aftelklok, geen 7 dagen noemen, nergens "gereserveerd".

### Toestanden bekijken in de demo

`/bestelling/1?demo=…` en `/betalen/1?demo=…`. Op de echte site doet dit niets. Lijst: `DEMO_PAYMENTS`.

| `demo=` | Toestand |
|---|---|
| `open`, `bezorgen` | Te betalen, ophalen of bezorgen |
| `bewijs`, `bewijsander`, `gecontroleerd` | Bewijs binnen, van iemand anders, gecontroleerd |
| `afgekeurd`, `onleesbaar`, `nietontvangen` | Bewijs afgekeurd: bedrag klopt niet, niet te lezen, niet ontvangen |
| `vol` | Vijf bewijzen, uploaden kan niet meer |
| `uitverkocht`, `betaald` | |
| `vervallen`, `vervallenlaat`, `vervallenuitverkocht`, `teruggehaald` | Terughalen kan, kan niet meer, kan niet door voorraad, is teruggehaald |
| `nietgevonden`, `storing` | |

## Pagina voor wie betaalt: `/betalen/[id]`

`getPayerPage(id, searchParams)` geeft hetzelfde, met een `PayerPaymentView`: alleen `state`, `number`, `amounts`, `transfer`, `proofs`, `canUpload` en `whatsappUrl`. Nooit een naam, adres of product,
en geen weg naar het betaalscherm van de klant.

Foute links op beide pagina's en op de routes hieronder remt de server zelf af (`src/lib/server/linkrem.ts`): 30 per uur per internetadres, en is een bestelling 30 keer geraden, dan ook
voor wie zelf al eens fout zat. Een pagina hoeft daar niets voor te doen. Een route geeft dan `429 rate_limited`.

## Routes voor het betaalbewijs

`PROOF_MAX_BYTES` (4 MB) en `PROOF_ACCEPT` staan in `src/lib/payment.ts`. Maak een foto eerst kleiner in de browser (langste zijde 2000, JPEG) en stuur anders het origineel.
Controleer de grootte daarna in de browser en toon `PROOF_TOO_LARGE`: boven 4,5 MB weigert Vercel het verzoek zelf, met een `413` zonder JSON. Toon bij elke `413` diezelfde tekst. Nooit als base64 versturen.

| Route | Sturen | Goed antwoord |
|---|---|---|
| `POST /api/betaling/bewijs` | `FormData`: `order`, `key` of `code`, `file`. Vervangen: ook `replaceId` en `replaceToken` | `201 { ok, proof, token, restored }` |
| `POST /api/betaling/bewijs/verwijderen` | JSON `{ access, proof, token? }` | `{ ok: true }` |
| `POST /api/betaling/terughalen` | JSON `{ access: { order, key } }` | `{ ok, view }`, een nieuwe `CustomerPaymentView` |

- Bewaar `token` samen met `proof.id` in `sessionStorage`. Zonder token kan alleen een ingelogde klant zijn eigen bewijs vervangen of weghalen: laat de token dan weg.
- Het voorbeeld in beeld komt uit de browser (`URL.createObjectURL`). Na verversen is er geen voorbeeld: toon "Ontvangen op …".
- Hooguit 20 uploads per uur per internetadres. Na een fout mag dezelfde upload opnieuw, er komt nooit een dubbele.

Codes: `validation` 400, `ssc_not_found` 404, `ssc_proof_gone` 404, `ssc_proof_closed` 409, `ssc_proof_checked` 409, `ssc_proof_max` 409, `ssc_proof_size` 413, `ssc_proof_type` 415,
`ssc_proof_unreadable` 422, `ssc_restore_soldout` 409 (met `soldOut`), `ssc_restore_late` 409, `ssc_restore_points` 409, `ssc_throttle` en `rate_limited` 429, `ssc_session` 401, `ssc_off`, `ssc_busy` en `network` 503.

## Afrekenen

`await checkoutInfo()` uit `src/lib/server/checkout.ts`, binnen `<Suspense>`:

| Veld | Betekenis |
|---|---|
| `demo`, `open` | Demo, en of er besteld kan worden. `open` is ook `false` als de winkel geen koers geeft, of als een van de modules `koersen`, `betaalbewijs` of `onbetaald` daar uit staat. Dat leest de site uit `GET /health` (`src/lib/server/winkelmodules.ts`). SleepStore Core ouder dan 0.12.0 noemt geen modules: dan blijft bestellen dicht |
| `deliveryCents` | `null`: bezorgen niet aanbieden |
| `rates` | `null`: alleen dollars tonen (en `open` is `false`) |
| `points` | `null`: keuze voor punten weglaten. Anders `{ usable, cost, value }` |
| `startToken` | Ongewijzigd meesturen bij het bestellen. Zo meet de server zelf hoe lang het formulier open stond. Een dag geldig. De echte winkel weigert een bestelling zonder |

Punten: `const n = maxPoints(points, goodsCents)`. Bij 0 de keuze weglaten, anders aan of uit. Korting: `pointsDiscountCents(points, n)`. Ze staan in `src/lib/checkout-schema.ts`.

`POST /api/checkout` met een `CheckoutRequestInput`. Nieuw: `usePoints` (0 of `n`; `expectedTotalCents` is na de korting), `currency`, `offers` (`true` als de klant "Stuur mij aanbiedingen per e-mail" aanvinkte), `startToken`, en per regel `reco` uit de winkelmand.
Maak één `checkoutId` per mand en houd hem gelijk bij opnieuw proberen, herladen en in een ander tabblad. Verandert de mand, dan een nieuw `checkoutId`. `pogingVoor(regels)` in `components/afrekenen/opslag.ts` doet dit; het id staat met de mand in localStorage.

Goed: `{ ok: true, mode, order, redirect }`. Ga naar `redirect`, ook in de demo.

| `code` | Status | Wat het scherm doet |
|---|---|---|
| `validation` | 400, 403 | Velden uit `fields` markeren, anders `message` tonen. Ook bezorgen van een mand waarvan alles nog moet komen (`alleenOphalen`) |
| `price_changed` | 409 | `newTotalCents` tonen en `prices` (prijs per stuk van nu, per regel) in de mand zetten. Klant bevestigt zelf opnieuw |
| `points_changed` | 409 | Keuze op `usePoints` zetten (0: weghalen), `newTotalCents` en `prices` als hierboven, klant bevestigt zelf opnieuw |
| `out_of_stock` | 409 | `fields.lines` is de regel (`productId:variationId`) |
| `already_placed` | 409 | Knop naar `redirect` (met `location.assign`, nooit als `href`: er staat een sleutel in). Wil de klant nog iets, dan een nieuw `checkoutId` |
| `rate_limited` | 429 | `message` tonen. 15 verzoeken per 10 minuten per adres; per uur 5 nieuwe bestellingen per mailadres of nummer en 15 per adres. Zelfde `checkoutId` telt één keer |
| `unavailable`, `not_live` | 503 | `message` tonen. Bij `unavailable` zelfde `checkoutId` houden |

Goed betekent: WooCommerce heeft de bestelling op `on-hold` staan. Blijft hij op `pending`, dan krijgt de klant `unavailable` met "Er is niets besteld" en nooit een adres; dezelfde poging (zelfde `checkoutId`) maakt hem daarna af,
zonder tweede bestelling. Komt die poging niet, dan annuleert SleepStore Core hem na een tot twee uur (`unfinished`) en maakt hetzelfde `checkoutId` daarna een nieuwe bestelling. Het antwoord kan bij drukte ruim een halve minuut duren: laat de knop zo lang bezig en zet er geen eigen tijdslimiet op.

## Winkelmand en aanbevelingen

`CartLine.reco` is nieuw en mag ontbreken: `"cart:101"`, `"product:101"` of `"checkout:101"` (plek en product waar de aanbeveling bij stond). Zet hem bij toevoegen via een aanbeveling.

`POST /api/reco-log` met `{ events: [{ type: "shown" | "added", place, from, to }] }`, 1 tot 20 per keer, altijd product id. Gebruik `navigator.sendBeacon`; het antwoord is altijd 204.

## Mijn account

Inloggen, aanmelden, nummer en mail wijzigen: `POST /api/account/login`, stappen in `loginSchema` (`src/lib/server/login.ts`). Antwoorden zeggen nooit of een nummer of mailadres al een account heeft.
Demo: elke code van 6 cijfers is goed, behalve `000000`. Na vijf foute codes blijft het antwoord `ssc_code` 401: bied altijd "nieuwe code" aan. Staat in het nummer of adres `nieuw`, dan volgt de stap naam; met `bewijs` de stap extra bewijs.

Uit `src/lib/server/account.ts`:

| Functie | Geeft |
|---|---|
| `getMe()` | `Me` of `null` (niet ingelogd) |
| `getOrders()`, `getOrder(id)` | Bestellingen met alles erbij: `lines`, `pointsUsed`, `fulfilment`, `proofs`, `amounts` (`null`: niets omrekenen), `restore`. De lijst (hooguit 50) is één verzoek; haal daarna niets per bestelling op |
| `payHref(order)` | Adres voor "Nu betalen", of `null`. Gewone `<a>`, geen `<Link>` |
| `payPageHref(order)` | Het betaalscherm zelf, ook voor een vervallen bestelling met `restore.can`. `null` zonder ordersleutel |
| `getMyPoints()` | `PointsOverview` of `null` (niet ingelogd of sparen uit). Staat het saldo onder nul, dan is `total` 0 en zegt `deficit` hoeveel |
| `redeemMyPoints(key)` | Winkelcode van 5 dollar. `key`: een uuid per druk, hergebruiken bij opnieuw proberen. Gooit `CoreError` |
| `updateMe(change)` | Nieuwe `Me`. Ook `waMarketing` en `mailMarketing`. Gooit `CoreError` |

| Route | Wat |
|---|---|
| `GET /api/account/factuur/[id]` | Factuur als pdf, alleen de eigenaar. In de demo een voorbeeld |
| `GET /api/account/bewijs/[id]` | Eigen betaalbewijs, alleen de eigenaar. Een pdf wordt gedownload |
| `GET /api/account/betalen/[id]` | Stuurt door naar het betaalscherm |

## Andere

| Route of functie | Wat |
|---|---|
| `POST /api/stock-alert` | `{ productId, variationId?, phone, consent: true }`. Alleen een mobiel nummer. Codes: `validation`, `ssc_in_stock` 409, `ssc_product` 404, `ssc_limit` 429 |
| `POST /api/search-log` | `{ term, results, clicked? }` met `sendBeacon`, altijd 204 |
| `GET /api/voorraad?ids=7431,4433` | `{ ok, products: [{ id, inStock, low, variations? }] }`, een minuut bewaard, geen klantgegevens. Maak het adres met `voorraadHref(ids)` (gesorteerd; een andere volgorde stuurt door, iets extra's in het adres geeft `400`) en lees het met `voorraadNu(variant, products)` uit `src/lib/catalog/voorraad.ts` (ook voor de browser). Bij `400` en `503`: laat staan wat er stond |
| `getShopRates()`, `getReviews()`, `getStock()` uit `src/lib/server/modules.ts` | `null`: blok weglaten. In de demo zonder sleutels zijn er geen recensies en geen voorraad. Mag op een vooraf gebouwde pagina: zwijgt de winkel tijdens de bouw, dan probeert de pagina het na een minuut zelf opnieuw |
| `koersVoorWeergave()` uit `src/lib/server/winkelbedragen.ts` | De koers voor prijzen op een pagina. `winkel()` roept hem al aan. Zwijgt de winkel, dan de laatste goede. Nooit om een bestelling mee te rekenen |
| `await bezorgen()` uit hetzelfde bestand | `{ kostenUsdCents?, koers }` voor `vasteVragen`, `vragenpagina`, `voorwaarden` en `winkelgegevens`. Demo: $10 |

## Koers en bezorgkosten: demo of winkel

Eén regel, `vasteBedragen()` in `src/config/omgeving.ts`: `DEMO_MODE` bepaalt het, niet de plek waar de site draait.

| `DEMO_MODE` | Koers voor de weergave | Bezorgkosten in teksten |
|---|---|---|
| niet `false` (ook op een preview) | De ingebouwde 39 en 0,92 (`RATES` in `src/lib/money.ts`) | `DEMO_SHIPPING_USD_CENTS` |
| `false`, ook op een preview tegen de testwinkel | Die van de gekoppelde winkel; tot het eerste antwoord de ingebouwde | Het tarief van de winkel, of geen bedrag |

Een bestelling rekent nooit met de ingebouwde koers: zonder koers van de winkel is bestellen dicht.

## Als de winkel niet antwoordt

- `npm run test:bouw` bouwt buiten de demo zonder winkel, en laat zien dat de pagina's werken en dat bestellen dicht is.
- Een functie met `"use cache"` die de winkel leest vangt zijn fout met `nietBewaren()` (`src/lib/server/bewaren.ts`): tijdens de bouw kort `null`, op de draaiende site een fout zodat de vorige goede waarde blijft staan.
