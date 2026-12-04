<?php

namespace Modules\Content\Actions\Admin\PostComment;

use Illuminate\Pagination\LengthAwarePaginator;
use Modules\Content\Models\PostComment;
use Modules\Content\Schemas\Post\PostSchema;
use Modules\Content\Schemas\PostComment\PostCommentSchema as Schema;
use Modules\Core\Utils\Pagination;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\QueryBuilder;

class ListPostCommentAction extends AbstractPostCommentAction
{
    public function handle(): LengthAwarePaginator
    {
        $comments = QueryBuilder::for(PostComment::class)
            ->allowedFilters(
                AllowedFilter::exact(Schema::STATUS),
                AllowedFilter::callback(Schema::USER_ID, function ($query, mixed $value): void {
                    $query->whereIn(Schema::USER_ID, $this->filterIds($value));
                }),
                AllowedFilter::callback(Schema::LANGUAGE_ID, function ($query, mixed $value): void {
                    $query->whereIn(Schema::LANGUAGE_ID, $this->filterIds($value));
                }),
                AllowedFilter::callback(Schema::POST_ID, function ($query, mixed $value): void {
                    $query->whereIn(Schema::POST_ID, $this->filterIds($value));
                }),
            )
            ->allowedSorts(
                Schema::CREATED_AT,
                Schema::STATUS,
            )
            ->select([
                Schema::TABLE.'.'.Schema::ID,
                Schema::TABLE.'.'.Schema::POST_ID,
                Schema::TABLE.'.'.Schema::LANGUAGE_ID,
                Schema::TABLE.'.'.Schema::USER_ID,
                Schema::TABLE.'.'.Schema::PARENT_ID,
                Schema::TABLE.'.'.Schema::BODY,
                Schema::TABLE.'.'.Schema::STATUS,
                Schema::TABLE.'.'.Schema::CREATED_AT,
                Schema::TABLE.'.'.Schema::UPDATED_AT,
            ])
            ->with(Schema::RES_POST.'.'.PostSchema::RES_TRANSLATIONS)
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
