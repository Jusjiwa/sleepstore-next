# Onderdelen van de winkel

Alles waarmee de pagina's in elkaar gezet worden. Elk onderdeel krijgt zijn gegevens via props en haalt zelf niets op, tenzij dat
erbij staat. Elke toestand staat op `/ontwikkel` (alleen in de demo, nooit op de echte winkel):

| Adres | Wat |
|---|---|
| `/ontwikkel` | knoppen, velden, vragen, slider, paneel, blokken van de homepage |
| `/ontwikkel/product` | koopdeel in alle vormen, galerij, seintje, maathulp, alles eronder |
| `/ontwikkel/categorie` | kop, raster, filters, vragen, lege toestand |
| `/ontwikkel/winkelmand` | winkelmand, Kies je maat, Toegevoegd, zoeken |
| `/ontwikkel/afrekenen` | afrekenen, betaalscherm, betaalbewijs, betaler, geannuleerd |
| `/ontwikkel/account` | inloggen, punten, codes, bestellingen, gegevens |

`?` achter een prop: mag weg. (c) achter een naam: client onderdeel, dus functies als props kunnen alleen vanuit een ander client
onderdeel (of als server action). Gedeelde types staan in `src/lib/view/types.ts`.

## Afspraken

- Kleuren, letters en ruimtes: alleen de tokens uit `globals.css`. Letters met `letter-hero|blok|sectie|product|kaart|titel|paneel|stap|prijs|tekst|knop|klein`.
- Breedte: `inhoud` voor tekst en rijen, `vlak` voor gekleurde vlakken en grote foto's, `sectie` voor de ruimte boven een blok.
- Elke `h1` tot `h3` via `Heading`. In een flex rij hoort daar `min-w-0 flex-1` bij.
- Breekpunten: `md` 768, `kop` 1100 (desktop kop en kolommen), `vol` 1400 (volle breedte).
- Bedragen gaan als hele dollarcenten naar binnen. `src/lib/money.ts` maakt er `SRD 3.471 ($89)` van.
- Vaste adressen uit `src/lib/view/links.ts`. Een adres dat nog niet bestaat staat daar in `NOG_TE_BOUWEN`.

## Basis (`src/components/ui`, `src/components/Heading.tsx`)

| Onderdeel | Props |
|---|---|
| `Heading` | `as?: "h1"\|"h2"\|"h3"`, `id?`, `className?`, `lines?: string[]`, `ruim?` (mag meer dan twee regels), `style?`, `children` (alleen tekst) |
| `Knop` / `KnopLink` | `soort?: "bestel"\|"tweede"`, `groot?`, `vol?`, `className?`; Knop ook `bezig?` en alles van `<button>`, KnopLink alles van `<Link>` |
| `TekstLink` | alles van `<Link>` |
| `SluitKnop` | `label?`, `className?`, alles van `<button>` |
| `WhatsAppKnop` | `tekst?`, `href?`, `maat?: "klein"\|"gewoon"\|"groot"`, `vol?`, `bezig?`, `knop?` (props van `<button>`: dan geen link), `className?` |
| `TekstVeld` | `id`, `label`, `fout?`, `goed?`, `hulp?`, `bij?`, alles van `<input>` |
| `KeuzeVeld` | als TekstVeld, plus `opties: {waarde, naam, uit?}[]`, `leeg?` |
| `TelefoonVeld` (c) | als TekstVeld, `label?`, `name?`, `beginNummer?`, `beginCode?`, `onWaarde?(nummer met landcode of leeg)` |
| `CodeVeld` (c) | `id`, `label?`, `waarde`, `onWaarde(code)`, `fout?`, `eerst?`, `autoFocus?` |
| `ZoekVeld` (c) | `id`, `beginTekst?`, `onWaarde?(tekst)`, `veld?` (ref), `className?` |
| `Keuzevak` / `Keuzerij` / `Hoekvinkje` | vak: `groep`, `waarde`, `gekozen`, `onKies(waarde)`, `naam?`, `className?`, `children`; rij: `naam`, `toon?`, `className?`, `children` |
| `AlleVragen` | `vragen: VraagAntwoord[]`, `vorm?: "groot"\|"compact"`, `eersteOpen?` |
| `NogNodig` | `children: string`, `className?`. Gemarkeerde lege plek |
| `Kruimelregel` | `tussen?: {naam, href}[]`, `pagina`. Op de telefoon de knop terug |
| `Kleurbolletjes` | `kleuren: Kleur[]` (op een kaart, niet te kiezen) |
| `Slider` (c) | `label`, `vorm?: "tegels"\|"recensies"`, `kop?`, `className?`, `rijClassName?`, `children` |
| `Paneel` (c) | `open`, `onSluit`, `label`, `plek?: "midden"\|"zij"`, `smal?`, `kop?`, `children` |
| `VarkenRondje`, `Spaarvarken` (c) | `className?`; `klein?` |

## Blokken (`src/components/blokken`)

| Onderdeel | Props |
|---|---|
| `Hero` | `titel`, `tekst`, `tekstTelefoon`, `knop: {tekst, href}`, `foto: {desktop, telefoon: Beeld}`, `banners: {naam, regel, href, beeld}[]` |
| `UspRij`, `UspRegel` | geen |
| `Productblok` | `titel`, `kleur: "dcb"\|"ginger"\|"mallard"`, `producten: CardProduct[]`, `shop: {tekst, href}`, `tekst?`, `beeld?`, `naamregels?`. Leeg bij nul producten |
| `KaartenRij` | `titel`, `tegels: {naam, href, beeld}[]`, `shop` |
| `Winkelkaart` | `product: CardProduct`, `naamregels?`, `maat?` (sizes van de foto) |
| `ProductblokKaart`, `NaamKaart`, `ShopTegel` | `product`, `naamregels?`; `naam`, `href`, `beeld`; `tekst`, `href`, `vulHoogte?` |
| `MandKnop` (c) | `product`. Zonder keuze meteen in de mand, met alleen `maten` opent Kies je maat, anders naar de productpagina |
| `Recensieblok` | `recensies: Recensie[]`, `titel?` |
| `Recensiekaart` (c) | `recensie`, `voluit?` (hele maand op de telefoon) |
| `RecensieScore` | `plek?: "titel"\|"product"\|"regel"\|"telefoonregel"`, `klanten?`. Cijfer uit `SCORE` in `src/lib/view/recensies.ts` |
| `Winkelblok` | geen |
| `Vragenblok` | `vragen: VraagAntwoord[]`. Ook de vragen op de productpagina |
| `Filmblok` | `titel`, `tekst`, `film: {adres\|null, poster, duur}`, `demo` |

## Productpagina (`src/components/product`)

`ProductBovenkant` is de hele bovenkant; de losse onderdelen gebruik je alleen als je ervan afwijkt.

| Onderdeel | Props |
|---|---|
| `ProductBovenkant` (c) | `product: KoopProduct`, `fotos: Foto[]`, `film?: FilmInGalerij`, `alleFotos?` (hoeslaken), `voorkeur?: Keuze`, `ingelogd?`, `beginNummer?`, `balk?`, `onBestel?(regel)` (standaard in de mand), `onSeintje?(nummer, variant)` (standaard `POST /api/stock-alert`), `children?` (uitklappers onder het koopdeel) |
| `KoopProduct` | `naam`, `onderwerp` ("de Jersey hoeslaken"), `ditProduct?`, `groepen: KeuzeGroep[]`, `varianten: Variant[]`, `punten: ProductPunt[]`, `foto\|null`, `spaarpunten?` |
| `KeuzeGroep` (`src/lib/view/koop.ts`) | `soort: "bolletjes"\|"fotos"\|"lijst"\|"aantal"\|"vakken"`, `naam` (sleutel in `Variant.keuzes`), `opties`; lijst ook `eerstKiezen?`, `hulp?: SizeRow[]`; fotos ook `naamOnder?`; vakken ook `uitleg?` |
| `Variant` | `productId`, `variationId`, `keuzes`, `cents`, `voorraad`, `foto?`, `href`, `naam?` |
| `Koopdeel` (c) | `product`, `keuze`, `onKeuze(groep, waarde)`, `onBestel`, `onSeintje`, `ingelogd?`, `beginNummer?`, `balk?` |
| `Galerij` (c) | `fotos`, `titel`, `film?`, `voorop?`, `alles?` |
| `ProductPunten` | `punten: {icoon, tekst}[]` |
| `Kleurkeuze`, `Fotokeuze`, `Aantalkeuze`, `Vakkenkeuze`, `Maatlijst` (c) | `groep`, `gekozen`, `onKies`, `uitverkocht(waarde)` en/of `prijs(waarde)`; Maatlijst ook `id`, `hulp?`, `fout?`, `lijst?` |
| `Maathulp` (c) | `maten: SizeRow[]`, `gekozen?`, `onKies`, `uitverkocht(maat)`, `onderwerp` |
| `Puntenbalk` (c) | `punten`, `ingelogd?`. Zelfde plek als de voorraadregel, makkelijk te wisselen in `Koopdeel` |
| `Seintje` (c) | `wat`, `onVerstuur(nummer) => "gelukt"\|"nummer"\|"verbinding"`, `beginNummer?`, `begin?` (controlepagina) |
| `Bestelbalk` (c) | `naam`, `keuze`, `cents`, `foto`, `onBestel`, `los?` (controlepagina) |
| `Hulpblok` | `onderwerp` |
| `Uitklappers` | `items: {titel, inhoud}[]`, `eersteOpen?` |
| `Specificaties` | `regels: {naam, waarde}[]` |
| `Verhaalblok` | `delen: {kop, tekst, beeld\|null}[]`, `label?` |
| `HotspotExplainer`, in `components/shop` | `image: LocalImage`, `set: HotspotSet`, `crop?: {top, bottom}`, `tilt?`, `shadow?`, `side?`, `children?`: het "kijkje in het kussen" met punten op de foto |
| `BekijkOok` / `Productkaartje` | `producten: KaartjeProduct[]`, `titel?`; `product`, `as?`. KaartjeProduct: `naam`, `href`, `beeld\|null`, `srd\|null`, `regel?` |

## Categorie (`src/components/categorie`)

| Onderdeel | Props |
|---|---|
| `CategorieKop` | `titel`, `regel?`, `beeld: Beeld\|null`, `nodig?` |
| `Raster` | `producten: CardProduct[]`, `label`, `smal?` |
| `FilterRaster` (c) | `producten: FilterProduct[]`, `maten: string[]`, `kleuren: Kleur[]`, `soorten?`, `label`. Alleen Hoeslakens. Leest het adres: zet er `<Suspense fallback={<Raster … />}>` omheen |
| `VergelijkRaster` / `Vergelijkkaart` | `kaarten`, `label`; `product`, `pluspunten: string[]`, `eigenschappen: Eigenschap[]` |
| `CategorieVragen` | `vragen`, `stukken: {kop, tekst}[]` |
| `LegeLijst` | `titel`, `children?` |

## Winkelmand en zoeken (`src/components/mand`, `cart`, `zoeken`)

| Onderdeel | Props |
|---|---|
| `LazyCart` (c) | `aanraders?: CardProduct[]`, `ingelogd?`. Staat in `Kader.tsx` en krijgt daar nu nog niets mee (structuur.md, bekende punten, 6) |
| `Winkelmand` (c) | `regels: CartLine[]`, `aanraders?` (hooguit drie), `ingelogd?`, `titelId?`, `onAantal(sleutel, aantal)`, `onSluit`, `onAfrekenen` |
| `KiesJeMaat` (c) | `open`, `onSluit`, `naam`, `regel?`, `beeld?`, `maten: Maatkeuze[]`, `onKies(regel)` |
| `Toegevoegd` (c) | `open`, `regels`, `onMand`, `onSluit` |
| `MandVenster` (c) | `nieuw`, `toegevoegd`, `naarMand`, `aanraders?`, `ingelogd?` |
| `Muntprijs`, `MandFoto` | `cents`, `className?`, `klein?`; `src`, `className` |
| `Zoekvoorstel` | `bron: ZoekBron`, `tekst` |
| `ZoekVenster` (c) | `open`, `onSluit`, `id`. Haalt `/zoeken/bron` een keer op |
| `ZoekIcoon`, `ZoekPil` (c) | geen; `klaar` |

## Afrekenen (`src/components/afrekenen`)

| Onderdeel | Props |
|---|---|
| `Afrekenen` (c) | `regels: OverzichtRegel[]`, `bezorgCents\|null`, `ingelogd?`, `saldo?`, `begin?: Partial<Gegevens>`, `recensies?`, `preorder?: {vet, tekst}`, `onInloggen`, `onWijzig`, `onBestel(bestelling) => Promise<string\|null>` (null is gelukt, anders een zin voor de klant) |
| `Bestelling` | `gegevens: {voornaam, achternaam, telefoon, email}`, `ontvangst`, `adres\|null`, `munt`, `punten`, `aanbiedingen` |
| `Besteloverzicht` | `regels`, `ontvangst`, `ontvangstCents\|null`, `kortingCents?`, `totaal: Bedragen`, `munt?`, `onWijzig?`, `children?` |
| `Ontvangstkeuze` (c) | `gekozen`, `onKies`, `bezorgCents\|null`, `adres`, `onAdres`, `straatFout?` |
| `Betaalkeuze` (c) | `gekozen: "overboeken"\|"winkel"`, `onKies`, `munt`, `onMunt`, `totaal`, `winkel?: "kan"\|"bezorgen"\|"weg"` |
| `Inlogbalk`, `PuntenGebruiken` (c) | `punten`, `ingelogd`, `onInloggen`; `punten`, `inzet`, `kortingSrd`, `gebruikt`, `onWissel` |
| `Groep`, `KomLangs` | `kop`, `children`; geen |

`Bedragen` is `{usdCents, srd, eur}` (`src/lib/view/munt.ts`).

## Betalen (`src/components/betalen`)

`Upload` is alles van `BetaalbewijsUpload` behalve `stand`.

| Onderdeel | Props |
|---|---|
| `Betaalscherm` (c) | `nummer`, `bedragen` (van de server), `beginMunt?`, `ontvangst`, `ontvangstCents`, `kortingCents?`, `regels`, `stand`, `upload`, `betaalUrl\|null`, `punten`, `ingelogd?`, `onAccount?` |
| `BetaalbewijsUpload` (c) | `stand: BewijsStand`, `onBestand(bestand)`, `onFout("groot"\|"soort"\|"verbinding")`, `onVerwijder?`, `whatsapp\|null` |
| `BewijsStand` | `leeg`, `bezig {naam, deel}`, `ontvangen {naam?, pdf?, voorbeeld?, op?, vast?}`, `fout {fout}`, `afgekeurd {reden}` (eigen uitwerking) |
| `BetalingOntvangen` | `nummer`, `ontvangst` |
| `Geannuleerd` (c, eigen uitwerking) | `nummer`, `onTerughalen() => Promise<string\|null>`, `terughalenKan`, `stand`, `upload` |
| `BetaalpaginaAnder` (c) | `nummer`, `staat: "open"\|"betaald"\|"vervallen"`, `bedragen`, `stand`, `upload`. Met `BetalerKop` en `BetalerVoet` in plaats van de gewone kop en footer |
| `Muntkeuze` (c) | `label`, `bedragen`, `gekozen`, `onKies` |
| `Bankgegevens` (c) | `munt`, `bedragen`, `nummer`, `voorAnder?` |
| `BetaalLink` (c) | `url` |
| `AccountBlok` (c) | `punten`, `ingelogd`, `onAccount?` |
| `Blauwblok`, `BetaalMeteen` | `vet`, `children`; geen |

## Mijn account (`src/components/account`)

| Onderdeel | Props |
|---|---|
| `InlogPagina`, `InlogVenster` (c) | `onStap(LoginInput) => Promise<LoginResult>`, `onKlaar`, `landen?`, `wa?`; venster ook `open`, `onSluit`, `klaar?: {kop, inhoud}` (wat er na het inloggen in de pop-up staat) |
| `AccountKnop` (c) | geen; het poppetje in de kop, met de pop-up om in te loggen |
| `AccountKader` | `deel: "punten"\|"bestellingen"\|"gegevens"`, `uitloggen` (server action), `children` |
| `AccountKaart` | `kop`, `onder?`, `rechts?`, `children` |
| `PuntenKaart` (c) | `punten`, `onderweg`, `tekort?`, `gebruikt?`, `perKeer?`, `korting?`, `onInwissel() => Promise<string\|null>`, `onKlaar?` |
| `CodesKaart` | `codes: {code, korting, geldigTot?, staat: "open"\|"gebruikt"\|"verlopen", gebruiktOp?}[]`, `nieuw?` |
| `GeschiedenisKaart` | `regels: {titel, regel, punten}[]` |
| `Bestelkaart` | `bestelling: {nummer, datum, bron: "online"\|"winkel", staat: "open"\|"bewijs"\|"betaald"\|"vervallen"\|"terugbetaald", producten, totaalCents\|null, srd?, punten, onderweg?, gebruikt?, betaalHref?, bewijsHref?, factuurHref?}` |
| `GeenBestellingen` | `href` (eigen uitwerking) |
| `GegevensKaart` (c) | `klant: {voornaam, achternaam, telefoon, bevestigd, email}`, `onOpslaan(naam) => Promise<string\|null>`, `onStap`, `onGewijzigd` |

`cart/CheckoutForm.tsx` en `cart/CartLines.tsx` zijn van de oude schermen en gaan weg zodra de
nieuwe pagina's staan.

## Losse pagina's (`src/components/paginas`)

| Onderdeel | Props |
|---|---|
| `PaginaKop` | `titel`, `tekst?` |
| `Contactlijst`, `Contactregels` | `rijen: Contactrij[]` |
| `RecensieLijst` (c) | `recensies`, `stap?` (12) |
| `Artikelen` | `artikelen: Artikel[]`, `bijgewerkt?` |

De pagina's lezen hun teksten uit `src/content` en hun titel en omschrijving uit `@/lib/seo` (`metadataVan(PAGINAS.…)`):

| Pagina | Tekst |
|---|---|
| `/contact` | `@/content/contact` |
| `/veelgestelde-vragen` | `@/content/vragen` |
| `/algemene-voorwaarden` | `@/content/voorwaarden` (zet `link` bij "Je gegevens" pas als `/privacybeleid` bestaat) |
