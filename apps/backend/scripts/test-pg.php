<?php

/*
 * The PostgreSQL test plane, parallel (multi-tenancy speedup).
 *
 * Each pest --parallel worker gets its own database via TEST_TOKEN
 * (tests/bootstrap.php maps DB_DATABASE_{TEST_TOKEN}); this runner
 * creates those databases first and drops them after, so a run leaves
 * nothing behind. Each worker runs its own migrate:fresh on first use
 * (RefreshDatabase). Serial runs (scripts/test.sh with the pgsql env)
 * keep using the shared DB_DATABASE unchanged.
 *
 * Usage (inside the app container):
 *   php scripts/test-pg.php [processes]
 */

$processes = max(2, (int) ($argv[1] ?? 4));
$host = getenv('DB_HOST') ?: 'postgres';
$port = (string) (getenv('DB_PORT') ?: '5432');
$database = getenv('DB_DATABASE') ?: 'baxela_backend';
$user = getenv('DB_USERNAME') ?: 'baxela';
$password = getenv('DB_PASSWORD') ?: 'password';

$admin = new PDO(
    sprintf('pgsql:host=%s;port=%s;dbname=postgres', $host, $port),
    $user,
    $password,
    [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION],
);

// Identifier-safe: the database name comes from the operator's env, but
// quote it anyway so a dash or keyword cannot break the statements.
$q = static fn (string $name): string => '"'.str_replace('"', '""', $name).'"';

echo "Creating {$processes} per-worker databases...\n";

for ($i = 1; $i <= $processes; $i++) {
    $name = $database.'_'.$i;

    $exists = $admin->query(
        'SELECT 1 FROM pg_database WHERE datname = '.$admin->quote($name)
    )->fetchColumn();

    if ($exists !== false) {
        // A left-behind database from a crashed run: connections may hold
        // it. Terminate them so the drop/recreate is unconditional.
        $admin->exec(sprintf(
            'SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = %s AND pid <> pg_backend_pid()',
            $admin->quote($name),
        ));
        $admin->exec('DROP DATABASE '.$q($name));
    }

    $admin->exec('CREATE DATABASE '.$q($name));
    echo "  {$name} ready.\n";
}

$env = array_merge($_ENV, $_SERVER, [
    'DB_CONNECTION' => 'pgsql',
    'DB_HOST' => $host,
    'DB_PORT' => $port,
    'DB_DATABASE' => $database,
    'DB_USERNAME' => $user,
    'DB_PASSWORD' => $password,
]);

foreach ($env as $key => $value) {
    if (is_string($value) || is_null($value)) {
        putenv($key.'='.((string) $value));
        $_ENV[$key] = $value;
        $_SERVER[$key] = $value;
    }
}

passthru(
    'php -d memory_limit=1G vendor/bin/pest --parallel --processes='.escapeshellarg((string) $processes),
    $result,
);

echo "\nDropping per-worker databases...\n";

for ($i = 1; $i <= $processes; $i++) {
    $name = $database.'_'.$i;
    $admin->exec(sprintf(
        'SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = %s AND pid <> pg_backend_pid()',
        $admin->quote($name),
    ));
    $admin->exec('DROP DATABASE IF EXISTS '.$q($name));
}

exit($result);
