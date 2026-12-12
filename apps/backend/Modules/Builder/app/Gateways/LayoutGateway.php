<?php

namespace Modules\Builder\Gateways;

use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use JsonException;
use Modules\Builder\Layout\DocumentValidator;
use Modules\Builder\Models\BuilderBlock;
use Modules\Builder\Models\BuilderDocument;
use Modules\Builder\Models\BuilderDocumentRevision;
use Modules\Builder\Models\BuilderPageType;
use Modules\Builder\Schemas\BuilderBlock\BuilderBlockSchema;
use Modules\Builder\Schemas\BuilderDocument\BuilderDocumentSchema;
use Modules\Builder\Schemas\BuilderDocumentRevision\BuilderDocumentRevisionSchema;
use Modules\Builder\Schemas\BuilderPageType\BuilderPageTypeSchema;
use Modules\Core\Contracts\Gateways\Catalog\CatalogGatewayInterface;
use Modules\Core\Contracts\Gateways\Content\ContentGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutBlock;
use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;
use Modules\Core\Contracts\Gateways\Layout\LayoutGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutMediaReferences;
use Modules\Core\Contracts\Gateways\Layout\LayoutOwner;
use Modules\Core\Contracts\Gateways\Layout\LayoutOwnerKind;
use Modules\Core\Contracts\Gateways\Layout\LayoutTarget;
use Modules\Core\Support\Layout\Exceptions\InvalidLayoutException;
use Modules\Core\Support\Layout\Exceptions\LayoutConflictException;
use Modules\Core\Support\Layout\Exceptions\LayoutCorruptedException;
use Modules\Core\Support\Layout\Exceptions\LayoutTransactionRequiredException;
use stdClass;

/**
 * Layout storage (plan §6.2). The caller opened the transaction and
 * locked the owner row; save/delete/deleteAll refuse to run without
 * one.
 */
class LayoutGateway implements LayoutGatewayInterface
{
    public function __construct(
        private readonly DocumentValidator $validator,
        private readonly LayoutMediaReferences $mediaReferencesExtractor,
        private readonly CatalogGatewayInterface $catalog,
        private readonly ContentGatewayInterface $content,
    ) {}

    public function find(LayoutTarget $target): ?LayoutDocument
    {
        $record = $this->loadRecord($target);

        if ($record === null) {
            return null;
        }

        $document = $this->buildDocument($record);

        $codes = $this->validator->errors($document, $this->pageTypeName($target));
        if ($codes !== []) {
            throw new LayoutCorruptedException(InvalidLayoutException::withCodes($codes));
        }

        return $document;
    }

    public function hasAny(LayoutOwner $owner): bool
    {
        return BuilderDocument::query()
            ->where(BuilderDocumentSchema::OWNER_TYPE, $owner->kind)
            ->where(BuilderDocumentSchema::OWNER_ID, $owner->id)
            ->exists();
    }

    public function save(LayoutTarget $target, LayoutDocument $document, int $expectedRevision): LayoutDocument
    {
        $this->requireTransaction();

        $record = $this->loadRecord($target, lock: true);
        $currentRevision = $record !== null ? (int) $record->{BuilderDocumentSchema::REVISION} : 0;

        if ($currentRevision !== $expectedRevision) {
            throw new LayoutConflictException($currentRevision);
        }

        $this->validator->validate($document, $this->pageTypeName($target));

        $current = $record !== null ? $this->buildDocument($record) : null;
        $this->assertBindingExistence($document, $current);

        try {
            if ($record === null) {
                $record = BuilderDocument::query()->create([
                    BuilderDocumentSchema::OWNER_TYPE => $target->kind(),
                    BuilderDocumentSchema::OWNER_ID => $target->ownerId(),
                    BuilderDocumentSchema::LANGUAGE_ID => $target->languageId,
                    BuilderDocumentSchema::REVISION => 1,
                ]);
                $newRevision = 1;
            } else {
                $newRevision = $currentRevision + 1;
                $record->update([
                    BuilderDocumentSchema::REVISION => $newRevision,
                ]);
            }

            BuilderBlock::query()
                ->where(BuilderBlockSchema::DOCUMENT_ID, $record->getKey())
                ->delete();

            foreach ($document->blocks() as $position => $block) {
                BuilderBlock::query()->create([
                    BuilderBlockSchema::DOCUMENT_ID => $record->getKey(),
                    BuilderBlockSchema::BLOCK_ID => $block->id,
                    BuilderBlockSchema::BLOCK_TYPE => $block->type,
                    BuilderBlockSchema::SCHEMA_VERSION => $block->schemaVersion,
                    BuilderBlockSchema::PROPS => json_encode($block->props, LayoutDocument::ENCODE_FLAGS),
                    BuilderBlockSchema::POSITION => $position,
                ]);
            }

            // Revision snapshot (Phase 4E): same transaction as the
            // save; keep the latest KEEP per document.
            BuilderDocumentRevision::query()->create([
                BuilderDocumentRevisionSchema::DOCUMENT_ID => $record->getKey(),
                BuilderDocumentRevisionSchema::REVISION => $newRevision,
                BuilderDocumentRevisionSchema::BLOCKS => $document->toJson(),
                BuilderDocumentRevisionSchema::AUTHOR_ID => ($authorId = auth()->id()) !== null ? (int) $authorId : null,
                BuilderDocumentRevisionSchema::CREATED_AT => now(),
            ]);

            if ($newRevision > BuilderDocumentRevisionSchema::KEEP) {
                BuilderDocumentRevision::query()
                    ->where(BuilderDocumentRevisionSchema::DOCUMENT_ID, $record->getKey())
                    ->where(BuilderDocumentRevisionSchema::REVISION, '<=', $newRevision - BuilderDocumentRevisionSchema::KEEP)
                    ->delete();
            }
        } catch (QueryException $e) {
            if ($this->isUniqueViolation($e)) {
                throw new LayoutConflictException($currentRevision);
            }
            throw $e;
        }

        return $document->withRevision($newRevision);
    }

    public function delete(LayoutTarget $target): void
    {
        $this->requireTransaction();

        $record = $this->loadRecord($target);
        if ($record !== null) {
            BuilderBlock::query()
                ->where(BuilderBlockSchema::DOCUMENT_ID, $record->getKey())
                ->delete();
            $record->delete();
        }
    }

    public function deleteAll(LayoutOwner $owner): void
    {
        $this->requireTransaction();

        $records = BuilderDocument::query()
            ->where(BuilderDocumentSchema::OWNER_TYPE, $owner->kind)
            ->where(BuilderDocumentSchema::OWNER_ID, $owner->id)
            ->get();

        foreach ($records as $record) {
            BuilderBlock::query()
                ->where(BuilderBlockSchema::DOCUMENT_ID, $record->getKey())
                ->delete();
            $record->delete();
        }
    }

    public function mediaReferences(LayoutOwner $owner): array
    {
        $ids = [];
        $records = BuilderDocument::query()
            ->where(BuilderDocumentSchema::OWNER_TYPE, $owner->kind)
            ->where(BuilderDocumentSchema::OWNER_ID, $owner->id)
            ->get();

        foreach ($records as $record) {
            $document = $this->buildDocument($record);
            $ids = array_merge($ids, $this->mediaReferencesExtractor->extract($document));
        }

        $ids = array_values(array_unique(array_map('intval', $ids)));
        sort($ids);

        return $ids;
    }

    /**
     * The page-type string behind a page_type target (e.g.
     * "products.list:top"), so save-time validation can key the
     * site-page label rules on the type suffix. Null for every other
     * owner kind.
     */
    private function pageTypeName(LayoutTarget $target): ?string
    {
        if ($target->kind() !== LayoutOwnerKind::PageType) {
            return null;
        }

        $typeRow = BuilderPageType::query()->find($target->ownerId());

        return $typeRow === null ? null : (string) $typeRow->{BuilderPageTypeSchema::TYPE};
    }

    private function requireTransaction(): void
    {
        if (DB::transactionLevel() < 1) {
            throw new LayoutTransactionRequiredException('Layout gateway writes require an open transaction.');
        }
    }

    private function loadRecord(LayoutTarget $target, bool $lock = false): ?BuilderDocument
    {
        $query = BuilderDocument::query()
            ->where(BuilderDocumentSchema::OWNER_TYPE, $target->kind())
            ->where(BuilderDocumentSchema::OWNER_ID, $target->ownerId());

        if ($target->kind() === LayoutOwnerKind::Template) {
            $query->whereNull(BuilderDocumentSchema::LANGUAGE_ID);
        } else {
            $query->where(BuilderDocumentSchema::LANGUAGE_ID, $target->languageId);
        }

        if ($lock) {
            $query->lockForUpdate();
        }

        return $query->first();
    }

    private function buildDocument(BuilderDocument $record): LayoutDocument
    {
        $blocks = BuilderBlock::query()
            ->where(BuilderBlockSchema::DOCUMENT_ID, $record->getKey())
            ->orderBy(BuilderBlockSchema::POSITION)
            ->get()
            ->map(function (BuilderBlock $row): LayoutBlock {
                try {
                    $props = json_decode((string) $row->{BuilderBlockSchema::PROPS}, false, 512, JSON_THROW_ON_ERROR);
                } catch (JsonException $e) {
                    throw new LayoutCorruptedException($e);
                }
                if (! $props instanceof stdClass) {
                    throw new LayoutCorruptedException;
                }

                return new LayoutBlock(
                    id: (string) $row->{BuilderBlockSchema::BLOCK_ID},
                    type: (string) $row->{BuilderBlockSchema::BLOCK_TYPE},
                    schemaVersion: (int) $row->{BuilderBlockSchema::SCHEMA_VERSION},
                    props: $props,
                );
            })
            ->all();

        return LayoutDocument::fromBlocks($blocks, (int) $record->{BuilderDocumentSchema::REVISION});
    }

    /**
     * New-or-changed binding existence (plan §3.4): an unchanged
     * binding is never re-checked, so a deleted category cannot block
     * later saves.
     */
    private function assertBindingExistence(LayoutDocument $new, ?LayoutDocument $current): void
    {
        $currentBySlot = [];
        if ($current !== null) {
            foreach ($this->validator->bindingDeclarations($current) as $decl) {
                $currentBySlot[$decl['blockId'].':'.$decl['slot']] = [
                    'provider' => $decl['provider'],
                    'query' => $this->canonicalQuery($decl['query']),
                ];
            }
        }

        $codes = [];

        foreach ($this->validator->bindingDeclarations($new) as $decl) {
            $key = $decl['blockId'].':'.$decl['slot'];
            $queryKey = $this->canonicalQuery($decl['query']);
            $previous = $currentBySlot[$key] ?? null;
            $unchanged = $previous !== null
                && $previous['provider'] === $decl['provider']
                && $previous['query'] === $queryKey;
            if ($unchanged) {
                continue;
            }

            $query = $decl['query'];
            $values = $query instanceof stdClass ? get_object_vars($query) : (is_array($query) ? $query : []);

            if ($decl['provider'] === 'catalog.products') {
                $categoryId = $values['category_id'] ?? null;
                if ($categoryId !== null && ! $this->catalog->categoryExists((int) $categoryId)) {
                    $codes[] = 'binding.unresolved:'.$decl['slot'];
                }
                $brandId = $values['brand_id'] ?? null;
                if ($brandId !== null && ! $this->catalog->brandExists((int) $brandId)) {
                    $codes[] = 'binding.unresolved:'.$decl['slot'];
                }
            }

            if ($decl['provider'] === 'content.posts') {
                $slug = $values['category_slug'] ?? null;
                if ($slug !== null && ! $this->content->postCategorySlugExists((string) $slug)) {
                    $codes[] = 'binding.unresolved:'.$decl['slot'];
                }
            }
        }

        if ($codes !== []) {
            throw InvalidLayoutException::withCodes(array_values(array_unique($codes)));
        }
    }

    private function canonicalQuery(mixed $query): string
    {
        return (string) json_encode($query, LayoutDocument::ENCODE_FLAGS);
    }

    private function isUniqueViolation(QueryException $e): bool
    {
        $sqlState = (string) ($e->errorInfo[0] ?? '');
        if ($sqlState === '23505') {
            return true;
        }
        $message = strtolower($e->getMessage());

        return str_contains($message, 'unique constraint') || str_contains($message, 'duplicate key');
    }
}
