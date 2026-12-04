<?php

/*
 * Test bootstrap (declared in phpunit.xml before the vendor autoloader).
 *
 * Per-worker PostgreSQL test databases (multi-tenancy speedup): pest
 * --parallel exports a distinct TEST_TOKEN per worker process, and four
 * workers sharing one database cannot run concurrently — every schema
 * change collides. Mapping each worker to its own database
 * (`{DB_DATABASE}_{TEST_TOKEN}`) lets the pgsql plane run in parallel
 * exactly like the sqlite one. Serial runs (no TEST_TOKEN) are untouched
 * and keep using the shared database.
 *
 * Written into $_ENV/$_SERVER (not putenv) because Laravel's env reader
 * consults those arrays.
 */

$connection = $_ENV['DB_CONNECTION'] ?? $_SERVER['DB_CONNECTION'] ?? null;
$token = getenv('TEST_TOKEN') ?: ($_ENV['TEST_TOKEN'] ?? $_SERVER['TEST_TOKEN'] ?? null);
$database = $_ENV['DB_DATABASE'] ?? $_SERVER['DB_DATABASE'] ?? null;

if ($connection === 'pgsql' && $token !== null && $token !== '' && is_string($database) && $database !== '') {
    $perWorker = $database.'_'.$token;
    $_ENV['DB_DATABASE'] = $perWorker;
    $_SERVER['DB_DATABASE'] = $perWorker;
}

require __DIR__.'/../vendor/autoload.php';
