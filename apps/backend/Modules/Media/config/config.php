<?php

return [
    'name' => 'Media',

    // Generation-first coordination (multi-tenancy §6.4). All expiry
    // decisions use the DB clock; these are only lease durations.
    'locks' => [
        'lease_ttl_seconds' => (int) env('MEDIA_LEASE_TTL_SECONDS', 300),
        'acquire_timeout_seconds' => (int) env('MEDIA_LEASE_ACQUIRE_TIMEOUT_SECONDS', 10),
        'claim_grace_seconds' => (int) env('MEDIA_OUTBOX_CLAIM_GRACE_SECONDS', 300),
    ],
];
