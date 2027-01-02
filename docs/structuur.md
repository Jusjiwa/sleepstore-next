# Hoe de site in elkaar zit, en wat in ronde 3 van wie is

Voor de drie agents die de pagina's bouwen: **A** categorie, product en zoeken, **B** winkelmand, afrekenen, betaalscherm en betalerpagina, **C** Mijn account.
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
- **`/betalen/[id]`:** zet `page.tsx` naast de map `[[...rest]]`; de gewone route wint. Kop, voet en `<main>` komen uit de layout.
- **Nooit** `<Tracking>`, `ViewContent`, `meta-client` of `ga-client` in `(prive)` of `(kaal)`, en nooit een sleutel in een adres in `(winkel)`.
- Letters, `globals.css`, `<html>` en `<body>` staan één keer, in `src/components/layout/Document.tsx`. Header, footer, `<main id="inhoud">` en de winkelmand staan in `Kader.tsx`. Een pagina zet dus zelf geen `<main>`.

`tests/e2e/zones.spec.ts` bewaakt dit. In de demo zijn de ID's van de meetscripts altijd leeg, dus daar bewijst hij alleen dat het stil blijft. `npm run test:meten` bouwt buiten de demo met nep ID's en een nepwinkel op de eigen computer, en laat zien dat de scripts in `(winkel)` wel laden en daarbuiten niet. Bouw daarna opnieuw: er staat dan een bouw buiten de demo in `.next`.

## Hoe een pagina aan gegevens komt

| Wat | Waarvandaan |
|---|---|
| Producten, prijzen, voorraad | `const w = await winkel()` uit `@/lib/catalog`, daarna de functies uit `@/lib/catalog/winkel`: `kaartenIn`, `kaartVanSlug`, `productpagina`, `paginaSlugs`, `laagstePrijs`, `voorraadVanProduct`, `staffel`, `naarMandregel`, `variantHref`, `variantUitAdres` |
| Kaart in beeld | `kaartenIn` geeft een `CardProduct` (`@/lib/view/types`) en past zo in `Winkelkaart`, `Raster` en `Productblok` |
| Bedragen | `@/lib/money`: `bedragKaart`, `bedragProduct`, `bedragMand`, `bedragDelen`, `bespaarTekst`, `totaal`. Nergens zelf omrekenen of afronden |
| Teksten | `@/content`: `PRODUCTTEKSTEN[p.sleutel]`, `CATEGORIETEKSTEN[slug]`, `KUSSENKAARTEN`, `LAKENSET_KEUZEHULP`, `vragenBijProduct`, `vragenBijCategorie`, `homepageVragen`, `vragenpagina`, `voorwaarden`, `CONTACTRIJEN`, `HULPBLOK`, `seintje`, `VOORRAADTEKST` |
| Titel, omschrijving, vast adres | `@/lib/seo`: `metadataVan(PAGINAS.contact)`, `metadataVan(categorieSeo(slug))`, `metadataVan(productSeo(pagina), beeld)` |
| Gestructureerde data | `<JsonLd blokken={…} />` uit `@/components/JsonLd`, met `productBlokken(pagina)` of `kruimelpad(kruimelsVoorPagina(naam, pad))`. Zelfde kruimels als in beeld. Nooit sterren, recensies of vragen |
| Menu en productrijen | `menuPunten()` en `productrijen()` uit `@/lib/view` |
| Zoeken | `zoekKaarten(vraag)`, `zoekCategorieen()` en `zoekbron()` uit `@/lib/view/zoekbron`. De regels staan alleen in `@/lib/view/zoek` |
| Afrekenen | `checkoutInfo()` uit `@/lib/server/checkout`, `POST /api/checkout` |
| Betalen | `getPaymentPage(id, vraag)` en `getPayerPage(id, vraag)` uit `@/lib/server/payment` |
| Account | `getMe`, `getOrders`, `getOrder`, `getMyPoints`, `redeemMyPoints`, `updateMe`, `payHref` uit `@/lib/server/account`, inloggen via `POST /api/account/login` |
| Seintje, zoekterm, aanbeveling | `POST /api/stock-alert`, `/api/search-log`, `/api/reco-log` |
| Vaste adressen | `LINKS` uit `@/lib/view/links` |
| Telefoon, adres, WhatsApp | `SITE` en `whatsappHelpUrl()` uit `@/config/site` |

- `winkel.ts` en `lib/server` zijn alleen voor de server. Geef aan een client onderdeel alleen de velden die het gebruikt; alles wat je meegeeft staat in de HTML (voorbeeld: `components/blokken/Mandje.tsx`).
- Producten zonder WooCommerce ID (`status: "notConfigured"`, nu de sierkussens) krijg je alleen in de demo en op een preview. Toon daar het label "Voorbeeld" (`OntwerpLabel` uit `Mandje.tsx`). Bij `VERCEL_ENV=production` zitten ze niet in `winkel()`, en dus ook niet in menu, zoeken of sitemap.
- Lees op een pagina uit de winkel nooit de sessie buiten een `<Suspense>`: dan kan de pagina niet meer vooraf klaarstaan.

## Wie waar werkt in ronde 3

| | A | B | C |
|---|---|---|---|
| Routes | `(winkel)/[category]`, `(winkel)/product`, `(winkel)/zoeken` | `(winkel)/afrekenen`, `(prive)/bestelling`, `(kaal)/betalen` | `(prive)/account` |
| Onderdelen | `components/product`, `categorie`, `zoeken`, `shop` | `components/mand`, `cart`, `afrekenen`, `betalen` | `components/account` |
| Rekenregels | `lib/view/koop.ts`, `filter.ts`, `zoek.ts`, `zoekbron.ts`, `config/extras.ts`, `config/hotspots` | `lib/view/afrekenen.ts`, `munt.ts`, `bewijs.ts`, `toegevoegd.ts`, `lib/cart.ts`, `lib/cart-store.ts` | geen |
| Voorbeelden | `/ontwikkel/product`, `/ontwikkel/categorie` | `/ontwikkel/winkelmand`, `/ontwikkel/afrekenen` | `/ontwikkel/account` |
| E2e | `product`, `categorie`, `zoeken` | `winkelmand`, `betalen` | `account` |

### Alleen wijzigen als je het meldt

Deze bestanden gebruikt iedereen. Heb je er iets in nodig, zet het in je rapport; kan het echt niet wachten, houd het dan bij één regel en meld het.

- `layout.tsx` en `not-found.tsx` van de drie zones, `src/components/layout`, `src/app/globals.css`, `next.config.ts`, `robots.ts`, `sitemap.ts`
- `src/lib/view/types.ts`, `src/lib/view/links.ts`, `menu.ts`, `producten.ts`, `home.ts`, `beelden.ts`, `voorbeelden.ts`
- `src/lib/catalog`, `src/lib/money.ts`, `src/lib/seo`, `src/content`, `src/config` (behalve `extras.ts`), `src/lib/phone.ts`
- `src/components/ui`, `src/components/blokken`, `src/components/paginas`, `Icons.tsx`, `Heading.tsx`, `JsonLd.tsx`, `Tracking.tsx`, `lib/meten.ts`, `meta-client.ts`, `ga-client.ts`
- `src/lib/server`, `src/app/api`, `wordpress-plugin`, `tests/e2e/basis.spec.ts`, `zones.spec.ts` en `seo.spec.ts`

Nooit: `docs/contracts` (dat is de afspraak met de plugin).

## Oude bestanden: vervangen en daarna weggooien

Controleer vóór het weggooien met `grep` dat niemand het bestand nog gebruikt.

**A**

- `src/components/shop/`: alles behalve `HotspotExplainer.tsx` (blijft, `/ontwikkel/product` gebruikt hem al) en `Breadcrumb.tsx` (ook van C, zie onder). Dus `BoughtTogether`, `CategoryGrid`, `CategoryView`, `ColorLinks`, `FamilyCard`, `Gallery`, `HelpBox`, `Price`, `ProductPurchase`, `SizeGuide`, `Slider`, `sections`. Let op: `components/ui/Slider.tsx` is de nieuwe en blijft.
- `src/components/StoreReviews.tsx` en `src/components/SelectField.tsx`. `src/components/Support.tsx` blijft (`components/product/onder.tsx` gebruikt de foto); alleen `SPEECH_BUBBLE` vervalt.
- `src/config/guides.ts`, `src/lib/catalog/card.ts`, en in `src/lib/catalog/index.ts` de oude functies `familyViews`, `familyView`, `productPage` en `allProductSlugs`.
- In `src/config/extras.ts` de velden `preorder`, `Preorder` en `EXPECTED`. De oude productpagina toont er een balk "Al 78% van de voorraad gereserveerd" mee; die mag niet mee naar de nieuwe.
- In `src/lib/view/links.ts`: `NOG_TE_BOUWEN` en de regel voor `/product/sierkussen-` zodra die pagina's er zijn.
- In `src/config/doorverwijzingen.ts`: `AAN` op `true` zodra de productpagina `?kleur=` leest (`variantUitAdres`). Zie ook bekende punten, 5.

**B**

- `src/components/PaymentScreen.tsx`, `src/components/cart/CheckoutForm.tsx`, `src/components/cart/CartLines.tsx`, `src/lib/deadline.ts`.
- `SITE.paymentWindowHours` en `whatsappProofUrl` in `src/config/site.ts` (`/ontwikkel/afrekenen` gebruikt de laatste nog).
- `getOrderSummary` in `src/lib/server/order-view.ts` valt onder de server: meld dat hij weg kan.
- `tests/e2e/zones.spec.ts`, "ook niet via het afrekenen": vult nu het oude formulier in. Pas de velden aan op het nieuwe en laat de controle staan.

**C**

- `src/components/account/AccountShell.tsx`, `src/components/account/AccountForms.tsx`, `src/app/(prive)/account/actions.ts`.
- `/account/registreren` en `/account/wachtwoord`: inloggen gaat met een code, dus deze adressen vervallen. `tests/e2e/zones.spec.ts` klikt op "Maak er een aan" om te zien dat het binnen de zone snel blijft: kies daar een andere link.

**Van meer dan één agent.** Wie als laatste klaar is gooit het weg; anders doet de Overseer het bij het samenvoegen.

| Bestand | Nog gebruikt door |
|---|---|
| `components/Field.tsx` | `SizeGuide` (A), `CheckoutForm` (B), `AccountForms` (C), `PhoneField` |
| `components/PhoneField.tsx` | `CheckoutForm` (B), `AccountForms` (C). `DIAL_CODES` en `fullPhone` blijven nodig in `ui/TelefoonVeld` en `afrekenen/Afrekenen` |
| `components/shop/Breadcrumb.tsx` | productpagina en `CategoryView` (A), `AccountShell` (C). Nieuw: `ui/Kruimelregel` |
| `globals.css`: `shell`, `--container-shell`, `--color-warn`, oude curves | alle oude schermen |

## Bekende punten

1. **De bouw stopt als de winkel niet antwoordt.** `getShopRates`, `getReviews` en `getStock` (`src/lib/server/modules.ts`) gooien een fout binnen `"use cache"`. Buiten de demo breekt Next dan de hele `next build` af op `/afrekenen`, ook al vangt de functie de fout daarna op. Gebruik ze in ronde 3 niet op een vooraf gebouwde pagina tot dit in de server is opgelost.
2. **Koers en bezorgkosten staan nog vast** op 39 SRD en $10. De functies in `money.ts` en `content` nemen een koers aan; aansluiten kan na punt 1.
3. **Kiezen vóór de pagina wakker is.** Kiest iemand een maat in een gewoon keuzeveld (`<select>`) voordat React draait, dan staat de keuze in beeld maar weet de pagina het niet. Het gaat om `KeuzeVeld` in `components/ui/Velden.tsx`, op een trage telefoon. Voor A op de productpagina: lees bij het starten de stand van het veld terug.
4. **Twee keer dezelfde regel.** `puntenInzet` en `puntenKorting` (`lib/view/afrekenen.ts`) rekenen met vaste getallen; `maxPoints` en `pointsDiscountCents` (`lib/checkout-schema.ts`) met wat de winkel zegt. De tweede zijn leidend, B haalt de eerste weg. Zo ook `MAX_BEWIJS` en `BEWIJS_SOORTEN` naast `PROOF_MAX_BYTES` en `PROOF_ACCEPT`. Voor A: `KoopProduct` (`components/product/Koopdeel.tsx`) moet uit `WinkelProduct` komen; zet dat omzetten op één plek en gebruik `naarMandregel` en `staffel` uit de catalogus in plaats van `mandregel` en `besparing` uit `lib/view/koop.ts`.
5. **Doorverwijzingen naar een soort.** Vier oude categorieën gaan naar `/hoeslakens/jersey`, `percale`, `satijn` en `waterdicht`. Die pagina's staan niet in de sitemap. Blijven ze niet bestaan, laat ze dan naar `/hoeslakens` gaan.
6. **Aanbevelingen in de winkelmand.** `LazyCart` kan `aanraders` en `ingelogd` aan, maar de layout weet niet wat er in de mand ligt. `aanbevelingen()` rekent op de server: maak er een route voor, zoals `(winkel)/zoeken/bron/route.ts`, en laat `MandVenster` hem ophalen bij het openen. Dan hoeft de layout niet te veranderen. Voor B.
7. **Na het bestellen laadt de pagina helemaal opnieuw.** `trackOrderSubmitted` gaat vlak daarvoor weg. Is het script van de Pixel dan nog niet geladen, dan gaat die melding verloren. Voor B.
8. **Aanmelden verklapt of een mailadres bestaat** in het oude `account/actions.ts`. De nieuwe route doet dat niet. Voor C.
9. **`/privacybeleid` bestaat nog niet.** De link in de voorwaarden staat daarom uit (`src/content/voorwaarden.ts`).
10. **Zonder JavaScript** is een 404 pagina leeg; het antwoord is wel 404. Dat doet Next zelf bij `notFound()`.

## Voor je stopt

```bash
npm run lint && npx next typegen && npm run typecheck && npm test
IMAGES_UNOPTIMIZED=1 npm run build && npm run test:e2e   # start zelf de gebouwde site op poort 3210
npm run test:meten                                       # alleen na een wijziging aan zones of meten; bouw daarna opnieuw
```
