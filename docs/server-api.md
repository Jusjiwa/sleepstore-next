# Wat de schermen van de server krijgen

Voor wie een scherm bouwt. Alles hieronder werkt ook in de demo (`DEMO_MODE` niet op `false`), zonder sleutels en zonder dat er iets naar een winkel gaat.
De afspraken met WordPress staan in `docs/contracts`; die hoef je voor een scherm niet te lezen.

Drie regels:

- Functies uit `src/lib/server` alleen in server componenten en server actions. Types en hulpjes uit `src/lib/payment.ts`, `src/lib/checkout-schema.ts` en `src/lib/cart.ts` mogen ook in de browser.
- Elke route antwoordt bij een fout met `{ ok: false, code, message }`. `message` mag zo op het scherm. Kies gedrag op `code`, nooit op de tekst.
- Aanroepen met `fetch` vanaf de eigen site. Andere herkomst krijgt `403 origin`, te vaak `429 rate_limited`.

## Betaalscherm: `/bestelling/[id]`

```ts
import { getPaymentPage } from "@/lib/server/payment";
const r = await getPaymentPage((await params).id, await searchParams);   // binnen <Suspense>
```

`r.status`:

| Waarde | Tonen |
|---|---|
| `ok` | `r.view`. `r.access` gaat mee bij uploaden, weghalen en terughalen. `r.currency` is de munt van het afrekenen of `null`. `r.signedIn`: er is iemand ingelogd |
| `not_found` | "We kunnen deze bestelling niet tonen." Verkeerde sleutel, onbekend en verlopen link zijn bewust niet te onderscheiden |
| `unavailable` | Storing. Zelfde scherm, met opnieuw proberen |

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
| `lines`, `shippingCents`, `points`, `createdAt`, `fulfilment` | De bestelling. Regels zijn na puntenkorting. `productId` en `variationId` stuurt Core nog niet: bouw het zo dat een foto mag ontbreken |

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

## Routes voor het betaalbewijs

`PROOF_MAX_BYTES` (4 MB) en `PROOF_ACCEPT` staan in `src/lib/payment.ts`. Maak een foto eerst kleiner in de browser (langste zijde 2000, JPEG) en stuur anders het origineel.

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
| `demo`, `open` | Demo, en of er besteld kan worden |
| `deliveryCents` | `null`: bezorgen niet aanbieden |
| `rates` | `null`: alleen dollars tonen |
| `points` | `null`: keuze voor punten weglaten. Anders `{ usable, cost, value }` |

Punten: `const n = maxPoints(points, goodsCents)`. Bij 0 de keuze weglaten, anders aan of uit. Korting: `pointsDiscountCents(points, n)`. Ze staan in `src/lib/checkout-schema.ts`.

`POST /api/checkout` met een `CheckoutRequestInput`. Nieuw: `usePoints` (0 of `n`; `expectedTotalCents` is na de korting), `currency`, en per regel `reco` uit de winkelmand.
Maak één `checkoutId` per bestelpoging en houd hem gelijk bij opnieuw proberen.

Goed: `{ ok: true, mode, order, redirect }`. Ga naar `redirect`, ook in de demo.

| `code` | Status | Wat het scherm doet |
|---|---|---|
| `validation` | 400, 403 | Velden uit `fields` markeren |
| `price_changed` | 409 | `newTotalCents` tonen, klant bevestigt zelf opnieuw |
| `points_changed` | 409 | Keuze op `usePoints` zetten (0: weghalen), `newTotalCents` tonen, klant bevestigt zelf opnieuw |
| `out_of_stock` | 409 | `fields.lines` is de regel (`productId:variationId`) |
| `already_placed` | 409 | Link naar `redirect`. Wil de klant nog iets, dan een nieuw `checkoutId` |
| `rate_limited` | 429 | |
| `unavailable`, `not_live` | 503 | `message` tonen. Bij `unavailable` zelfde `checkoutId` houden |

## Winkelmand en aanbevelingen

`CartLine.reco` is nieuw en mag ontbreken: `"cart:101"`, `"product:101"` of `"checkout:101"` (plek en product waar de aanbeveling bij stond). Zet hem bij toevoegen via een aanbeveling.

`POST /api/reco-log` met `{ events: [{ type: "shown" | "added", place, from, to }] }`, 1 tot 20 per keer, altijd product id. Gebruik `navigator.sendBeacon`; het antwoord is altijd 204.

## Mijn account

Inloggen, aanmelden, nummer en mail wijzigen: `POST /api/account/login`, stappen in `loginSchema` (`src/lib/server/login.ts`). Antwoorden zeggen nooit of een nummer of mailadres al een account heeft.
Demo: elke code van 6 cijfers is goed, behalve `000000`. Staat in het nummer of adres `nieuw`, dan volgt de stap naam; met `bewijs` de stap extra bewijs.

Uit `src/lib/server/account.ts`:

| Functie | Geeft |
|---|---|
| `getMe()` | `Me` of `null` (niet ingelogd) |
| `getOrders()`, `getOrder(id)` | Bestellingen met `hasInvoice`; details ook met `discount`, `pointsUsed`, `proofs`, `lines` met product id |
| `sourceLabel(order)` | "In de winkel" of "Online" |
| `payHref(order)` | Adres voor "Nu betalen", of `null`. Gewone `<a>`, geen `<Link>` |
| `getMyPoints()` | `PointsOverview` of `null` (niet ingelogd of sparen uit) |
| `redeemMyPoints(key)` | Winkelcode van 5 dollar. `key`: een uuid per druk, hergebruiken bij opnieuw proberen. Gooit `CoreError` |
| `updateMe(change)` | Nieuwe `Me`. Ook `waMarketing` en `mailMarketing`. Gooit `CoreError` |

| Route | Wat |
|---|---|
| `GET /api/account/factuur/[id]` | Factuur als pdf, alleen de eigenaar. In de demo 404 |
| `GET /api/account/bewijs/[id]` | Eigen betaalbewijs, alleen de eigenaar |
| `GET /api/account/betalen/[id]` | Stuurt door naar het betaalscherm |

## Andere

| Route of functie | Wat |
|---|---|
| `POST /api/stock-alert` | `{ productId, variationId?, phone, consent: true }`. Alleen een mobiel nummer. Codes: `validation`, `ssc_in_stock` 409, `ssc_product` 404, `ssc_limit` 429 |
| `POST /api/search-log` | `{ term, results, clicked? }` met `sendBeacon`, altijd 204 |
| `getShopRates()`, `getReviews()`, `getStock()` uit `src/lib/server/modules.ts` | `null`: blok weglaten. In de demo zonder sleutels zijn er geen recensies en geen voorraad |

## Vervallen

Blijven alleen tot de nieuwe schermen er zijn, daarna weggooien: `getOrderSummary`, `SITE.paymentWindowHours`, `whatsappProofUrl` en `src/lib/deadline.ts`.
