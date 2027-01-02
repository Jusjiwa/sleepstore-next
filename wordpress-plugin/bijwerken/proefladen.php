<?php
/** wp --skip-plugins=sleepstore-core --require=proefladen.php ... : laadt de versie in SSC_KLAAR in plaats van die op de winkel. */
WP_CLI::add_wp_hook('plugins_loaded', fn() => require_once getenv('SSC_KLAAR') . '/sleepstore-core.php', 1);
