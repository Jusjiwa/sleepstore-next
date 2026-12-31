<?php
// Voor de ingebouwde webserver van PHP: php -S 127.0.0.1:8099 -t <proefwinkel> router.php. Alleen voor de proefwinkel.
$f = $_SERVER['DOCUMENT_ROOT'] . parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if (is_file(is_dir($f) ? rtrim($f, '/') . '/index.php' : $f) && $f !== $_SERVER['DOCUMENT_ROOT'] . '/') return false;
$_SERVER['SCRIPT_NAME'] = '/index.php';
require $_SERVER['DOCUMENT_ROOT'] . '/index.php';
