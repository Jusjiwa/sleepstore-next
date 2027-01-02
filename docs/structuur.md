# Hoe de site in elkaar zit

Los hiervan: [catalogus.md](catalogus.md) (producten, teksten, SEO), [server-api.md](server-api.md) (wat de server geeft) en [onderdelen.md](onderdelen.md) (de schermonderdelen).

## Drie zones

Elke zone heeft een eigen root layout. Van de ene naar de andere zone is daardoor altijd een volledige paginalading, ook via `<Link>` of `router.push`. Wat in het geheugen stond is dan weg, ook een meetscript.

| Zone | Adressen | Kader | Meetscripts |
|---|---|---|---|
| `src/app/(winkel)` | al het andere | header, footer, winkelmand | ja, waar `lib/flags.ts` en `lib/meten.ts` het toelaten |
| `src/app/(prive)` | `/account`, `/bestelling` | header, footer, winkelmand | nooit |
| `src/app/(kaal)` | `/betalen` | `BetalerKop` en `BetalerVoet` | nooit |

- **Waar hoort een nieuwe route?** Staat er iets van een klant op of een sleutel in het adres: `(prive)`. Komt er iemand die zelf geen klant is: `(kaal)`. Anders `(winkel)`. De haakjes staan niet in het adres.
- **404:** elke zone heeft een `not-found.tsx` en een vangroute (`[...rest]`). Een pagina roept `notFound()` aan en geeft in `generateMetadata` de titel "Deze pagina bestaat niet" terug. Zet `export const ensureStatic = "navigation"` op een pagina met een slug (zoals nu bij product en categorie), anders is het eerste antwoord 200.
- **Fout in een pagina:** elke zone heeft een `error.tsx` die `components/paginas/Fout.tsx` toont, binnen het kader van die zone en zonder eigen meetscripts. Loopt het kader zelf stuk, dan komt `src/app/global-error.tsx`: een los document zonder `globals.css`.
- **`/betalen/[id]`:** zet `page.tsx` naast de map `[[...rest]]`; de gewone route wint. Kop, voet en `<main>` komen uit de layout.
- **Nooit** `<Tracking>`, `ViewContent`, `meta-client` of `ga-client` in `(prive)` of `(kaal)`, en nooit een sleutel in een adres in `(winkel)`.
- **Hotjar** neemt het scherm op en draait daarom niet op `/afrekenen`. De Pixel en Analytics wel. De enige plek voor die regel is `magOpnemen()` in `lib/meten.ts`. Formulier, besteloverzicht en inlogvenster hebben daarbovenop `data-hj-suppress`.
- Letters, `globals.css`, `<html>` en `<body>` staan één keer, in `src/components/layout/Document.tsx`. Header, footer, `<main id="inhoud">` en de winkelmand staan in `Kader.tsx`. Een pagina zet dus zelf geen `<main>`.

`tests/e2e/zones.spec.ts` bewaakt dit. In de demo zijn de ID's van de meetscripts altijd leeg, dus daar bewijst hij alleen dat het stil blijft. `npm run test:meten` bouwt buiten de demo met nep ID's en een nepwinkel op de eigen computer, en laat zien dat de scripts in `(winkel)` wel laden en daarbuiten niet. De nepwinkel geeft koers 41 in plaats van de ingebouwde 39: `tests/e2e/koers.spec.ts` bewijst dat server en browser die allebei gebruiken. Bouw daarna opnieuw: er staat dan een bouw buiten de demo in `.next`.

## Hoe een pagina aan gegevens komt

| Wat | Waarvandaan |
|---|---|
| Producten, prijzen, voorraad | `const w = await winkel()` uit `@/lib/catalog`, daarna de functies uit `@/lib/catalog/winkel`: `kaartenIn`, `kaartVanSlug`, `productpagina`, `paginaSlugs`, `laagstePrijs`, `voorraadVanProduct`, `staffel`, `naarMandregel`, `variantHref`, `variantUitAdres` |
| Kaart in beeld | `kaartenIn` geeft een `CardProduct` (`@/lib/view/types`) en past zo in `Winkelkaart`, `Raster` en `Productblok` |
| Bedragen | `@/lib/money`: `bedragKaart`, `bedragMand`, `bedragDelen`, `kortingTekst`, `dollars`, `allCurrencies`. Nergens zelf omrekenen of afronden |
| Teksten | `@/content`: `PRODUCTTEKSTEN[p.sleutel]`, `CATEGORIETEKSTEN[slug]`, `KUSSENKAARTEN`, `LAKENSET_KEUZEHULP`, `vragenBijProduct`, `vragenBijCategorie`, `homepageVragen`, `vragenpagina`, `voorwaarden`, `CONTACTRIJEN`. Geef `await bezorgen()` mee aan vragen en voorwaarden |
| Matrashoogte van de lakenset | `LAKENSET_MATRASHOOGTE` in `@/content/specificaties`: één getal voor elke tekst, vraag en specificatie. Daar staan ook de specificaties die de winkel niet heeft |
| Titel, omschrijving, vast adres | `@/lib/seo`: `metadataVan(PAGINAS.contact)`, `metadataVan(categorieSeo(slug))`, `metadataVan(productSeo(pagina), beeld)` |
| Gestructureerde data | `<JsonLd blokken={…} />` uit `@/components/JsonLd`, met `productBlokken(pagina)` of `kruimelpad(kruimelsVoorPagina(naam, pad))`. Zelfde kruimels als in beeld. Nooit sterren, recensies of vragen |
| Menu en productrijen | `menuPunten()` en `productrijen()` uit `@/lib/view` |
| Zoeken | `zoekKaarten(vraag)`, `zoekCategorieen()` en `zoekbron()` uit `@/lib/view/zoekbron`. De regels staan alleen in `@/lib/view/zoek` |
| Afrekenen | `checkoutInfo()` uit `@/lib/server/checkout`, `POST /api/checkout` |
| Betalen | `getPaymentPage(id, vraag)` en `getPayerPage(id, vraag)` uit `@/lib/server/payment` |
| Account | `getMe`, `getOrders`, `getOrder`, `getMyPoints`, `redeemMyPoints`, `updateMe`, `payHref` uit `@/lib/server/account`, inloggen via `POST /api/account/login` |
| Seintje, zoekterm, aanbeveling | `POST /api/stock-alert`, `/api/search-log`, `/api/reco-log` |
| Vaste adressen | `LINKS` uit `@/lib/view/links` |
| Telefoon, adres, openingstijden, bank, WhatsApp | `SITE` en `whatsappHelpUrl()` uit `@/config/site`. Nergens anders uitschrijven |
| Koers en bezorgkosten | `koersVoorWeergave()` en `bezorgen()` uit `@/lib/server/winkelbedragen`. De koers voor de browser zet `Kader.tsx` klaar via `<Koers>` |
| Voorraad van nu | De productpagina vraagt hem na het laden zelf op (`/api/voorraad`, `useVoorraadNu` in `ProductBovenkant`) |
| Regels voor punten, termijnen | `PUNTEN` en `spaarpunten()` uit `@/lib/checkout-schema`, `PAYMENT_TERM_DAYS` uit `@/lib/payment`, `SITE.retourDagen` |
| Recensies | `RECENSIES`, `HOMEPAGE_RECENSIES` en `SCORE` uit `@/lib/view/recensies`: een vaste, goedgekeurde lijst. Het cijfer staat alleen in `RecensieScore` |
| POST vanuit de browser | `postJson()` uit `@/lib/verzoek`: zet de kop `x-sleepstore` erbij |

- `winkel.ts` en `lib/server` zijn alleen voor de server. Geef aan een client onderdeel alleen de velden die het gebruikt; alles wat je meegeeft staat in de HTML (voorbeeld: `components/blokken/Mandje.tsx`).
- Producten zonder WooCommerce ID (`status: "notConfigured"`, nu de sierkussens) krijg je alleen in de demo en op een preview. Toon daar het label "Voorbeeld" (`OntwerpLabel` uit `Mandje.tsx`). Bij `VERCEL_ENV=production` zitten ze niet in `winkel()`, en dus ook niet in menu, zoeken of sitemap.
- Lees op een pagina uit de winkel nooit de sessie buiten een `<Suspense>`: dan kan de pagina niet meer vooraf klaarstaan.

- Het adres lezen op een vooraf gebouwde pagina gaat met `<AdresLezer onAdres={…} />`. Gebruik `useSearchParams` nooit rechtstreeks in een groot onderdeel: dan wordt dat bij het laden vervangen en gaat een vroege tik verloren.

## Wat de browser bewaart

| Sleutel | Waar | Wat |
|---|---|---|
| `ss_cart_v1` | localStorage | De winkelmand. Alleen adressen onder `/product/`, en alleen foto's van de site of uit de mediabibliotheek van de winkel |
| `ss_ingelogd` | localStorage, geen cookie | Alleen `1`: het poppetje in de kop is dan een link in plaats van de pop-up. Bewijst niets; de sessie zelf is de httpOnly cookie |
| `ss_checkout_id_v1` | localStorage | Het `checkoutId` met de mand waar het bij hoort |
| `ss_afrekenen_v1` | sessionStorage | Alleen wat de klant zelf typte bij het afrekenen. Nooit wat uit zijn account kwam |
| `ss_checkout_begonnen_v1` | sessionStorage | Of InitiateCheckout al is gemeld |

Alles van het afrekenen staat in `components/afrekenen/opslag.ts`. `wisAfrekenen()` wist het na een bestelling en bij uitloggen; bewaart afrekenen iets nieuws, zet het dan daar bij.

Nooit wijzigen: `docs/contracts` (dat is de afspraak met de plugin).

## Gift vouchers en nalevering

- **Gift vouchers** heeft geen categoriepagina. Menu, footer, homepage en zoeken gaan direct naar `/product/gift-vouchers`, het kruimelpad is Home en dan het product. `/gift-vouchers` verwijst door.
- **Nalevering** (in WooCommerce `onbackorder`, nu drie kussens) is te bestellen maar nog niet op voorraad. De voorraadregel zegt op kaart, productpagina en in de winkelmand "Nog niet op voorraad", en afrekenen toont de pre-order uit het ontwerp. Het ontwerp noemt ook een verwachte week. De winkel geeft die niet, dus die staat er nergens.

## Bekende punten

1. **Nalevering na uitverkocht.** De voorraad van nu kent alleen "er is" en "er is niet". Wordt een uitverkocht product leverbaar op nalevering, dan staat er "Op voorraad" tot de pagina opnieuw is gebouwd (hooguit een uur).
2. **Uitverkocht na het laden.** Zegt de winkel dat een product net op is, dan maakt de knop plaats voor het seintje en schuift wat eronder staat op.
3. **`getReviews()`** leest recensies uit SleepStore Core, maar geen scherm gebruikt hem.
4. **Oude adressen zonder besluit** geven een 404: zie onderaan `src/config/doorverwijzingen.ts`.
5. **Winkel onbereikbaar.** Elk bestaand adres blijft werken met de laatst gebouwde pagina. Een adres dat niet bestaat geeft dan 500 in plaats van 404: een fout uit `"use cache"` stopt het bouwen van een nieuwe pagina, ook als de aanroeper hem opvangt (zie `src/lib/server/bewaren.ts`).
6. **Zonder JavaScript** is een 404 pagina leeg; het antwoord is wel 404. Dat doet Next zelf bij `notFound()`.

## Voor je stopt

```bash
npm run lint && npx next typegen && npm run typecheck && npm test
IMAGES_UNOPTIMIZED=1 npm run build && npm run test:e2e   # start zelf de gebouwde site op poort 3210, of op E2E_PORT
npm run test:meten                                       # na een wijziging aan zones, meten of koers; bouw daarna opnieuw
npm run test:bouw                                        # bouw zonder winkel; bouw daarna opnieuw
npm run test:qa                                          # echte bestelreis tegen een nagebootste winkel; bouw daarna opnieuw
npm run test:snelheid -- /pagina                         # Lighthouse; zonder pagina alles, dat duurt ruim een uur
```

## Snelheid

De eis van de eigenaar: 100 op alle vier de onderdelen van PageSpeed Insights, mobiel en desktop, op elke openbare pagina. Persoonlijke en functionele pagina's (afrekenen, account, bestelling, betalen) staan bewust op noindex; daar kan SEO geen 100 zijn.

- **Lokaal:** `npm run test:snelheid` bouwt zoals Vercel, meet elke pagina vijf keer en schrijft een tabel. Instellingen staan boven in `scripts/snelheid.mts`. Meet alleen op een rustige computer; het script wacht daar zelf op.
- **Echt:** `PAGESPEED_API_KEY=... npm run test:snelheid-live -- https://adres` doet hetzelfde met PageSpeed Insights. De sleutel is gratis: Google Cloud Console, PageSpeed Insights API aanzetten, API key maken. Google kan een Preview achter de inlog van Vercel niet openen: zet het adres in het Vercel project tijdelijk bij Settings, Deployment Protection, Deployment Protection Exceptions, en haal het er na het meten weer af. Zet nooit een geheime bypass sleutel in een adres dat naar Google gaat. Een Preview draait als demo op noindex, dus SEO is daar geen 100, en de meetscripts van Meta, Google en Hotjar laden er niet: die meet je pas op de echte site.

Wat de site snel houdt, en wat je dus niet per ongeluk weghaalt:

1. **Meetscripts** laden pas bij het eerste teken van de bezoeker, uiterlijk tien seconden na het laden (`naEersteTeken` in `components/Tracking.tsx`). PageView, ViewContent en de rest wachten zolang in een wachtrij.
2. **Geen zod in de browser.** Een client-onderdeel haalt uit `lib/checkout-schema.ts` alleen types; waarden staan in `lib/checkout-regels.ts`. `npm run test:bouw` bewaakt dit.
3. **Later tekenen.** `sectie` en de voet hebben `later-tekenen` (`globals.css`): de browser slaat bij het openen over wat nog niet in beeld is. `Uittekenen` (in `Kader.tsx`) maakt de rest daarna op, één sectie per rustig moment; vanaf dan is alles zoals zonder later-tekenen. Tot dat moment snijdt een sectie af wat er onder of boven uitsteekt, dus een schaduw moet binnen de sectie passen, zoals in `Recensieblok`.
4. **React en Next meteen lezen.** `leesMeteen` in `next.config.ts` zet na de bouw één regel boven de scripts die elke pagina laadt.
5. **Afrekenen en Mijn account** hebben hun eerste scherm al in de vooraf gebouwde pagina: een klein script leest of de mand leeg is, of dat hier eerder is ingelogd, nog voor er iets te zien is. Bij afrekenen is dat het formulier zelf (`laden` in `Afrekenen.tsx`, `KassaLaden` in `Kassa.tsx`): nog niet te bedienen, en de bedragen die van de mand afhangen zijn onzichtbaar (`in-data-laden:invisible`) tot de browser de mand heeft gelezen. Zet je daar een nieuw bedrag bij, geef het dan die klasse. Zou het formulier daarna verspringen (ingelogd, eerder bezorgen gekozen, bestellen dicht), dan staat er eerst "Even geduld". `tests/e2e/afrekenen-eerste-beeld.spec.ts` bewaakt dit.

## Vóór livegang

`npm run test:livegang` zegt wat er nog moet voor de winkel open kan. Hij hoort niet bij de gewone reeks: wat hij nakijkt is geen fout in de code maar iets waar de eigenaar over beslist, en hij mag dus rood zijn zolang de site niet live is. Hij leest alleen de openbare winkel van dat moment (`WOOCOMMERCE_URL`, anders sleepstore.sr) en de instellingen uit de omgeving of `.env.local`. Draai hem vóór livegang met de instellingen van productie. Hij kijkt of:

- het kussen uit de hero van de homepage op voorraad is. Is het dat niet, dan is er niets mis: de homepage toont dan zelf de neutrale tekst (zie hieronder);
- de vier hoofdkussens kosten wat in de ontwerpoverdracht staat: $85, $58, $48 en $48;
- het privacybeleid nieuwer is dan de tekst van 26 juli 2024, en de algemene voorwaarden een datum hebben;
- de demo uit staat, zoekmachines de site mogen opnemen, echt bestellen aan staat en de sleutels van de winkel zijn ingevuld.

Zet op de dag van livegang zelf `PRIVACY_BIJGEWERKT` in `src/content/privacybeleid.ts` op die datum: het is de dag waarop de tekst op de site komt. Nu staat er 2 januari 2027, en het script ziet dat als goed.

Zolang bestellen dicht is (`LIVE_CHECKOUT_ENABLED` niet `true`, of geen koers of betaalscherm in de winkel) toont `/afrekenen` het besteloverzicht met WhatsApp en telefoon, en geen formulier.

## De hero van de homepage

Twee teksten, allebei in `src/lib/view/home.ts`; `heroVoor(opVoorraad)` kiest. "Onze favoriet is terug" staat er alleen als het Memory Foam Pillow op voorraad is volgens de catalogus (dezelfde bron als de kaart en de productpagina) én de winkel dat zelf bevestigt (`src/lib/server/hero.ts`). Nalevering, uitverkocht, onbekend of een winkel die niet antwoordt: de neutrale tekst. De homepage blijft vooraf gebouwd: de server kijkt hooguit eens per vijf minuten, en meteen na het signaal van de webhook. In de demo telt de momentopname; de andere toestand staat op `/ontwikkel/hero`.
