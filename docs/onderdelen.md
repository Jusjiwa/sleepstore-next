# Onderdelen van de winkel

Alles waarmee de pagina's in elkaar gezet worden. Elk onderdeel krijgt zijn gegevens via props en haalt zelf niets op, tenzij dat
erbij staat. Elke toestand staat op `/ontwikkel` (alleen in de demo, nooit op de echte winkel):

| Adres | Wat |
|---|---|
| `/ontwikkel` | knoppen, velden, vragen, slider, paneel, blokken van de homepage |
| `/ontwikkel/product` | koopdeel in alle vormen, galerij, seintje, maathulp, alles eronder |
| `/ontwikkel/categorie` | kop, raster, filters, vragen, lege toestand |
| `/ontwikkel/winkelmand` | winkelmand, Kies je maat, Toegevoegd, zoeken |
| `/ontwikkel/afrekenen` | afrekenen, betaalscherm, betaalbewijs, betaler, vervallen |
| `/ontwikkel/account` | inloggen, punten, codes, bestellingen, gegevens |

`?` achter een prop: mag weg. (c) achter een naam: client onderdeel, dus functies als props kunnen alleen vanuit een ander client
onderdeel (of als server action). Gedeelde types staan in `src/lib/view/types.ts`.

## Afspraken

- Kleuren, letters en ruimtes: alleen de tokens uit `globals.css`. Letters met `letter-hero|blok|sectie|product|kaart|titel|paneel|stap|prijs|tekst|knop|klein`.
- Breedte: `inhoud` voor tekst en rijen, `vlak` voor gekleurde vlakken en grote foto's, `sectie` voor de ruimte boven een blok.
- Elke `h1` tot `h3` via `Heading`. In een flex rij hoort daar `min-w-0 flex-1` bij.
- Breekpunten: `md` 768, `kop` 1100 (desktop kop en kolommen), `vol` 1400 (volle breedte).
- Bedragen gaan als hele dollarcenten naar binnen. `src/lib/money.ts` maakt er `SRD 3.471 ($89)` van.
- Vaste adressen uit `src/lib/view/links.ts`.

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
| `CodeVeld` (c) | `id`, `label?`, `waarde`, `onWaarde(code)`, `fout?`, `eerst?`, `autoFocus?`. Na een fout vervangt typen de oude code |
| `ZoekVeld` (c) | `id`, `beginTekst?`, `onWaarde?(tekst)`, `veld?` (ref), `className?` |
| `Keuzevak` / `Keuzerij` / `Hoekvinkje` | vak: `groep`, `waarde`, `gekozen`, `onKies(waarde)`, `naam?`, `className?`, `children`; rij: `naam`, `toon?`, `className?`, `children` |
| `AlleVragen` | `vragen: VraagAntwoord[]`, `vorm?: "groot"\|"compact"`, `eersteOpen?` |
| `NogNodig` | `children: string`, `className?`. Gemarkeerde lege plek |
| `Kruimelregel` | `tussen?: {naam, href}[]`, `pagina`. Op de telefoon de knop terug |
| `Kleurbolletjes` | `kleuren: Kleur[]` (op een kaart, niet te kiezen) |
| `Slider` (c) | `label`, `vorm?: "tegels"\|"recensies"`, `kop?`, `className?`, `rijClassName?`, `children` |
| `VeegRij` (c) | `className`, `children` (li's), `label?` (nodig als er geen links in staan: Tab stopt dan op de rij zelf). Lijst die op een smal scherm zijwaarts schuift, ook te slepen |
| `Wacht` | `className?`. "Even geduld" zolang een pagina haar gegevens haalt; zonder JavaScript staat er hoe de klant ons bereikt |
| `Later` (c) | `laad` (functie die het onderdeel ophaalt), `open`, `nodig?` (al ophalen), `sluit`, `mislukt?` (tekst), `geef` (zijn props). Venster dat pas laadt bij gebruik. Lukt dat niet: nog twee pogingen, een melding en `sluit()`; de pagina blijft staan |
| `StilKnop` | `stil`, `onWissel(knop)`, `className?`. Onzichtbare knop over iets dat blijft bewegen |
| `useSleepRij`, `useVeegDicht` | slepen van een rij; een blad wegvegen. Zie `docs/beweging.md` |
| `Paneel` (c) | `open`, `onSluit`, `label`, `plek?: "midden"\|"zij"`, `smal?`, `kop?`, `children` |
| `VarkenRondje`, `Spaarvarken` (c) | `className?` |

## Blokken (`src/components/blokken`)

| Onderdeel | Props |
|---|---|
| `Hero` | `titel`, `tekst`, `tekstTelefoon`, `knop: {tekst, href}`, `foto: {desktop, telefoon: Beeld}`, `banners: {naam, regel, href, beeld}[]` |
| `UspRij`, `UspRegel` | geen |
| `Productblok` | `titel`, `kleur: "dcb"\|"ginger"\|"mallard"`, `producten: CardProduct[]`, `shop: {tekst, href}`, `tekst?`, `beeld?`, `naamregels?`. Leeg bij nul producten |
| `KaartenRij` | `titel`, `tegels: {naam, href, beeld}[]`, `shop` |
| `Winkelkaart` | `product: CardProduct`, `naamregels?`, `maat?` (sizes van de foto), `eerst?` (direct in beeld) |
| `VoorraadRegel` | `voorraad`: op voorraad, bijna uitverkocht, uitverkocht of nog niet op voorraad (nalevering). `voluit?`: ook op de telefoon de hele zin (productpagina, direct onder de prijs) |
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
| `ProductBovenkant` (c) | `product: KoopProduct`, `fotos: Foto[]`, `fotosPerKleur?`, `film?: FilmInGalerij`, `alleFotos?` (hoeslaken), `vierkant?`, `voorkeur?: Keuze`, `kruimels?`, `paginatitels?`, `metAdres?` (de echte pagina: leest en schrijft het adres, haalt de voorraad van nu en het nummer van wie is ingelogd), `ingelogd?`, `beginNummer?`, `balk?`, `children?` (uitklappers onder het koopdeel) |
| `KoopProduct` | `naam`, `onderwerp` ("de Jersey hoeslaken"), `ditProduct?`, `groepen: KeuzeGroep[]`, `varianten: Variant[]`, `punten: ProductPunt[]`, `foto\|null`, `spaarpunten?` |
| `KeuzeGroep` (`src/lib/view/koop.ts`) | `soort: "bolletjes"\|"fotos"\|"lijst"\|"aantal"\|"vakken"`, `naam` (sleutel in `Variant.keuzes`), `opties`; lijst ook `eerstKiezen?`, `hulp?: SizeRow[]`; fotos ook `naamOnder?`; vakken ook `uitleg?` |
| `Variant` | `productId`, `variationId`, `keuzes`, `cents`, `voorraad`, `foto?`, `href`, `naam?` |
| `Koopdeel` (c) | `product`, `keuze`, `onKeuze(groep, waarde)`, `onBestel`, `onSeintje`, `ingelogd?`, `beginNummer?`, `balk?` |
| `Galerij` (c) | `fotos`, `titel`, `film?`, `voorop?`, `alles?`, `vierkant?` |
| `ProductPunten` | `punten: {icoon, tekst}[]` |
| `Kleurkeuze`, `Fotokeuze`, `Aantalkeuze`, `Vakkenkeuze`, `Maatlijst` (c) | `groep`, `gekozen`, `onKies`, `uitverkocht(waarde)` en/of `prijs(waarde)`; Maatlijst ook `id`, `hulp?`, `fout?`, `lijst?` |
| `Maathulp` (c) | `maten: SizeRow[]`, `gekozen?`, `onKies`, `uitverkocht(maat)`, `onderwerp` |
| `Puntenbalk` (c) | `punten`, `ingelogd?` (weggelaten: wat deze browser onthield) |
| `Seintje` (c) | `wat`, `onVerstuur(nummer) => "gelukt"\|"nummer"\|"verbinding"`, `beginNummer?` (mag later komen, vult alleen een leeg veld), `begin?` (controlepagina) |
| `Bestelbalk` (c) | `naam`, `keuze`, `cents`, `foto`, `onBestel`, `los?` (controlepagina) |
| `Hulpblok` | `onderwerp` |
| `Uitklappers` | `items: {titel, inhoud}[]`, `eersteOpen?` |
| `Specificaties` | `regels: {naam, waarde}[]` |
| `Verhaalblok` | `delen: {kop, tekst, beeld\|null}[]`, `label?` |
| `HotspotExplainer`, in `components/shop` | `image: LocalImage`, `set: HotspotSet`, `crop?: {top, bottom}`, `tilt?`, `shadow?`, `side?`, `children?`: het "kijkje in het kussen" met punten op de foto |
| `BekijkOok` / `Productkaartje` | `producten: KaartjeProduct[]`, `titel?`; `product`, `as?`. KaartjeProduct: `naam`, `href`, `beeld\|null`, `srd\|null`, `regel?`, `nummers?` (ID's van alle varianten) |
| `NietInMand` (c) | `nummers?`, `als?: "li"\|"div"`, `className?`, `children`. Verbergt een aanbeveling zodra dat product in de mand ligt, in welke kleur of maat ook |

## Categorie (`src/components/categorie`)

| Onderdeel | Props |
|---|---|
| `CategorieKop` | `titel`, `regel?`, `beeld: Beeld\|null`, `nodig?` |
| `Raster` | `producten: CardProduct[]`, `label`, `smal?`, `voorrang?` (eerste foto's direct laden) |
| `FilterRaster` (c) | `producten: FilterProduct[]`, `maten: string[]`, `kleuren: Kleur[]`, `soorten?`, `label`. Alleen Hoeslakens. Staat zonder keuze vooraf klaar en neemt in de browser over wat er in het adres staat |
| `VergelijkRaster` / `Vergelijkkaart` | `kaarten`, `label`; `product`, `pluspunten: string[]`, `eigenschappen: Eigenschap[]` |
| `CategorieVragen` | `vragen`, `stukken: {kop, tekst}[]` |
| `LegeLijst` | `titel`, `children?` |

## Winkelmand en zoeken (`src/components/mand`, `cart`, `zoeken`)

| Onderdeel | Props |
|---|---|
| `LazyCart` (c) | geen. Staat in `Kader.tsx`; laadt `MandVenster` zodra de mand nodig is |
| `Winkelmand` (c) | `regels: CartLine[]`, `aanraders?` (hooguit drie), `ingelogd?` (`null`: nog niet bekend), `regelinfo?` (korting en nalevering per regel), `titelId?`, `onAantal(sleutel, aantal)`, `onSluit`, `onAfrekenen` |
| `KiesJeMaat` (c) | `open`, `onSluit`, `naam`, `regel?`, `beeld?`, `maten: Maatkeuze[]`, `onKies(regel)` |
| `Toegevoegd` (c) | `open`, `regels`, `onMand`, `onSluit` |
| `MandVenster` (c) | `nieuw`, `toegevoegd`, `naarMand`. Haalt aanraders en regelinfo zelf op via `/afrekenen/mand` |
| `Muntprijs`, `MandFoto` | `cents`, `className?`, `klein?`; `src`, `className` |
| `Zoekvoorstel` | `bron: ZoekBron`, `tekst` |
| `ZoekVenster` (c) | `open`, `onSluit`, `id`. Haalt `/zoeken/bron` een keer op |
| `ZoekIcoon`, `ZoekPil` (c) | geen; `klaar` |

## Afrekenen (`src/components/afrekenen`)

| Onderdeel | Props |
|---|---|
| `Kassa` (c) | `info: CheckoutInfo`, `ingelogd`, `klant`, `recensies`. Koppelt `Afrekenen` aan de mand en `POST /api/checkout` |
| `Afrekenen` (c) | `regels: OverzichtRegel[]`, `bezorgCents\|null`, `koers?`, `punten?: PointsOffer\|null`, `ingelogd?`, `klant?`, `bewaard?`, `onInvoer?`, `meldingen?`, `recensies?`, `preorder?: {let?: {vet, tekst}}` (zonder `let`: alles is pre-order), `onbekend?`, `dicht?`, `onInloggen`, `onWijzig`, `onNieuw`, `onBestel(bestelling) => Promise<Tegenslag\|null>` (null is gelukt). `onInvoer` krijgt alleen wat de klant zelf typte of koos, nooit wat uit `klant` kwam |
| `Bestelling` | `gegevens: {voornaam, achternaam, telefoon, email}`, `ontvangst`, `adres\|null`, `munt`, `punten`, `aanbiedingen` |
| `Besteloverzicht` | `regels`, `ontvangst`, `ontvangstCents\|null`, `productenCents?`, `kortingCents?`, `kortingVerwerkt?` (de korting zit al in de regels), `totaal: Bedragen`, `munt?`, `reken?`, `onWijzig?`, `children?` |
| `Ontvangstkeuze` (c) | `gekozen`, `onKies`, `bezorgCents\|null`, `adres`, `onAdres`, `onVerlaat?`, `straatFout?`, `straatGoed?`, `alleenPreorder?`, `reken?` |
| `Betaalkeuze` (c) | `gekozen: "overboeken"\|"winkel"`, `onKies`, `munt`, `onMunt`, `totaal`, `winkel?: "kan"\|"bezorgen"\|"weg"` |
| `Inlogbalk`, `PuntenGebruiken` (c) | `punten`, `ingelogd`, `onInloggen`; `punten`, `inzet`, `korting`, `gebruikt`, `onWissel` |
| `Groep`, `KomLangs` | `kop`, `children`; geen |

`Bedragen` is `{usdCents, srd, eur}` (`src/lib/view/munt.ts`).

## Betalen (`src/components/betalen`)

`Upload` is alles van `BetaalbewijsUpload` behalve `stand`.

| Onderdeel | Props |
|---|---|
| `BetaalPagina` (c) | `view`, `access`, `currency`, `signedIn`, `regels`. Koppelt de schermen hieronder aan de server |
| `Betaalscherm` (c) | `nummer`, `bedragen` en `gegevens` (van de server), `beginMunt?`, `ontvangst`, `ontvangstCents`, `kortingCents?`, `regels`, `stand`, `upload`, `betaalPad\|null`, `punten` (0: geen blok), `bijAccount?`, `onAccount?`, `melding?`, `demo?` |
| `BetaalbewijsUpload` (c) | `stand: BewijsStand`, `onBestand(bestand)`, `onFout("groot"\|"soort"\|"verbinding")`, `onVerwijder?`, `onOpnieuw?`, `nogEen?`, `whatsapp\|null` |
| `BewijsStand` | `leeg`, `bezig {naam, deel}`, `ontvangen {naam?, pdf?, voorbeeld?, op?, vast?}`, `fout {fout}`, `afgekeurd {reden}` (eigen uitwerking) |
| `BetalingOntvangen` | `nummer`, `ontvangst`, `demo?` |
| `NietTeBetalen` (c) | `soort`, `nummer`, `op?` (wat er niet meer is), `terughalen?`, `stand`, `upload`, `demo?` |
| `BetaalpaginaAnder` (c) | `nummer`, `staat`, `bedragen`, `gegevens`, `stand`, `upload`, `demo?`. Met `BetalerKop` en `BetalerVoet` in plaats van de gewone kop en footer |
| `Muntkeuze` (c) | `label`, `bedragen`, `gekozen`, `onKies` |
| `Bankgegevens` (c) | `munt`, `gegevens`, `voorAnder?` |
| `BetaalLink` (c) | `pad`. Mag de browser niet kopiëren, dan blijft de link staan tot de klant hem sluit |
| `AccountBlok` (c) | `punten`, `bijAccount`, `onAccount?` |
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
| `Bestelkaart` | `bestelling: {nummer, datum, bron: "online"\|"winkel", staat: "open"\|"bewijs"\|"betaald"\|"vervallen"\|"terugbetaald", producten, totaalCents\|null, srd?, punten, onderweg?, gebruikt?, betaalHref?, terughaalHref?, bewijsHref?, factuurHref?}` |
| `GeenBestellingen` | `href` (eigen uitwerking) |
| `GegevensKaart` (c) | `klant: {voornaam, achternaam, telefoon, bevestigd, email}`, `onOpslaan(naam) => Promise<string\|null>`, `onStap`, `onGewijzigd` |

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
| `/algemene-voorwaarden` | `@/content/voorwaarden` |
