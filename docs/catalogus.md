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

`winkel.ts` en `content/` lees je op de server. Geef aan een client component alleen de velden door die hij nodig heeft; `winkel.ts` zelf kan niet naar de browser (`server-only`; het leest de maten van alle foto's).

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

De koers staat op één plek in `money.ts`. Op de server zet `winkel()` daar de koers van de winkel neer (`koersVoorWeergave()`); in de demo en op een preview is het `RATES` (39 SRD en 0,92). Client componenten hebben een eigen kopie van `money.ts`, op de server en in de browser. Daarvoor is `<Koers>` uit `src/lib/catalog/Koers.tsx`, om alles heen in `Kader.tsx`. Zonder dat rekenen zij met 39 en server componenten met de winkel.

### Teksten

| Uit `src/content` | Inhoud |
| --- | --- |
| `PRODUCTTEKSTEN[p.sleutel]` | Drie punten met Lucide icoon, specificaties, geschikt voor, onderhoud, verhaal, kenmerken, film, cijfers, vergelijking, `bekijkOok`. `bron: "eigen"` is nog niet door de eigenaar gezien |
| `blokfoto(blok.beeld, p, kleur)` | De foto bij een verhaalblok. `null`: toon het blok zonder foto |
| `KUSSENKAARTEN`, `LAKENSET_KEUZEHULP` | De vergelijking op Hoofdkussens en de keuzehulp op Lakensets |
| `CATEGORIETEKSTEN[slug]` | Kop, regel, vragen en tekstblok. `null` bij categorieën buiten het ontwerp |
| `vragenBijProduct`, `vragenBijCategorie`, `homepageVragen`, `vragenpagina` | Vragen. Geef `await bezorgen()` mee. Zonder bedrag noemt de echte winkel er geen |
| `voorwaarden()`, `contact.ts`, `uitverkocht.ts` | Voorwaarden (ook met `await bezorgen()`), contactgegevens en de teksten rond voorraad |
| `PRIVACYBELEID` | Letterlijk van de huidige sleepstore.sr, versie 26 juli 2024. Noemt nog niet: inloggen met een code via WhatsApp, betaalbewijs uploaden, spaarpunten, Meta Pixel en Conversions API, Google Analytics, Hotjar |

Het blok met punten op de foto staat in `src/config/extras.ts` en `src/config/hotspots/`.

### Google

```tsx
// generateMetadata
return metadataVan(productSeo(pagina), pagina.kleur?.beeld);

// in de pagina, op de server
<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdTekst(...productBlokken(pagina)) }} />
```

`homepageBlokken()` op de homepage, `contactBlokken()` op de contactpagina, `kruimelpad(kruimelsVoorPagina(naam, pad))` op de rest. Gebruik voor het zichtbare kruimelpad dezelfde `kruimelsVoor…` lijst. Nooit sterren of vragen in de gestructureerde data. Ruilen en bezorgen staan één keer bij de winkel, zoals Google het aanraadt. Ruilen is alleen een link naar de voorwaarden. Geef het bezorgbedrag mee: `homepageBlokken(undefined, (await bezorgen()).kostenUsdCents)`; zonder bedrag laat de echte winkel bezorgen weg.

Gecontroleerd op 2 januari 2027: [varianten](https://developers.google.com/search/docs/appearance/structured-data/product-variants), [product](https://developers.google.com/search/docs/appearance/structured-data/merchant-listing), [winkel](https://developers.google.com/search/docs/appearance/structured-data/local-business), [ruilen](https://developers.google.com/search/docs/appearance/structured-data/return-policy), [bezorgen](https://developers.google.com/search/docs/appearance/structured-data/shipping-policy), [organisatie](https://developers.google.com/search/docs/appearance/structured-data/organization), [kruimelpad](https://developers.google.com/search/docs/appearance/structured-data/breadcrumb), [naam van de site](https://developers.google.com/search/docs/appearance/site-names).

## Aangesloten op de schermen

De schermen lezen de catalogus nu zelf; de voorlopige kopieën in `src/lib/view` zijn weg. Hoe een pagina aan gegevens komt, en wat in ronde 3 van wie is, staat in [structuur.md](structuur.md).

`WinkelKaart` is een `CardProduct`. `maten` is gevuld voor het paneel "Kies je maat" als de maat het enige is wat nog te kiezen valt. Voor het filter op maat is er `filtermaten`. De korte regel van een kussen op de homepage en in het menu is `KUSSENKAARTEN[k.sleutel].kort` (via `korteRegel()` in `src/lib/view/producten.ts`).

Nog te doen:

- `AAN` in `src/config/doorverwijzingen.ts` op `true`, samen met de nieuwe productpagina: de oude leest `?kleur=` niet.
- De voorraad van dit moment over de pagina leggen: `GET /api/voorraad` en `voorraadNu()`, zie server-api.md.
- Aanbevelingen reken je op de server uit. `from` en `to` zijn de product ID's voor het meten.
- `<Koers koers={await koersVoorWeergave()}>` om alles heen in `Kader.tsx`, en `await bezorgen()` doorgeven aan de teksten.

## Iets toevoegen

- **Product:** zet het ID en de slug uit WooCommerce bij de juiste familie in `structure.ts`, draai `npm run snapshot` en daarna `node scripts/foto-maten.mts`. De tests vertellen wat er nog mist.
- **Sierkussens:** maak ze eerst aan in WooCommerce met de keuze Vulling (Holle vezel, Donszacht). Vul daarna per kleur het ID en de slug in bij `SIERKUSSENS`. Prijs en voorraad komen dan uit de winkel.
- **Korting per aantal bij kussens:** zet de prijs van de bundel in WooCommerce. De site rekent alleen uit hoeveel het scheelt.
- **Nieuwe foto in WooCommerce:** de echte site toont hem pas als hij in `src/data/foto-maten.json` staat, want er kan het merk van de leverancier op staan. Een preview toont hem wel, en het logboek meldt hem. Draai `npm run snapshot` en `node scripts/foto-maten.mts`, bekijk de foto's die het noemt en commit.
- **Foto niet tonen:** zet de bestandsnaam in `OVERSLAAN` in `fotos.ts`.

## Nog niet ingesteld

De acht sierkussens (Terracotta, Groen, Olijf, Blauw, Lichtgrijs, Grijs Jacquard, Blauw Jacquard, Crème Jacquard), elk met twee vullingen. Naam, slug en prijs ($35 en $42) komen uit het ontwerp. In productie zijn ze onzichtbaar.
