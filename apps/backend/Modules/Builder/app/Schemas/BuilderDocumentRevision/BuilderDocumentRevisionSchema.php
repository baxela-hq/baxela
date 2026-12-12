<?php

namespace Modules\Builder\Schemas\BuilderDocumentRevision;

use Modules\Builder\Schemas\Module;
use Modules\Core\Schemas\Shared\PkAndTimestampsTrait;

class BuilderDocumentRevisionSchema
{
    use PkAndTimestampsTrait;

    public const string TABLE = Module::DB_PREFIX.'document_revisions';

    public const string DOCUMENT_ID = 'document_id';

    public const string REVISION = 'revision';

    public const string BLOCKS = 'blocks';

    public const string AUTHOR_ID = 'author_id';

    /** Snapshots kept per document; older ones pruned on save (Phase 4E). */
    public const int KEEP = 20;
}
