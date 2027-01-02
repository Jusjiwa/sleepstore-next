# Beweging

Elke beweging op de site, met de reden. De regels komen uit de skills van Emil Kowalski (emil-design-eng, choreograph, gestures, improve-animations, fix-layout-shift). Een besluit van Justin gaat voor.

## Afspraken

- Tijden en curves staan alleen in `src/app/globals.css` (`@theme`, kop BEWEGING). In een onderdeel staat nooit een losse duur of curve. Script leest dezelfde namen met `tijd()` en `curve()` uit `src/lib/beweging.ts`.
- Minder beweging (`prefers-reduced-motion`) is een blok, helemaal onderaan `globals.css`. Nergens anders een uitzondering maken.
- Geen animatiebibliotheek. CSS doet het werk; script alleen voor slepen, vegen en het openen van een venster.
- Alleen `transform`, `translate`, `scale`, `rotate` en `opacity`. Enige uitzondering: de hoogte van een uitklapper. Kleur bij aanwijzen mag.
- Alles wat een klant twee keer snel kan doen is een transition, geen keyframe: dan keert het halverwege om.
- Weg gaat langs dezelfde weg als binnen, en korter.
- Het toetsenbord wacht nergens op: menu, uitklapper en rij staan er meteen.
- Geen `will-change`, geen `transition: all`.
- Elke klik telt, ook als er nog iets beweegt: reken vanaf waar het heen gaat, en begin een nieuwe beweging waar het nu staat.
- Wat blijft lopen is stil te zetten met een tik (WCAG 2.2.2): `ui/StilKnop.tsx`, een echte knop zonder beeld, onder de links en punten.
- Een venster dat later laadt: `ui/Later.tsx`, plus `haalVooraf` op de knop en eventueel `useVooraf` (`src/lib/vooraf.ts`).
- `tests/e2e/beweging.spec.ts` bewaakt dit alles, ook de eerste twee punten. Onderbreken, een weggevallen verbinding en stilzetten staan in `tests/e2e/beweging-onderbreken.spec.ts`; die controleert ook of elke tijd, curve, wachttijd en drempel hieronder staat.

## Tijden en curves

| Naam | Waarde | Waarvoor | Herkomst |
|---|---|---|---|
| `--ease-out` | 0.23, 1, 0.32, 1 | binnenkomen, weggaan, antwoord op een tik | emil-design-eng, tabel easing |
| `--ease-in-out` | 0.77, 0, 0.175, 1 | iets dat in beeld van plek verandert (nu nergens nodig) | emil-design-eng |
| `--ease-blad` | 0.32, 0.72, 0, 1 | paneel aan een schermrand | emil-design-eng en gestures (iOS blad) |
| `--ease-hup` | 0.3, 1.5, 0.5, 1 | mandje | voorbeeld dat Justin koos |
| `ease` (standaard) | | kleur, aanwijzen, korte fade | emil-design-eng |
| `--duration-druk` | 160 ms, krimpt naar `--druk` 0,97 | indrukken | emil-design-eng, "Never Ship" |
| `--duration-kleur` | 150 ms | kleur, melding | emil-design-eng |
| `--duration-menu` / `-uit` | 200 / 150 ms | megamenu, lichte kaart | Justin (200), emil-design-eng (150 tot 250, uit korter) |
| `--duration-uitklap` | 200 ms | uitklappers | emil-design-eng RECIPES, accordeon |
| `--duration-venster` / `-uit` | 250 / 200 ms | pop-up in het midden, volledig scherm, bestelbalk | emil-design-eng RECIPES, modal |
| `--duration-blad` / `-uit` | 500 / 400 ms | paneel aan een schermrand | gestures (500), uit korter |
| `--duration-slider` | 300 ms | rij na een pijl of na loslaten | emil-design-eng, grens voor gewone UI |
| `--duration-kaart` | 200 ms | dekking van een kaart naast de rij | Justin (volgende kaart op 50 procent) |
| `--duration-hup` | 450 ms | mandje | voorbeeld van Justin |
| `--duration-usp` | 15,6 s | vier USP's van 3,3 s stil en 0,6 s wisselen | Paper (totale ronde), Justin (vervagen) |
| `--duration-zweef` | 3,2 s | los product | stond er al |
| `--duration-voortgang` | 200 ms | balk tijdens uploaden | emil-design-eng |
| `--duration-draai` | 1 s | rondje op een knop die bezig is | Tailwind, stond er al |
| varken | 1,5 s per ronde | letterlijk het voorbeeld, staat bij `.pig` | Justin |

## Wachttijden en drempels

Geen duur van een overgang, dus geen token. De naam is die van de constante in het bestand.

| Naam | Waarde | Waarvoor | Bestand |
|---|---|---|---|
| `WACHT_OPEN` | 90 ms | aanwijzen voordat het megamenu opent: langsbewegen opent niets | `layout/Megamenu.tsx` |
| `WACHT_DICHT` | 160 ms | weg voordat het megamenu sluit | `layout/Megamenu.tsx` |
| `GRENS` | 6 px | voordat duidelijk is of een veeg omlaag of opzij gaat. De browser zelf houdt de eerste beweging omlaag al bij 0 px tegen | `ui/useVeegDicht.ts` |
| `DEEL` | 0,4 | zo'n deel van het blad weg: sluiten | `ui/useVeegDicht.ts` |
| `VEEG` | 0,5 px per ms | sneller sluit altijd | `ui/useVeegDicht.ts` |
| `TERUG` | -0,2 px per ms | op het laatst terugvegen: niet sluiten | `ui/useVeegDicht.ts` |
| `STIL` | 50 ms | zo lang niet bewogen voor het loslaten: snelheid nul | `ui/useVeegDicht.ts` en `ui/useSleepRij.ts` |
| `LAAG` | 1000 | rekenmaat van de stilstaande animatie achter de donkere laag, geen tijd | `ui/useVeegDicht.ts` |
| weerstand | 0,2 | voorbij de rand beweegt het blad een vijfde mee | `ui/useVeegDicht.ts` |
| `SPEELRUIMTE` | 4 px | verschil dat nog als op zijn plek telt | `ui/useSleepRij.ts` |
| `SLEEPGRENS` | 6 px | voordat een muisdruk slepen is en geen klik meer | `ui/useSleepRij.ts` |
| `DOORLOOP` | 150 ms | zover telt een korte veeg met de muis door | `ui/useSleepRij.ts` |
| `OPNIEUW` | 1000 en 2000 ms | wachten voor de tweede en derde poging als een venster niet laadt. Weet de telefoon zelf dat er geen verbinding is, dan meteen de melding | `ui/Later.tsx` |
| `MELD_LADEN` | 400 ms | daarna hoort een schermlezer "Even geduld" | `ui/Later.tsx` |
| `MELD_FOUT` | 6000 ms | zo lang blijft "Geen verbinding" staan | `ui/Later.tsx` |
| `WISSEL` | 0,84 | deel van een beurt waarna de USP regel wisselt: stilzetten springt dan naar de volgende regel | `blokken/UspStil.tsx` |
| `GEKOPIEERD` | 2500 ms | zo lang staat er "Gekopieerd" | `betalen/Bankgegevens.tsx` |
| rustig moment | `requestIdleCallback` na `load`, zonder uiterste tijd | vensters vooraf ophalen; niet bij wie databesparing aan heeft | `src/lib/vooraf.ts` |

## Elke beweging

"Bestand": alles onder `src/components`, de stijl staat in `globals.css` onder de genoemde klasse.

| Onderdeel | Bestand | Wat beweegt | Eigenschap | In | Uit | Curve | Minder beweging | Regel |
|---|---|---|---|---|---|---|---|---|
| Winkelmand, desktop | `mand/MandVenster.tsx` (`dialog.mand`) | vak in het midden groeit van 0,96 | transform, opacity | 250 | 200 | ease-out | fade van 150 | emil: modal; een modal groeit uit het midden, niet uit de knop |
| Winkelmand, telefoon | idem | heel scherm van onderen | transform | 500 | 400 | ease-blad | fade van 150 | gestures: blad aan de rand |
| Kies je maat, Toegevoegd, Spaarpunten, Filters, Sorteren, Maathulp, desktop | `ui/Paneel.tsx` (`dialog.zij`) | paneel van rechts | transform | 500 | 400 | ease-blad | fade van 150 | emil: drawer; weg langs dezelfde kant |
| Dezelfde en elke andere pop-up, telefoon | `ui/Paneel.tsx` (`dialog.paneel`) | blad van onderen | transform | 500 | 400 | ease-blad | fade van 150 | gestures |
| Recensie, Inloggen, Punten inwisselen, Nummer wijzigen, desktop | `ui/Paneel.tsx` | vak in het midden groeit van 0,96 | transform, opacity | 250 | 200 | ease-out | fade van 150 | emil: modal |
| Donkere laag achter elk venster | `::backdrop` | vaagt mee | opacity | gelijk aan het venster | gelijk aan het venster | gelijk aan het venster | fade van 150 | choreograph: delen van een geheel delen hun tijd |
| Kies je maat naar Toegevoegd, en op de telefoon Toegevoegd naar Winkelmand | `mand/KiesJeMaat.tsx`, `mand/Toegevoegd.tsx` (`data-maakt-plaats`) | het oude paneel vervaagt op zijn plek terwijl het nieuwe binnenkomt; de twee donkere lagen wisselen even snel | opacity | | 250 | ease-blad | fade van 150 | choreograph: wisselen op dezelfde plek is een crossfade |
| Blad wegvegen | `ui/useVeegDicht.ts` | blad en donkere laag volgen de vinger | transform, opacity | een op een | 400, of 200 terug | geen onder de vinger, daarna ease-blad | volgt de vinger, vervaagt daarna waar hij is | gestures: 40 procent ver of sneller dan 0,5 px/ms; terugvegen wint. Vastpakken kan altijd, ook terwijl hij beweegt: hij begint waar hij staat. Meteen weer openen: de donkere laag loopt verder vanaf waar hij was |
| Stappen in het inlogvenster | `account/Inloggen.tsx` (`verschijn`) | nieuwe stap vaagt in, de kop wisselt direct | opacity | 150 | geen | ease | blijft | emil: voorkomt een harde wissel |
| Telefoonmenu | `layout/TelefoonMenu.tsx` (`dialog.scherm`) | vaagt in; logo blijft staan | opacity | 250 | 200 | ease-out | 150 | choreograph: een binnenkomst per geheel, rijen niet na elkaar |
| Foto's op volledig scherm | `product/Galerij.tsx` (`dialog.scherm`) | vaagt in en uit | opacity | 250 | 200 | ease-out | 150 | emil |
| Zoeken | `zoeken/ZoekVenster.tsx` (`dialog.zoek`) | veld en donkere laag vagen in | opacity | 250 | 200 | ease-out | 150 | emil. Voorstellen zelf: geen beweging |
| Megamenu en donkere laag | `layout/Megamenu.tsx` (`.mega`) | vaagt in en uit | opacity | 200 | 150 | ease-out | staat er meteen (Justin) | emil: dropdown. Wisselen tussen menu's en toetsenbord: meteen (`data-direct`) |
| Uitklapper, veelgestelde vragen, filters, voettekst, telefoonmenu | `<details>` (`::details-content`, `.chev`) | inhoud schuift open, pijltje draait | hoogte, opacity, rotate | 200 | 200 | ease-out | meteen | emil RECIPES: accordeon. Met het toetsenbord meteen. Eén tegelijk open (Kijk binnenin): zelfde `name`, dan gaan de oude en de nieuwe in een stap |
| Rij kaarten: pijl | `ui/Slider.tsx`, `ui/useSleepRij.ts` | schuift een kaart, vanaf de kaart waar hij al heen ging | scrollplek | 300 | | ease-out | meteen | emil: antwoord op een tik. Drie klikken zijn drie kaarten |
| Rij kaarten: slepen met de muis | idem. Ook de galerij, "Andere klanten bekijken ook", aanraders in de mand en de soortknoppen | rij volgt de muis, landt daarna op een hele kaart | scrollplek | een op een | 300 | geen onder de muis, daarna ease-out | landt meteen | gestures: een op een volgen, snelheid telt mee, vastpakken tijdens het schuiven |
| Rij kaarten: vegen | browser | eigen scroll van de telefoon met scroll snap | scrollplek | | | van de browser | van de browser | Justin: native scroll |
| Kaart naast de rij (desktop) | `.rij > li[data-buiten]` | half zichtbaar bij aanwijzen, vol als hij aan de beurt is | opacity | 200 | 200 | ease | blijft | Justin: volgende kaart op 50 procent |
| Lichte kaart (telefoon) | idem | foto van 60 naar 100 procent | opacity | 200 | 200 | ease | blijft | Paper |
| Vaste bestelbalk | `product/Bestelbalk.tsx` (`.bestelbalk`) | schuift van onder de rand in en uit | translate | 250 | 200 | ease-out | fade | emil: blijft staan en kan omkeren; dicht ook weg voor het toetsenbord |
| Los product boven zijn schaduw | `shop/HotspotExplainer.tsx` (`.zweef`) | 12 px op en neer, schaduw ademt mee | transform, opacity | 3,2 s heen en terug | | ease-in-out | staat stil | emil: sierlus. Staat stil buiten beeld; een tik op de foto zet hem stil en weer aan |
| Punt op de foto | idem | kleur van het actieve punt | kleur | 150 | 150 | ease | blijft | emil |
| USP regel, telefoon | `blokken/UspRij.tsx` (`.usp-rol`) | oude regel vaagt weg, daarna de nieuwe erin | opacity (en transform zonder beweging, om hem buiten de balk te zetten) | 0,3 s | 0,3 s | ease | alleen de eerste regel | Justin: een tegelijk, rustig vervagen. Nooit twee teksten door elkaar. Een tik zet hem stil en weer aan (`blokken/UspStil.tsx`); de link erin blijft een link |
| Spaarvarken | `ui/Spaarvarken.tsx` (`.pig`) | munt valt, varken veert | transform, opacity | 1,5 s rond | | uit het voorbeeld | staat stil | Justin. Loopt alleen zolang het paneel open is; een tik zet hem stil |
| Mandje op een kaart en in de kop | `blokken/MandKnop.tsx`, `layout/CartButton.tsx` (`.mandje`) | hupje, hengsels klappen open | transform | 450, een keer | | ease-hup, ease-out | staat stil | Justin. Bij aanwijzen; zonder muis een keer per tik. Loopt altijd af, ook als de muis al weg is (`data-hup`) |
| Elke knop | `ui/Knop.tsx` en alles met `indruk` of `indruk-groep` | krimpt naar 0,97 | scale | 160 | 160 | ease-out | krimpt niet, kleur blijft | emil: elke knop geeft mee |
| Aanwijzen | `transition-colors`, `indruk` | achtergrondkleur | kleur | 150 | 150 | ease | blijft | emil. Alleen met een echte muis (`muis:`) |
| Rij in een lijst (maat, sortering) | `mand/KiesJeMaat.tsx`, `categorie/FilterRaster.tsx` | wordt zandkleurig onder de vinger | kleur | 0 | 0 | | blijft | emil: antwoord op de tik |
| Foutregel en melding | `[role="alert"]`, `verschijn`: velden, code, seintje, betaallink, betaalbewijs | vaagt in | opacity | 150 | geen | ease | blijft | emil: toestand tonen |
| Betaalbewijs uploaden | `betalen/BetaalbewijsUpload.tsx` | balk loopt vol, daarna vaagt de uitslag in | transform, opacity | 200 per stap | | linear, ease | blijft (voortgang is informatie) | emil: voortgang is linear |
| Knop die bezig is | `ui/WhatsAppKnop.tsx` (`animate-draai`) | rondje draait | rotate | 1 s rond | | linear | blijft draaien: stilgezet lijkt de knop vastgelopen | emil: constante beweging is linear; terugkoppeling blijft |
| Geen verbinding, Toegevoegd zonder venster | `ui/Later.tsx` (`[role="alert"]`) | melding onderin vaagt in | opacity | 150 | geen | ease | blijft | emil: toestand tonen |

## Wat met opzet niet beweegt

| Onderdeel | Waarom |
|---|---|
| Teller in de kop, aantal in de mand | klant leest het; de pop-up is al het antwoord. Cijfers zijn even breed, dus er verspringt niets |
| Zoekvoorstellen, filterresultaat, sortering | bij elke toets of tik: hoort er meteen te staan (emil, poort) |
| Keuzevakken, munttegels, randen van velden | een keuze staat er meteen |
| Stippen onder de galerij | lopen al met de vinger mee |
| Kopieer naar Gekopieerd | wisselt meteen; de knop is vanaf het begin zo breed als de langste tekst (`vaste-maat`) |
| "Even geduld" en de knop op de kassa | geen grijze vlakken of glans: de pagina's komen kant en klaar van de server |
| Van pagina naar pagina | volle paginalading tussen zones, niets forceren |
| Rubberband aan het eind van een rij | Justin besloot nog niet over doorschietend scrollen |
| Kaarten die na elkaar binnenkomen | choreograph: geen optocht op een pagina die iemand vaak ziet |

## Weggehaald

| Wat | Waarom |
|---|---|
| Automatisch doorlopen van "Kijk binnenin" met zijn lijntje | opende elke 6 s een uitklapper en verschoof daarmee de pagina onder wie las (gemeten: tot 0,019 per keer op de telefoon) |
| Bewegend varken op Mijn account | Paper: alleen in het paneel |
| Draaiend pijltje in het megamenu | Paper: het pijltje blijft gelijk |
| Schuivende pijl bij aanwijzen van een link | te vaak gezien, zegt niets |
| Zachte rand om velden, keuzevakken en schaduw van de recensiekaart | overgang op `box-shadow` kost tekenwerk en vertraagt het antwoord |
| `next/dynamic` bij vensters | React hield elk venster 300 ms tegen; `ui/Later.tsx` doet dat niet |

## Goed om te weten

- Browsers zonder ondersteuning voor `@starting-style` of `::details-content` openen alles gewoon meteen.
- Zolang een venster open is blijft de plek van de schuifbalk vrij (`scrollbar-gutter`). Daardoor staat de pagina eronder stil.
- Een knop met een tikvlak dat groter is dan hijzelf (`after:absolute` over een hele kaart) krijgt geen `indruk`: tijdens het drukken krimpt dat vlak dan mee en mist de tik. Gebruik `group` op de knop en `indruk-groep` op het rondje.
- Nieuw venster: gebruik `Paneel`. Nieuwe rij: `Slider` of `VeegRij`.
