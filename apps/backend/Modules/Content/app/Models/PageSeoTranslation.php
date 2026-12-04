<?php

namespace Modules\Content\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Content\Database\Factories\PageSeoTranslationFactory;
use Modules\Content\Schemas\Page\PageSeoTranslationSchema;
use Modules\Core\Models\Traits\TenantScopedTrait;

/**
 * @property int $id
 * @property int $page_id
 * @property int|null $language_id
 * @property string|null $meta_title
 * @property string|null $meta_description
 * @property string|null $open_graph_title
 * @property string|null $open_graph_description
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 * @property-read Page $page
 */
class PageSeoTranslation extends Model
{
    /** @use HasFactory<PageSeoTranslationFactory> */
    use HasFactory;

    use TenantScopedTrait;

    protected $table = PageSeoTranslationSchema::TABLE;

    protected $fillable = [
        PageSeoTranslationSchema::PAGE_ID,
        PageSeoTranslationSchema::LANGUAGE_ID,
        PageSeoTranslationSchema::META_TITLE,
        PageSeoTranslationSchema::META_DESCRIPTION,
        PageSeoTranslationSchema::OPEN_GRAPH_TITLE,
        PageSeoTranslationSchema::OPEN_GRAPH_DESCRIPTION,
    ];

    protected static function newFactory(): PageSeoTranslationFactory
    {
        return PageSeoTranslationFactory::new();
    }

    /** @return BelongsTo<Page, $this> */
    public function page(): BelongsTo
    {
        return $this->belongsTo(Page::class);
    }
}
