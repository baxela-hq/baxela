# Builder module

Template Builder backend (plan: `docs/plans/template-builder.md`, Steps A1–A3).

**Contracts:** canonical block/binding manifests and fixtures live in the repo-root
`contracts/` directory. The dev compose file mounts it read-only at `/var/contracts`
in the `app` service, so `base_path('../../contracts')` resolves identically on the
host and in the container. `php artisan builder:sync-manifests` regenerates the PHP
projections (`block-manifests.php`, `binding-manifests.php`, `rich-text.php`) from it;
`php artisan builder:generate-binding-fixtures [--output-dir=]` regenerates the golden
responses from the live gateways (local/testing only, transactional).
