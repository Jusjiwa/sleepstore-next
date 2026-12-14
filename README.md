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

Nieuw product toevoegen: zet het WooCommerce product ID in de juiste familie in `structure.ts` en deploy.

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
