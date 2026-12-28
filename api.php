<?php
/* Ulaz u server. Sav kod, cijene i podaci su u folderu ts_server, van javnog dijela hostinga. */
$s = dirname(__DIR__) . '/ts_server/kod/server.php';
if (PHP_VERSION_ID < 80100 || !is_file($s)) { http_response_code(500); header('Content-Type: application/json; charset=utf-8'); exit(json_encode(['ok' => false, 'greska' => is_file($s) ? 'Potreban je PHP 8.1 ili noviji.' : 'Folder ts_server nije pored foldera public_html.'], JSON_UNESCAPED_UNICODE)); }
require $s;
TS\zahtjev();
