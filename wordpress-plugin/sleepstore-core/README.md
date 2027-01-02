# SleepStore Core

De ene eigen plugin naast WooCommerce. De site praat ermee via `/wp-json/sleepstore/v1`, elk verzoek ondertekend.

| Bestand | Wat |
|---|---|
| `sleepstore-core.php` | Start, routes, handtekening, Mijn account |
| `includes/phone.php` | Eén schrijfwijze voor nummers; zelfde regels als `src/lib/phone.ts`, samen getest op `tests/phone-cases.json` |
| `includes/store.php` | Eigen tabellen, instellingen, slot, index van nummers, opruimen |
| `includes/login.php` | Inloggen met een code, bestaande klanten herkennen, nummer en mailadres wijzigen |
| `includes/whatsapp.php` | Versturen via Meta, limieten, kosten, webhook |
| `includes/checkout.php` | Hooguit één bestelling per checkout id |
| `includes/admin.php` | Het SleepStore scherm: tabs, overzicht, instellingen, nummers inlezen |
| `includes/messages.php` | Tab WhatsApp en berichten sturen vanuit een bestelling |
| `modules/<naam>/module.php` | Losse onderdelen, worden vanzelf geladen; schakelaar via `SSC_Store::enabled('<naam>')` |

## Onderdelen (modules)

Alles staat uit tot je het aanzet bij WooCommerce, SleepStore. Uit betekent echt uit: geen haken in WooCommerce en geen routes.
`modules/hulp.php` is de gedeelde basis: tabellen, routes, formulieren.

| Module | Wat | Routes (`/sleepstore/v1`) |
|---|---|---|
| `koersen` | Hoeveel SRD en EUR één dollar is, voor site, kassa en berichten. Legt de koers per bestelling vast | `GET /rates` |
| `voorraadmelding` | Klant laat een WhatsApp nummer achter en krijgt één bericht als een product weer binnen is | `POST /stock-alert` |
| `punten` | Sparen, inwisselen, vervallen, met grootboek en correcties | `GET /me/points`, `POST /me/points/redeem` |
| `recensies` | Recensies zelf invoeren, met cijfer, aantal en als je wilt een foto van de klant. Vraagt op wens één keer per jaar om een recensie via WhatsApp | `GET /reviews` |
| `zoeken` | Waar mensen naar zoeken en wat ze niet vinden, zonder persoonsgegevens | `POST /search-log` |
| `aanbevelingen` | Hoe vaak een aanbeveling is getoond, toegevoegd en betaald, zonder te bewaren van wie | `POST /reco-log` |
| `meta` | Meldt een aankoop bij Meta zodra de betaling is bevestigd, alleen met toestemming van de klant | geen |
| `voorraadlabels` | Op voorraad of niet, en per product aan te zetten: bijna uitverkocht, alleen op echte voorraad | `GET /stock` |
| `onbetaald` | Voorraad van een bestelling van de nieuwe site gaat er pas af na betaling. Waarschuwt als er iets betaald is dat er niet meer is | geen. `SSC_Stock::short($order)` in `voorraadlabels` zegt wat niet meer leverbaar is |
| `betaalbewijs` | Alles op het betaalscherm, en betaalbewijzen uploaden, bekijken en controleren. Zet een bestelling nooit zelf op betaald. Ook via WhatsApp (`whatsapp.php`): bestelnummer plus code koppelt vanzelf, de rest komt onder "Nog te koppelen". Afspraken: `docs/contracts/betaalbewijs.md` | `POST /payment/view`, `/payment/proof`, `/payment/proof/remove`, `GET /me/proofs/:id` |
| `annuleren` | Onbetaalde bestellingen van de nieuwe site: herinnering op dag 6, dag 7 is de laatste dag, de ochtend erna vervalt hij, en de klant kan hem daarna 7 dagen terughalen. Nodig: `betaalbewijs`, en `onbetaald` zodat weer actief maken geen voorraad raakt. Gaat de module uit, dan begint het meekijken opnieuw. Kijkt eerst alleen mee; echt aanzetten met de knop op de tab Betaalbewijzen. Raakt nooit een bestelling van voor het aanzetten, en annuleert nooit zonder dat de klant bericht kreeg. Wacht een dag als de klant aan de kassa staat | `POST /payment/restore` |
| `klanten` | Zet winkelaankopen vanzelf bij het account met dat nummer en die achternaam. Tab Klanten: nummer, mail, bestellingen, accounts en punten rechtzetten | geen, alleen beheer |
| `kassa` | Koersen, klant, punten, voorraadbericht en WhatsApp over een bestelling (`docs/contracts/kassa-berichten.md`) aan de kassa | `/wc-sleepstore/v1/...` |
| `claude` | De eigenaar vraagt Claude in de chat om iets op te zoeken of recht te zetten (MCP met OAuth) | `/claude`, `/claude/token`, `/claude/register`, `/claude/resource` |

### Het scherm in WordPress

Menu SleepStore, met tabs bovenaan. Alleen wat bij de headless site hoort; bestellingen, producten, prijzen en voorraad
blijven in WooCommerce. Elke module zet zijn eigen tab neer met `SSC_Module::section()` en meldt werk met `SSC_Module::todo()`.
De stijl is één klein bestand, `assets/admin.css`, dat alleen op dit scherm laadt.

Het overzicht laat zien of alles werkt: laatste contact van de site en de kassa (hooguit elke 5 minuten bewaard), berichten
die niet aankwamen, onverwachte fouten (alleen de plek in de code), mislukte achtergrondtaken en of de dagelijkse controle draait.

Tab WhatsApp en het blok "WhatsApp naar de klant" bij een bestelling staan in `includes/messages.php`: per soort bericht aan of
uit, de naam van het sjabloon bij Meta, aantallen, kosten en opnieuw sturen. De tekst zelf staat bij Meta vast. De factuur gaat als
PDF mee (geüpload bij Meta, nooit een openbare link) en alleen naar een bevestigd nummer, of nadat de medewerker het nummer nakeek.

### Claude koppelen

Module `claude` maakt van SleepStore Core een connector voor claude.ai. Aanzetten bij Instellingen, daar op Koppelen
klikken (geldt 15 minuten), het adres plakken in Claude, Connectors, eigen connector, en als beheerder kiezen voor alleen meekijken of ook aanpassen.

- Een vaste lijst hulpmiddelen, die dezelfde functies gebruiken als de knoppen in het scherm. Geen SQL, bestanden, wachtwoorden,
  terugbetalingen of verwijderen. Een nieuw hulpmiddel hoort in `SSC_Claude::tools()` met een `do_` functie en een test.
- Alles wat naar Claude gaat, loopt door `mask()`: telefoonnummers en mailadressen deels verborgen. Namen wel, adressen nooit.
- Een wijziging vertelt eerst wat er gebeurt en geeft een code; pas met die code en dezelfde velden gebeurt het. Hooguit 30 per uur,
  in het logboek met "Claude". Een koers wijkt hooguit 20 procent af van gisteren.
- Kies in Claude nooit "altijd toestaan" bij de hulpmiddelen die wijzigen, zeker niet bij `account_overzetten`. Trapt Claude in tekst van
  een klant, dan is die vraag de laatste rem.
- `status` bevat nooit tekst van klanten; een todo waar die in staat geeft ook `'kort'` mee.
- Eén koppeling tegelijk, alleen met claude.ai. Sleutels staan gehasht in `ssc_claude`. Verbreken of module uit werkt meteen.
- De webserver moet `/.well-known/oauth-authorization-server` en `/sleepstore-claude` aan WordPress doorgeven, zonder cache.

### Andere eigen plugins op de shop

| Plugin | Wat ermee |
|---|---|
| Woo SRD Display & Notes (Piralco) | Mag aan blijven tot de nieuwe site live is. Beide gebruiken dezelfde opties `pws_usd_to_srd` en `pws_usd_to_eur`, dus er is altijd één koers. Gaat hij uit, dan toont `koersen` de prijzen en bedragen zelf |
| SleepStore POS Companion | Blijft aan. De code is besloten en deze repo openbaar, dus hij zit niet in deze map. Samenvoegen kan wel: leg `sleepstore-pos.php` uit de repo sleepstore-pos als `modules/kassa/companion.php` in de zip, zet module `kassa` aan en daarna de losse plugin uit. Zelfde tabel, dus de kassa merkt er niets van. Activeer de losse plugin daarna niet opnieuw: WordPress weigert dat met een foutmelding |
| SleepStore Leads | Blijft aan zolang de december site draait. De aanmeldingen zijn over te nemen met een knop bij `voorraadmelding` |

### De kassa

De kassa gebruikt zijn eigen WooCommerce sleutel. In de repo sleepstore-pos zet `WOO_RATES=1` het overnemen van de koersen aan.

### Klanten helpen

Voor de klantenservice, alleen voor wie `manage_woocommerce` heeft. Zoek op nummer, mailadres, naam, klantnummer of
`#bestelnummer`. Elke wijziging vraagt een reden en staat met medewerker en tijd in het logboek van de klant.

- Een gekoppeld nummer telt pas als de klant er zelf een code op invult, binnen 7 dagen.
- Een losgemaakt nummer opent het account niet meer (`staff_unlink`). Na een nieuw mailadres, nieuw of los nummer of
  "Overal uitloggen" moet de klant opnieuw inloggen. Een nieuw mailadres geeft ook bericht aan het oude adres.
- Een bestelling verhuist met haar punten. Is er al ingewisseld, dan weigert het scherm dat als de punten niet kloppen.
- Hoort een nummer of bestelling al bij een ander, dan verandert er niets tot de medewerker dat met een extra vinkje bevestigt.
- Naar een account dat nog geen nummer of mailadres bevestigde gaan geen bestellingen of punten.
- Samenvoegen maakt het nummer van het oude account los en zet het klaar bij het nieuwe, als dat nog geen nummer heeft.
- Punten kunnen nooit onder nul. Accounts van medewerkers zijn hier niet aan te passen.

### Punten gebruiken bij afrekenen

De site stuurt `_ssc_points_use` mee met de bestelling (`docs/contracts/core.md`). Core reserveert de punten vóór de bestelling er is,
achter het slot, en hangt ze eraan zodra hij een nummer heeft. Daarna houdt `settle()` ze gelijk met de bestelling: geannuleerd, mislukt,
weggegooid of alles terug geeft ze terug, weer actief schrijft ze opnieuw af. De korting heet `spaarpunten` en bestaat alleen in dat ene
verzoek; niemand kan hem als code invullen. Een code `ss-…` is voor in de winkel en werkt niet online.

### Spaarpunten, waar de regels vandaan komen

Van Justin: 1 punt per betaalde dollar, 100 punten is 5 dollar, na 14 dagen te gebruiken, vervalt 12 maanden na de laatste
aankoop, code 12 maanden geldig, iedereen begint op nul. Wie zonder account bestelde, kan de punten tot 12 maanden later nog
ophalen (1 januari 2027); de module telt vanaf de betaling. Nog een voorstel: punten over de producten na korting, zonder
verzendkosten, naar beneden afgerond. "Op nul" is het moment
waarop de module voor het eerst aan gaat.

## Instellen (wp-config.php, nooit in de repo)

```php
define('SLEEPSTORE_CORE_SECRET', '...');      // minstens 32 tekens, zelfde als bij de site
define('SLEEPSTORE_WA_MODE', '');             // leeg = uit, 'live' = echt, 'fake' = alleen lokaal
define('SLEEPSTORE_WA_ONLY', '');             // proefnummers met komma's; ingevuld = niemand anders krijgt iets
define('SLEEPSTORE_WA_TOKEN', '...');
define('SLEEPSTORE_WA_PHONE_ID', '...');
define('SLEEPSTORE_WA_APP_SECRET', '...');
define('SLEEPSTORE_WA_NUMBER', '...');     // het nummer zelf: dan gaat de knop "Stuur betaalbewijs via WhatsApp" daarheen. Pas invullen als de webhook werkt
define('SLEEPSTORE_WA_VERIFY_TOKEN', '...');
define('SLEEPSTORE_META_DATASET_ID', '...');  // module meta; leeg = uit
define('SLEEPSTORE_META_TOKEN', '...');
define('SLEEPSTORE_META_TEST_CODE', '');     // ingevuld = alleen naar Test Events bij Meta
define('SLEEPSTORE_PROOF_DIR', '/pad/buiten/public_html'); // map voor betaalbewijzen; weglaten mag als private_html naast public_html staat
```

Betaalbewijzen staan nooit in de webmap: Core weigert zo'n map en zet uploaden dan uit, met een melding op het overzicht.
Neem de map mee in de reservekopie. Uploaden vraagt `post_max_size` van minstens 8 MB, GD en exif.

Webhook bij Meta: `https://<wordpress>/wp-json/sleepstore/v1/wa/webhook`, veld `messages`. Teksten: `sjablonen.md`.
Stuurt een klant STOP, dan gaat zijn toestemming voor aanbiedingen eraf.
Meta stuurt per app naar één adres. Op de live winkel bestaat al een route `sleepstorewa/v1/webhook` van een andere plugin:
zoek eerst uit of die nog gebruikt wordt, en zet het adres niet om zonder overleg.

Stuurt een andere plugin (zoals Meta for WooCommerce) ook `Purchase` naar dezelfde dataset, zet dat daar dan uit voordat `meta` aan gaat:
Meta herkent twee servers die hetzelfde melden niet als dubbel.

## Bijwerken

Altijd met het script in `../bijwerken`, zie de README daar.

## Aanzetten, in deze volgorde

1. Plugin op staging, eerst met WhatsApp uit. Inloggen gaat dan met een code per mail.
   Staging is een kopie met echte klanten. Zet daar `define('WP_ENVIRONMENT_TYPE', 'staging');` en vul `SLEEPSTORE_WA_ONLY`
   met je eigen nummers. Mails van WooCommerce en berichten van andere plugins houdt Core niet tegen: zet die daar zelf uit.
2. WooCommerce, SleepStore: proefronde. Dat telt alleen. Kloppen de aantallen, dan echt vullen.
3. Sjablonen goedgekeurd, sleutels ingevuld, `SLEEPSTORE_WA_MODE` op `live`, zelf een code aanvragen.
4. Bestelberichten één voor één aanzetten. Pas als die werken mag het mailadres bij afrekenen vrij worden.

Zolang stap 2 niet is gedaan, stuurt de plugin geen codes via WhatsApp: vaste klanten zouden dan niet herkend worden.

## Hoe een nummer bij een klant komt

Het vaste kenmerk is het klantnummer van WooCommerce. Een nummer is pas bevestigd na een code, en hoort bij hooguit één
account. `billing_phone` wordt nooit overschreven, behalve als de klant zelf zijn nummer wijzigt (oude waarde in `_ssc_phone_before`).

| Situatie na een goede code | Wat er gebeurt |
|---|---|
| Eerder bevestigd en in 6 maanden gebruikt | Ingelogd |
| Door de winkel gekoppeld, hooguit 7 dagen geleden | Ingelogd |
| Eén account, zelf besteld in 6 maanden, nergens een andere naam, mail of ander nummer | Ingelogd |
| Alleen gastbestellingen van één persoon, hoe lang geleden ook | Vraagt de naam; klopt de achternaam, dan komen de bestellingen mee. Eén kans per nummer |
| Account dat langer stil was, gedeeld nummer, of iets wat niet past | Eén keer extra bewijs: code per mail of een oud bestelnummer |
| Onbekend | Vraagt de naam, nieuw account |

Bij extra bewijs krijgt de site alleen `proof` terug, geen naam of andere hint. Wie het bewijs niet heeft, kan een nieuw
account maken; de oude bestellingen blijven dan bij het oude account. Accounts van medewerkers kunnen hier niet inloggen.
Een bestelling die later aan een klant is gekoppeld (`_ssc_linked`: winkel, samenvoegen, mail) is nooit bewijs dat het nummer
daarop van die klant is. Maakt de winkel een nummer los (logregel `staff_unlink`), dan opent dat nummer het account niet meer, tot de winkel het opnieuw
koppelt of de klant het zelf bevestigt. Die regel blijft bewaard; andere logregels verliezen na een jaar het nummer.

## Routes voor inloggen

`GET /auth/methods`, `POST /auth/start`, `/auth/verify`, `/auth/order`, `/auth/complete`, `/me/phone/start`,
`/me/phone/confirm`, `/me/email/start`, `/me/email/confirm`, `/checkout/resolve`. De browser gebruikt alleen
`POST /api/account/login` van de site; de stappen staan in `src/lib/server/login.ts`.

## Testen

```bash
php tests/phone-test.php                       # nummers, zonder WordPress
wp eval-file .../tests/login-test.php          # alle inlogsituaties
wp eval-file .../tests/parallel-test.php       # gelijktijdige verzoeken
wp eval-file .../tests/telling.php             # alleen lezen: wat bestaande klanten bij inloggen te zien krijgen, in aantallen
```

De proeven `login-test.php` en `parallel-test.php` draaien alleen in een lege proefwinkel op localhost (`WP_ENVIRONMENT_TYPE` local, `SLEEPSTORE_WA_MODE`
fake, eigen waarden voor `SLEEPSTORE_CORE_SECRET` en `SLEEPSTORE_WA_APP_SECRET`). `login-test.php` **wist daar alle klanten en bestellingen**.

De modules hebben hun eigen test. De eerste keer zet het script de modules aan en stopt het; start het daarna nog een keer.

```bash
wp eval-file .../modules/test.php              # alle modules
wp eval-file .../modules/test.php punten       # één module
```

Ook dit script **wist bestellingen, producten, coupons en punten** van de proefwinkel.
