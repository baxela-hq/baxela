<?php

namespace Modules\Builder\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Builder\Schemas\BuilderDocumentRevision\BuilderDocumentRevisionSchema;
use Modules\Core\Models\Traits\TenantScopedTrait;

/**
 * One publish snapshot of a builder document (Phase 4E). Written by
 * the layout gateway inside the save transaction; pruned to the
 * latest self::KEEP per document on each save.
 *
 * @property int $id
 * @property int $tenant_id
 * @property int $document_id
 * @property int $revision
 * @property string $blocks
 * @property int|null $author_id
 * @property CarbonInterface $created_at
 */
class BuilderDocumentRevision extends Model
{
    use TenantScopedTrait;

    protected $table = BuilderDocumentRevisionSchema::TABLE;

    public $timestamps = false;

    protected $fillable = [
        BuilderDocumentRevisionSchema::DOCUMENT_ID,
        BuilderDocumentRevisionSchema::REVISION,
        BuilderDocumentRevisionSchema::BLOCKS,
        BuilderDocumentRevisionSchema::AUTHOR_ID,
        BuilderDocumentRevisionSchema::CREATED_AT,
    ];

    protected function casts(): array
    {
        return [
            BuilderDocumentRevisionSchema::REVISION => 'integer',
            BuilderDocumentRevisionSchema::CREATED_AT => 'datetime',
        ];
    }

    /** @return BelongsTo<BuilderDocument, $this> */
    public function document(): BelongsTo
    {
        return $this->belongsTo(BuilderDocument::class, BuilderDocumentRevisionSchema::DOCUMENT_ID, BuilderDocumentSchema::ID);
    }
}
