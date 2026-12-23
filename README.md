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
| WordPress plugin voor accounts | `wordpress-plugin/sleepstore-core` |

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

### Nog niet gedaan

- De extra's van de zes december pagina's zijn niet overgezet: de lagenuitleg met hotspots, de video's, de maathulp,
  de lakenset als extra bij de dekbedset, de pre-order balk en Lead Mode. Die producten gebruiken nu de algemene
  productpagina met de teksten uit WooCommerce.
- Meta Pixel, Conversions API, Google Analytics en Hotjar van december zijn niet overgezet.
- Teksten in `structure.ts` (ondertitels en kernpunten) en de veelgestelde vragen per categorie zijn een eerste opzet
  en moeten door de eigenaar worden nagelopen. De categorieën Oplegmatrassen en Bad en beauty zijn nieuw.
- Kleuren van de rondjes zijn met de hand gekozen, niet gemeten op de foto's.
- Productteksten in WooCommerce bevatten nog liggende streepjes binnen woorden; die staan in de winkel zelf.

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

1. Plugin `wordpress-plugin/sleepstore-core` op staging installeren, `SLEEPSTORE_CORE_SECRET` in `wp-config.php` en in de hosting.
2. WooCommerce sleutels, verzendzone en methode voor Paramaribo, webhook `product.*` naar `/api/woocommerce/webhook`.
3. `DEMO_MODE=false`, testorder op staging, mails en factuur controleren.
4. Pas daarna `LIVE_CHECKOUT_ENABLED=true` en `NEXT_PUBLIC_ALLOW_INDEXING=true`.

## Afspraken

- Geen liggend streepje in teksten op de site.
- Geheimen alleen in server variabelen; de repo is publiek.
- Ordermeta van deze site begint met `_ssh_` (kassa `_sspos_`, december `_ssd_`).
