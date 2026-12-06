<?php

use Modules\Builder\Gateways\LayoutGateway;
use Modules\Builder\Layout\BindingQueryValidator;
use Modules\Builder\Layout\DocumentValidator;
use Modules\Builder\Layout\RichTextValidator;
use Modules\Builder\Transfer\BuilderTransfer;

return [
    'name' => 'Builder',

    // Layout gateway contract (plan §6.2), implemented by
    // Modules\Builder\Gateways\LayoutGateway.
    'layout_gateway' => LayoutGateway::class,

    // Binding resolution budget (plan §3.4): statements of the
    // providers are bounded by these; they do not bound the request.
    'bindings' => [
        'provider_timeout_ms' => (int) env('BUILDER_BINDING_PROVIDER_TIMEOUT_MS', 1500),
        'deadline_ms' => (int) env('BUILDER_BINDING_DEADLINE_MS', 2500),
    ],

    // Test-only fault provider (plan §12 H): bound only here.
    'test_faults' => (bool) env('BUILDER_TEST_FAULTS', false),

    // A store can hold at most this many templates (plan §4.3).
    'max_templates' => 200,

    'validator' => DocumentValidator::class,
    'binding_query_validator' => BindingQueryValidator::class,
    'rich_text_validator' => RichTextValidator::class,

    // Data-transfer standard registration (plan §7.4) — picked up by
    // the Transfer module's registry (see docs/transfer.md).
    'transfer' => [
        'class' => BuilderTransfer::class,
    ],
];
