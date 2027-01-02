# SleepStore hoofdsite (sleepstore.sr, headless)

Next.js (App Router) met Tailwind als voorkant, WooCommerce op Cloudways als winkel. Geen CMS en geen eigen database:
de winkelindeling staat in de code, productgegevens komen uit WooCommerce.

Lees eerst [docs/structuur.md](docs/structuur.md): de drie zones, waar een pagina zijn gegevens vandaan haalt en welke oude bestanden nog weg moeten.

## Waar staat wat

| Wat | Waar |
|---|---|
| Zones: winkel, prive (account en betaalscherm) en kaal (betalen door iemand anders) | `src/app/(winkel)`, `src/app/(prive)`, `src/app/(kaal)` |
| Producten, prijzen, kleuren, teksten, SEO | [docs/catalogus.md](docs/catalogus.md) |
| Afrekenen, betalen, inloggen, punten | [docs/server-api.md](docs/server-api.md), afspraken met de plugin in `docs/contracts` |
| Schermonderdelen, te bekijken op `/ontwikkel` (alleen in de demo) | [docs/onderdelen.md](docs/onderdelen.md) |
| Welke WooCommerce producten bij elkaar horen | `src/config/structure.ts` |
| Bedrijfs- en betaalgegevens | `src/config/site.ts` |
| Productgegevens ophalen (REST v3, gecachet, ververst door webhook) | `src/lib/catalog/source.ts` |
| Productgegevens zonder sleutels (demo) | `src/data/catalog-snapshot.json`, verversen met `npm run snapshot` |
| Oude adressen van sleepstore.sr | `src/config/doorverwijzingen.ts` (staat nog uit) |
| Meta Pixel, Google Analytics en Hotjar | `src/components/Tracking.tsx`, `src/lib/flags.ts`, `src/lib/meten.ts` |
| WordPress plugin SleepStore Core | `wordpress-plugin/sleepstore-core`, met eigen README |

## Stand van 2 januari 2027

- Homepage, contact, veelgestelde vragen, voorwaarden, recensies, zoeken, menu en footer hebben het nieuwe ontwerp en lezen de echte catalogus.
- Categorie, product, afrekenen, betaalscherm en Mijn account draaien nog op de oude schermen. De nieuwe onderdelen staan klaar op `/ontwikkel`; docs/structuur.md zegt wat waardoor wordt vervangen.
- De pagina voor iemand anders die betaalt (`/betalen/…`) is nog leeg en geeft een 404.
- Bestellen staat in demo: alles is te proberen, er wordt geen echte bestelling geplaatst.
- Nog niet gedaan: betaalde Purchase naar Meta via de server, de pagina `/privacybeleid`, en de koers en bezorgkosten uit de winkel (nu vast op 39 SRD en $10).

Er gaat nooit HTML uit WordPress rechtstreeks een pagina in; alles wordt platte tekst.

## Adressen

- `/[categorie]` en `/[categorie]/[soort]` (bijvoorbeeld `/hoeslakens/jersey`)
- `/product/[slug]`: dezelfde slug als in WooCommerce, zodat bestaande Google posities blijven
- `/zoeken`, `/afrekenen`, `/bestelling/[id]?key=`, `/betalen/[id]?code=`, `/account`, `/ontwikkel` (niet geïndexeerd)

## Lokaal

```bash
npm ci
cp .env.example .env.local
npm run dev        # http://localhost:3000
npm test           # vitest
npm run lint
npm run build
IMAGES_UNOPTIMIZED=1 npm run build && npm run test:e2e   # controles in een echte browser
npm run test:meten # meetscripts alleen in de winkel; laat een bouw buiten de demo achter
npm run snapshot   # momentopname van de producten verversen
```

Zonder WooCommerce sleutels draait alles in demo: echte producten en prijzen uit de momentopname (de hoofdkussens met de afgesproken prijzen uit `src/config/demoprijzen.ts`), geen echte orders.

## Live zetten (volgorde)

1. Plugin `wordpress-plugin/sleepstore-core` op staging installeren, `SLEEPSTORE_CORE_SECRET` in `wp-config.php` en in de hosting. Zonder deze plugin neemt de site geen echte bestellingen aan: hij voorkomt dubbele. WhatsApp aanzetten staat in de README van de plugin.
2. WooCommerce sleutels, verzendzone en methode voor Paramaribo, webhook `product.*` naar `/api/woocommerce/webhook`.
3. `DEMO_MODE=false`, testorder op staging, mails en factuur controleren.
4. Pas daarna `LIVE_CHECKOUT_ENABLED=true` en `NEXT_PUBLIC_ALLOW_INDEXING=true`.

## Afspraken

- Geen liggend streepje in teksten op de site.
- Geheimen alleen in server variabelen; de repo is publiek.
- Ordermeta van deze site begint met `_ssh_` (kassa `_sspos_`, december `_ssd_`).
