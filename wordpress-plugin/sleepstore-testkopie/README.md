# Slot voor een testkopie van de winkel

`sleepstore-testkopie.php` houdt een kopie van sleepstore.sr binnen: geen mail, geen WhatsApp, geen webhooks naar kassa of
boekhouding, geen tracking. Op `sleepstore.sr` zelf doet het bestand niets.

## Volgorde

1. Maak de kopie bij Cloudways (Staging Management). **Open hem nog niet**: het eerste bezoek start achtergrondtaken.
2. Zet `sleepstore-testkopie.php` via SFTP of SSH in `wp-content/mu-plugins/` van de kopie (map aanmaken als die er niet is).
3. Zet in `wp-config.php` van de kopie, boven "That's all":

```php
define('WP_ENVIRONMENT_TYPE', 'staging');   // zonder deze regel denkt WordPress dat dit de echte winkel is
define('SLEEPSTORE_TEST_MAIL', '');         // eigen adressen die wel mail krijgen, ook via Elastic Email
define('SLEEPSTORE_WA_ONLY', '');           // eigen nummers met landcode die wel WhatsApp krijgen
define('SLEEPSTORE_CORE_SECRET', '');       // minstens 32 tekens, anders dan op de echte winkel
// SLEEPSTORE_WA_MODE weglaten tot het nieuwe nummer er is
```

4. Zoek naar code die buiten WordPress om verbinding maakt, want die houdt het slot niet tegen:
   `grep -rlE "curl_exec|fsockopen|stream_socket_client" wp-content/plugins wp-content/themes`.
   Wat daar uitkomt en naar buiten praat: plugin uitzetten op de kopie.
5. Open nu pas de kopie. In het beheer staat een rode balk "TESTKOPIE".
6. SleepStore Core installeren. Daarna WooCommerce, SleepStore: alleen de **proefronde** van de nummerlijst.

Klik op de kopie nooit op "Dit is de echte winkel" (tab Instellingen van SleepStore). Zonder die klik stuurt Core zelf ook niets naar klanten.

## Wat op de kopie niet te testen is

Het slot houdt ook deze verzoeken aan Meta tegen: een foto of pdf uit WhatsApp ophalen, een pdf klaarzetten om te versturen, en antwoorden aan nummers
die niet in `SLEEPSTORE_WA_ONLY` staan. Betaalbewijs via WhatsApp en de factuur of kassabon via WhatsApp test je dus lokaal, met nepverzending.

## Nooit

* **Nooit Push** in Cloudways van de kopie naar de echte winkel: dat overschrijft nieuwe bestellingen.
* Nooit `tests/login-test.php` of `modules/test.php` van SleepStore Core op de kopie: die wissen klanten en bestellingen.
* Geen geheimen in deze repository, die is openbaar.

## Test

In de proefwinkel op localhost, met het slot in `mu-plugins`: `wp eval-file test.php`. Er gaat niets echt naar buiten.
