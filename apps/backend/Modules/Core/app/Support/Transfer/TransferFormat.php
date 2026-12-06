<?php

namespace Modules\Core\Support\Transfer;

/**
 * Contract of the platform module data-transfer file (the import/export
 * standard): one JSON envelope per module, rows carrying the exact JSON
 * payloads the owning module's admin create/update endpoints accept,
 * grouped into sections ordered by dependency — every section may only
 * reference rows of sections before it, so a sequential replay can
 * resolve references as it goes.
 */
final class TransferFormat
{
    public const string FORMAT = 'baxela.module-export';

    public const int VERSION = 1;

    public const string KEY_FORMAT = 'format';

    public const string KEY_MODULE = 'module';

    public const string KEY_VERSION = 'version';

    public const string KEY_EXPORTED_AT = 'exported_at';

    /**
     * Additive v1 envelope key (C1): the exporting installation's public
     * identity. Optional by design — legacy readers ignore unknown keys,
     * and legacy files without it import into the reserved
     * `unidentified` remap namespace.
     */
    public const string KEY_SOURCE_INSTALLATION = 'source_installation';

    // The exporting store's slug (multi-tenancy §6.10): the raw-id
    // shortcut is valid only when the source tenant equals the
    // destination tenant, so imports must know which store exported.
    public const string KEY_SOURCE_TENANT = 'source_tenant';

    /**
     * Additive v1 envelope key (plan §7.4, F64/F65): HMAC-SHA-256 of
     * the canonical envelope without this key, made with a key derived
     * from APP_KEY + the exporting installation's uuid. Optional by
     * design — legacy readers ignore unknown keys, and legacy files
     * without it import as `unverified`.
     */
    public const string KEY_SIGNATURE = 'signature';

    public const string KEY_SECTIONS = 'sections';

    public const string KEY_ENTITY = 'entity';

    public const string KEY_ROWS = 'rows';
}
