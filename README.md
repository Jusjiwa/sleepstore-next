# SleepStore hoofdsite (sleepstore.sr, headless)

Next.js (App Router) met Tailwind als voorkant, WooCommerce op Cloudways als winkel. Geen CMS en geen eigen database:
de winkelindeling staat in de code, productgegevens komen uit WooCommerce.

## Waar staat wat

| Wat | Waar |
|---|---|
| Categorieën, soorten en welke Woo producten bij elkaar horen (kleuren) | `src/config/structure.ts` |
| Bedrijfs- en betaalgegevens | `src/config/site.ts` |
| Productgegevens ophalen (REST v3, gecachet, ververst door webhook) | `src/lib/catalog/source.ts` |
| Productgegevens zonder sleutels (demo) | `src/data/catalog-snapshot.json` |
| Afrekenen (server) | `src/lib/server/checkout.ts`, `src/app/api/checkout/route.ts` |
| Betaalpagina | `src/app/bestelling/[id]`, `src/components/PaymentScreen.tsx` |
| Mijn account | `src/app/account`, `src/lib/server/account.ts`, `src/lib/server/session.ts` |
| Inloggen met een code (WhatsApp of mail) | `src/lib/server/login.ts`, `src/app/api/account/login` |
| WordPress plugin SleepStore Core | `wordpress-plugin/sleepstore-core`, met eigen README |

| Productteksten uit WooCommerce omzetten naar verhaalblokken, uitklappers en specificaties | `src/lib/catalog/content.ts` |
| Secties van de productpagina (verhaal, winkel, veelgestelde vragen) | `src/components/shop/sections.tsx` |
| Filters op de categoriepagina (kleur, maat, voorraad, sorteren) | `src/components/shop/CategoryGrid.tsx`, `src/lib/catalog/card.ts` |
| Momentopname verversen | `npm run snapshot` (`scripts/catalog-snapshot.mts`) |

Nieuw product toevoegen: zet het WooCommerce product ID in de juiste familie in `structure.ts`, draai `npm run snapshot` en deploy.

## Stand van 23 december 2026: eerste ruwe versie met het hele assortiment

De site is een kopie van de december site (zelfde stijl, onderdelen, winkelmand, afrekenen en betaalpagina), uitgebreid
tot het hele assortiment van sleepstore.sr: 57 WooCommerce producten in 31 productfamilies en 9 categorieën.

- **Productpagina** in de opbouw van december: galerij, koopgedeelte, hulpblok, uitklappers, beige verhaalcontainer,
  de winkel, veelgestelde vragen en "Andere klanten bekijken ook". De inhoud komt uit WooCommerce: de lange omschrijving
  wordt het verhaal (koppen, alinea's en foto's), de korte omschrijving en de kenmerken worden de uitklappers.
  Er gaat nooit HTML uit WordPress rechtstreeks de pagina in; alles wordt platte tekst.
- **Categoriepagina** met filters op kleur en maat, "alleen op voorraad" en sorteren op prijs. Alleen React, geen
  bibliotheek. De keuzes staan in het adres (`?kleur=Wit&maat=...`).
- **Homepage** in de opbouw van december, met alle categorieën, veel gekocht en nieuw in de winkel.
- **Productgegevens**: zonder WooCommerce sleutels draait de site op `src/data/catalog-snapshot.json`. Die wordt
  gemaakt uit de openbare winkel API (Store API) van sleepstore.sr, dus zonder sleutels. Met sleutels haalt de site
  de gegevens live op via REST v3 en ververst hij op signaal van de webhook.
- **Foto's** komen rechtstreeks uit de WordPress mediabibliotheek en worden door Next verkleind. De momentopname kiest
  de versie van hooguit 2048 px, omdat sommige originelen tot 12 MB groot zijn.
- **Bestellen** staat in demo: alles is te proberen, er wordt geen echte order geplaatst.
- **Mijn account** staat klaar in de code maar is niet zichtbaar (`NEXT_PUBLIC_ACCOUNTS_ENABLED`). Het heeft de
  plugin SleepStore Core nodig. Er is geen eigen database.

### Tweede ronde, 23 december 2026 (avond)

Voorbeelden van de eigenaar: Cloudpillo (hoofdvoorbeeld voor conversie) en Smulders Textiel (bedwijzer en categoriepagina). Alleen opbouw en patronen zijn overgenomen, nooit hun teksten, merk of foto's.

- **Bedwijzer** bovenaan de homepage (`components/shop/Bedwijzer.tsx`): een bed in lagen, elke laag linkt naar een categorie. Eigen SVG tekening, berekend uit maten, zonder JavaScript in de browser.
- **Rij met pijltjes** (`components/shop/Slider.tsx`): scroll snap van de browser plus twee knoppen. Gebruikt voor "Onze bestsellers" (gesorteerd op `total_sales` uit WooCommerce), "Nieuw in de winkel" en "Dit vind je misschien ook mooi".
- **Categoriepagina** (`CategoryView.tsx`, `CategoryGrid.tsx`): vak met kop en intro, tegels per soort, filters links op desktop en in een blad op een telefoon (meer keuzes tegelijk), sorteren op best verkocht en nieuw, en onderaan een koopgids (`config/guides.ts`, concepttekst).
- **Productpagina**: aantal als tegels met de prijs erbij, "Vaak samen gekocht" (`BoughtTogether.tsx`), de vaste bestelbalk nu ook op desktop met de drie zekerheden.
- **Uit december overgezet** (`config/extras.ts`, per WooCommerce slug): "kijkje in het kussen" met punten op de foto (`HotspotExplainer.tsx`), eigen video in de galerij, de pre-order balk met het percentage van de eigenaar, en de maathulp (`SizeGuide.tsx`, regels in `lib/size-match.ts`).
- **Meten** (`components/Tracking.tsx`, `lib/meta-client.ts`, `lib/ga-client.ts`): Meta Pixel, Google Analytics en Hotjar met PageView, ViewContent, AddToCart, InitiateCheckout en OrderSubmitted (geen Purchase bij een onbetaalde order). `lib/flags.ts` laat meten alleen toe op productie buiten de demo: op een Vercel preview en lokaal is het altijd uit, ook met ingevulde ID's (getest in `tests/tracking.test.ts`).

Lighthouse mobiel, lokaal gemeten op 23 december: toegankelijkheid en best practices 100 op home, categorie en productpagina's. Prestaties 95 op de homepage en 78 tot 84 op categorie en productpagina's. Die laatste cijfers zijn lokaal te laag: zonder Vercel worden de foto's onverkleind van sleepstore.sr gehaald. Opnieuw meten op een Vercel preview. SEO staat lokaal op 69 omdat de demo bewust op noindex staat.

### Nog niet gedaan

- Geen Vercel preview: de repo is nog niet aan Vercel gekoppeld.
- De Conversions API van Meta (server) en de betaalde Purchase via de webhook zijn nog niet overgezet; nu alleen de browserkant.
- De lakenset als aanvinkbare extra op de dekbedpagina (met maat en kleur) is vervangen door "Vaak samen gekocht" met een link.
- Lead Mode, de meldingen "heeft gereserveerd" en de eigen landingsteksten per kussen uit december.
- Teksten nalezen door de eigenaar: koopgidsen, veelgestelde vragen per categorie, taglines.
- Nieuwe categorieën Oplegmatrassen en Bad en beauty bevestigen. EUR koers in `lib/money.ts` controleren.
- Mijn account staat uit (`NEXT_PUBLIC_ACCOUNTS_ENABLED`); geen database.

## Adressen

- `/[categorie]` en `/[categorie]/[soort]` (bijvoorbeeld `/hoeslakens/jersey`)
- `/product/[slug]`: dezelfde slug als in WooCommerce, zodat bestaande Google posities blijven
- `/zoeken`, `/afrekenen`, `/bestelling/[id]?key=`, `/account` (niet geïndexeerd)

## Lokaal

```bash
npm ci
cp .env.example .env.local
npm run dev        # http://localhost:3000
npm test           # vitest
npm run lint
npm run build
npm run snapshot   # momentopname van de producten verversen
```

Zonder WooCommerce sleutels draait alles in demo: echte producten en prijzen uit de momentopname, geen echte orders.

## Live zetten (volgorde)

1. Plugin `wordpress-plugin/sleepstore-core` op staging installeren, `SLEEPSTORE_CORE_SECRET` in `wp-config.php` en in de hosting. Zonder deze plugin neemt de site geen echte bestellingen aan: hij voorkomt dubbele. WhatsApp aanzetten staat in de README van de plugin.
2. WooCommerce sleutels, verzendzone en methode voor Paramaribo, webhook `product.*` naar `/api/woocommerce/webhook`.
3. `DEMO_MODE=false`, testorder op staging, mails en factuur controleren.
4. Pas daarna `LIVE_CHECKOUT_ENABLED=true` en `NEXT_PUBLIC_ALLOW_INDEXING=true`.

## Afspraken

- Geen liggend streepje in teksten op de site.
- Geheimen alleen in server variabelen; de repo is publiek.
- Ordermeta van deze site begint met `_ssh_` (kassa `_sspos_`, december `_ssd_`).

## Derde ronde, 23 december 2026 (laat)

- Homepage in de opbouw van Cloudpillo, op verzoek van Justin: grote sfeerfoto met tekst en twee banners (kussens, gift vouchers), strook met beoordelingen, rij met de kussens van Dutch Caribbean Bedding, rij met de lakensets per kleur, collecties als hoge fototegels, rij met de overige producten, daarna de bedwijzer, zo bestel je, winkel en vragen.
- De sfeerfoto in de hero is de derde foto van de lakenset Ocean Teal uit WooCommerce. Een eigen brede sfeerfoto is beter; vervang hem in `src/app/page.tsx` (`hero`).
- Ontwerpronde met de awwwards skill, alleen CSS en geen bibliotheek: labels boven koppen (`kicker`), blokken die zacht in beeld komen bij scrollen (`reveal`, alleen in browsers met scroll driven animations en niet bij minder beweging), lagen van de bedwijzer die op hun plek zakken, een zandkleurige band voor ritme, filters op de categoriepagina die blijven staan bij scrollen.
