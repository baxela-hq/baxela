<?php

namespace Modules\Catalog\Actions\Admin\ProductComment;

use Illuminate\Pagination\LengthAwarePaginator;
use Modules\Catalog\Models\ProductComment;
use Modules\Catalog\Schemas\Product\ProductSchema;
use Modules\Catalog\Schemas\ProductComment\ProductCommentSchema as Schema;
use Modules\Catalog\Support\CommentReactionCounts;
use Modules\Core\Utils\Pagination;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\QueryBuilder;

class ListProductCommentAction extends AbstractProductCommentAction
{
    /** @return LengthAwarePaginator<int, ProductComment> */
    public function handle(): LengthAwarePaginator
    {
        $comments = QueryBuilder::for(ProductComment::class)
            ->allowedFilters(
                AllowedFilter::exact(Schema::STATUS),
                AllowedFilter::callback(Schema::USER_ID, function ($query, mixed $value): void {
                    $query->whereIn(Schema::USER_ID, $this->filterIds($value));
                }),
                AllowedFilter::callback(Schema::PRODUCT_ID, function ($query, mixed $value): void {
                    $query->whereIn(Schema::PRODUCT_ID, $this->filterIds($value));
                }),
                AllowedFilter::callback(Schema::LANGUAGE_ID, function ($query, mixed $value): void {
                    $query->whereIn(Schema::LANGUAGE_ID, $this->filterIds($value));
                }),
            )
            ->allowedSorts(
                Schema::CREATED_AT,
                Schema::STATUS,
            )
            ->select([
                Schema::TABLE.'.'.Schema::ID,
                Schema::TABLE.'.'.Schema::PRODUCT_ID,
                Schema::TABLE.'.'.Schema::LANGUAGE_ID,
                Schema::TABLE.'.'.Schema::USER_ID,
                Schema::TABLE.'.'.Schema::PARENT_ID,
                Schema::TABLE.'.'.Schema::BODY,
                Schema::TABLE.'.'.Schema::RATING,
                Schema::TABLE.'.'.Schema::STATUS,
                Schema::TABLE.'.'.Schema::CREATED_AT,
                Schema::TABLE.'.'.Schema::UPDATED_AT,
            ])
            ->withCount(CommentReactionCounts::withCount())
            ->with(Schema::RES_PRODUCT.'.'.ProductSchema::RES_TRANSLATIONS)
            ->orderBy(Schema::TABLE.'.'.Schema::ID, 'desc')
            ->paginate(Pagination::perPage());

        $this->enrichWithUserNames($comments->getCollection());

        return $comments;
    }

    /**
     * @return list<int>
     */
    private function filterIds(mixed $value): array
    {
        $values = is_array($value) ? $value : [$value];

        return collect($values)
            ->flatMap(fn ($item) => explode(',', (string) $item))
            ->map(fn (string $id) => filter_var(trim($id), FILTER_VALIDATE_INT))
            ->filter(fn (int|false $id) => $id !== false && $id > 0)
            ->unique()
            ->values()
            ->all();
    }
}
