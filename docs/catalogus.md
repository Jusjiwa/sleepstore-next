# De catalogus van de site

WooCommerce bepaalt welke producten er zijn, wat ze kosten, hoeveel er is en welke foto's erbij horen. De site bepaalt hoe het heet, wat bij elkaar hoort, in welke volgorde het staat en welke teksten erbij horen. Alles hieronder is puur en zonder netwerk, behalve `winkel()`.

## Waar staat wat

| Map of bestand | Inhoud |
| --- | --- |
| `src/config/structure.ts` | Producten, volledige namen, kleuren, bundeling, slugs. `SIERKUSSENS` staat apart omdat die nog niet in WooCommerce staan |
| `src/config/categorieen.ts` | Categorieën, groepen van het megamenu, kleuren voor het filter op Hoeslakens |
| `src/config/beelden.ts` | Eigen foto's per product, en welke winkelfoto bij welke kleur hoort |
| `src/config/doorverwijzingen.ts` | Oude adressen van sleepstore.sr, en adressen waarvoor nog een besluit nodig is |
| `src/lib/catalog/winkel.ts` | Het model en alle leesfuncties |
| `src/lib/catalog/aanbevelingen.ts` | "Past hier goed bij" in de winkelmand |
| `src/lib/catalog/fotos.ts` | Foto's overslaan, geen dubbele, adres van de winkel |
| `src/lib/money.ts` | Koers, omrekenen en het bedrag per plek |
| `src/content/` | Alle teksten: producten, categorieën, vragen, voorwaarden, contact, uitverkocht |
| `src/lib/seo/` | Titel, omschrijving, vast adres, sitemap en gestructureerde data |

`winkel.ts` en `content/` lees je op de server. Geef aan een client component alleen de velden door die hij nodig heeft; `winkel.ts` zelf hoort niet in de browser (het leest de maten van alle foto's).

## Lezen

```ts
import { winkel } from "@/lib/catalog"; // alleen op de server
import { kaartenIn, productpagina } from "@/lib/catalog/winkel";

const w = await winkel(); // in de demo ook ontwerpgegevens, in productie nooit
```

| Functie | Geeft |
| --- | --- |
| `kaartenIn(w, "hoeslakens")` | De kaarten van een categorie in de volgorde van Paper, uitverkocht achteraan |
| `kaartVanSlug(w, slug)` | Eén kaart, voor sliders met een vaste keuze. `null` als het product weg is |
| `productpagina(w, slug, kleur?)` | `{ soort: "pagina", product, kleur, titel, canoniek }`, `{ soort: "doorverwijzing", naar }` of `null` (404) |
| `paginaSlugs(w)` | Slugs voor `generateStaticParams`. Met `{ ontwerp: true }` ook de ontwerpgegevens |
| `vooraankleur(p)` | De kleur die bij het openen gekozen is: de eerste op voorraad |
| `variantenVanKleur(p, kleur)` | De varianten die bij een kleur horen |
| `standaardVariant(p, kleur)` | De gekozen variant bij het openen. `null` bij hoeslakens: de klant kiest eerst zelf een maat |
| `laagstePrijs(p, kleur?)` | Laagste prijs die nu echt te bestellen is, in dollarcenten |
| `voorraadVanProduct(p, kleur?)` | `op-voorraad`, `bijna-uitverkocht`, `uitverkocht` of `nalevering` |
| `variantHref(p, v)`, `variantUitAdres(p, vraag, kleur?)` | Het adres van een keuze (`?kleur=paars&maat=160-180x200`) en terug |
| `naarMandregel(p, v, aantal)` | De regel voor de winkelmand. `null` als de variant niet te bestellen is |
| `mandregel(p, kleur?)` | Dezelfde regel, maar alleen als er niets te kiezen valt. Dan kan het mandje op de kaart direct toevoegen |
| `staffel(p)` | De aantalvakjes bij kussens met de echte besparing. Leeg bij het Hotel Verenkussen |
| `keuzeTekst(v)`, `naamMetKleur(p, kleur)` | "Paars, 160/180 × 200 cm" en "Sierkussen Groen" |
| `aanbevelingen(w, mand, 3)` | Hooguit drie kaartjes. `variant` is `null` als de klant eerst een maat kiest uit `varianten` |
| `aanbevelingRegel(w, a, variant?)` | De regel voor de winkelmand bij zo'n kaartje |

`variant.over` is het aantal dat er nog is. De winkel geeft dat alleen vrij bij weinig voorraad; anders is het `null` en toon je geen getal.

### Bedragen

| Functie | Plek | Voorbeeld |
| --- | --- | --- |
| `bedragKaart(cents)` | Kaart en slider | `3.471` |
| `bedragProduct(cents)` | Productpagina | `{ srd: "3.471", usd: "$89" }` |
| `bedragMand(cents)` | Winkelmand, afrekenen, lopende tekst | `SRD 3.471 ($89)` |
| `bespaarTekst(cents, procent)` | Aantalvakje | `Bespaar SRD 468 (10%)` |
| `totaal(regels, bezorgkosten)` | Totaal | eerst dollars optellen, dan één keer omrekenen |

De koers staat op één plek: `RATES` in `money.ts` (39 SRD), en `setRates()` zet de koers van de winkel. EUR gebruikt de site alleen als terugval in de demo.

### Teksten

| Uit `src/content` | Inhoud |
| --- | --- |
| `PRODUCTTEKSTEN[p.sleutel]` | Drie punten met Lucide icoon, specificaties, geschikt voor, onderhoud, verhaal, kenmerken, film, cijfers, vergelijking, `bekijkOok`. `bron: "eigen"` is nog niet door de eigenaar gezien |
| `blokfoto(blok.beeld, p, kleur)` | De foto bij een verhaalblok. `null`: toon het blok zonder foto |
| `KUSSENKAARTEN`, `LAKENSET_KEUZEHULP` | De vergelijking op Hoofdkussens en de keuzehulp op Lakensets |
| `CATEGORIETEKSTEN[slug]` | Kop, regel, vragen en tekstblok. `null` bij categorieën buiten het ontwerp |
| `vragenBijProduct`, `vragenBijCategorie`, `homepageVragen`, `vragenpagina` | Vragen. Geef `{ kostenUsdCents, koers }` mee als je het bezorgbedrag uit de winkel weet |
| `voorwaarden()`, `contact.ts`, `uitverkocht.ts` | Voorwaarden, contactgegevens en de teksten rond voorraad |

Het blok met punten op de foto staat in `src/config/extras.ts` en `src/config/hotspots/`.

### Google

```tsx
// generateMetadata
return metadataVan(productSeo(pagina), pagina.kleur?.beeld);

// in de pagina, op de server
<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdTekst(...productBlokken(pagina)) }} />
```

`homepageBlokken()` op de homepage, `contactBlokken()` op de contactpagina, `kruimelpad(kruimelsVoorPagina(naam, pad))` op de rest. Gebruik voor het zichtbare kruimelpad dezelfde `kruimelsVoor…` lijst. Nooit sterren of vragen in de gestructureerde data. Ruilen en bezorgen staan één keer bij de winkel, zoals Google het aanraadt.

Gecontroleerd op 2 januari 2027: [varianten](https://developers.google.com/search/docs/appearance/structured-data/product-variants), [product](https://developers.google.com/search/docs/appearance/structured-data/merchant-listing), [winkel](https://developers.google.com/search/docs/appearance/structured-data/local-business), [ruilen](https://developers.google.com/search/docs/appearance/structured-data/return-policy), [bezorgen](https://developers.google.com/search/docs/appearance/structured-data/shipping-policy), [organisatie](https://developers.google.com/search/docs/appearance/structured-data/organization), [kruimelpad](https://developers.google.com/search/docs/appearance/structured-data/breadcrumb), [naam van de site](https://developers.google.com/search/docs/appearance/site-names).

## src/lib/view aansluiten

| Nu in `src/lib/view` | Wordt |
| --- | --- |
| `producten.ts`: `hoofdkussens()`, `lakensets()`, `sierkussens()` | `kaartenIn(await winkel(), "hoofdkussens")` en zo verder. `WinkelKaart` is een `CardProduct`, met `maten` voor "Kies je maat" (naam, prijs, voorraad en id's per maat) als de maat het enige is wat nog te kiezen valt. Voor het filter op maat is er `filtermaten`. De korte regel op de homepage en in het menu is `KUSSENKAARTEN[k.sleutel].kort` |
| `producten.ts`: `naarKaart`, `mandregel`, `laagstePrijs`, `teKoop` | Vervallen. Te koop: `kaart.voorraad !== "uitverkocht"` |
| `menu.ts`: vaste product ID's | `kaartVanSlug(w, slug)` met `MENUGROEPEN` en `CATEGORIEEN` |
| `beelden.ts`: `TEGELS` van producten | `EIGEN_BEELDEN[slug]`, of gewoon `kaart.beeld` |
| `bedrag.ts` | `bedragKaart(cents)` |
| `vragen.ts`: `HOMEPAGE_VRAGEN` | `homepageVragen({ kostenUsdCents, koers })`. `vragenVoor` blijft |
| `links.ts` | Blijft |

Toon bij `status: "notConfigured"` in de demo dat het ontwerpgegevens zijn.

Verder nodig, buiten de catalogus:

- `next.config.ts`: `redirects: async () => DOORVERWIJZINGEN`. Zet dit aan samen met de nieuwe productpagina, want de oude leest `?kleur=` niet.
- `next.config.ts`: laat `images.remotePatterns` het adres in `WOOCOMMERCE_URL` volgen.
- `app/sitemap.ts`: `sitemapPaden(await winkel())`.
- Core geeft met `GET /stock` elke minuut `inStock` en `low` zonder aantal. Leg dat in de browser over de voorraad heen: `inStock: false` is `uitverkocht`, `low: true` is `bijna-uitverkocht`.
- Aanbevelingen reken je op de server uit. `from` en `to` zijn de product ID's voor het meten.

## Iets toevoegen

- **Product:** zet het ID en de slug uit WooCommerce bij de juiste familie in `structure.ts`, draai `npm run snapshot` en daarna `node scripts/foto-maten.mts`. De tests vertellen wat er nog mist.
- **Sierkussens:** maak ze eerst aan in WooCommerce met de keuze Vulling (Holle vezel, Donszacht). Vul daarna per kleur het ID en de slug in bij `SIERKUSSENS`. Prijs en voorraad komen dan uit de winkel.
- **Korting per aantal bij kussens:** zet de prijs van de bundel in WooCommerce. De site rekent alleen uit hoeveel het scheelt.
- **Foto niet tonen:** zet de bestandsnaam in `OVERSLAAN` in `fotos.ts`.

## Nog niet ingesteld

De acht sierkussens (Terracotta, Groen, Olijf, Blauw, Lichtgrijs, Grijs Jacquard, Blauw Jacquard, Crème Jacquard), elk met twee vullingen. Naam, slug en prijs ($35 en $42) komen uit het ontwerp. In productie zijn ze onzichtbaar.
