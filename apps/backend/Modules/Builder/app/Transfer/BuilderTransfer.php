<?php

namespace Modules\Builder\Transfer;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Modules\Builder\Actions\Admin\Template\CreateTemplateAction;
use Modules\Builder\Actions\Admin\Template\UpdateTemplateAction;
use Modules\Builder\Models\BuilderTemplate;
use Modules\Builder\Schemas\BuilderTemplate\BuilderTemplateSchema;
use Modules\Builder\Schemas\BuilderTemplate\BuilderTemplateStatusEnum;
use Modules\Builder\Schemas\Module;
use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;
use Modules\Core\Contracts\Gateways\Layout\LayoutGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutTarget;
use Modules\Core\Contracts\Gateways\Transfer\DTOs\ImportOptions;
use Modules\Core\Contracts\Gateways\Transfer\DTOs\ImportResult;
use Modules\Core\Contracts\Gateways\Transfer\DTOs\TransferSection;
use Modules\Core\Contracts\Gateways\Transfer\ModuleTransferInterface;
use Modules\Core\Contracts\Gateways\Transfer\TransferRemapInterface;
use Modules\Core\Contracts\Gateways\Transfer\TransferStrategyEnum;
use Modules\Core\Exceptions\Transfer\TransferLockSessionLostException;
use Modules\Core\Support\Layout\Exceptions\InvalidLayoutException;
use Modules\Core\Support\Transfer\StoreScopedIdImport;
use Throwable;

/**
 * Builder module's data-transfer implementation (plan §7.4): the
 * templates section. Rows are the template create shape
 * `{name, status, thumbnail_media_id, layout}` with the layout as
 * JSON text; import matches existing templates by (normalized) name,
 * honours update/skip, replays through the template actions, and
 * records the id in the remap ledger (`builder`, `templates`).
 *
 * The layout member follows the same three-case rule as page layouts
 * (string saves, explicit null deletes, absent leaves untouched);
 * the thumbnail resolves through `StoreScopedIdImport` like any
 * store-scoped media reference (nulled with a warning when it does
 * not resolve — templates keep importing without their thumbnail).
 */
final class BuilderTransfer implements ModuleTransferInterface
{
    public const string SECTION_TEMPLATES = 'templates';

    public function __construct(
        private CreateTemplateAction $createTemplate,
        private UpdateTemplateAction $updateTemplate,
        private LayoutGatewayInterface $layouts,
        private StoreScopedIdImport $scopedIds,
        private TransferRemapInterface $remaps,
    ) {}

    public function sections(): array
    {
        return [TransferSection::full(self::SECTION_TEMPLATES)];
    }

    public function exportRows(string $section): array
    {
        if ($section !== self::SECTION_TEMPLATES) {
            throw new \InvalidArgumentException("Unknown section [{$section}].");
        }

        $rows = [];
        BuilderTemplate::query()
            ->orderBy(BuilderTemplateSchema::ID)
            ->chunkById(200, function ($templates) use (&$rows): void {
                foreach ($templates as $template) {
                    $rows[] = [
                        self::KEY_SOURCE_ID => (int) $template->getKey(),
                        self::KEY_PAYLOAD => [
                            BuilderTemplateSchema::NAME => $template->{BuilderTemplateSchema::NAME},
                            BuilderTemplateSchema::STATUS => $template->{BuilderTemplateSchema::STATUS}->value,
                            BuilderTemplateSchema::THUMBNAIL_MEDIA_ID => $template->{BuilderTemplateSchema::THUMBNAIL_MEDIA_ID} !== null
                                ? (int) $template->{BuilderTemplateSchema::THUMBNAIL_MEDIA_ID}
                                : null,
                            'layout' => $this->layouts
                                ->find(LayoutTarget::template((int) $template->getKey()))
                                ?->toJson(),
                        ],
                    ];
                }
            });

        return $rows;
    }

    public function importRows(string $section, array $rows, ImportOptions $options): ImportResult
    {
        if ($section !== self::SECTION_TEMPLATES) {
            throw new \InvalidArgumentException("Unknown section [{$section}].");
        }

        $result = ImportResult::empty();

        foreach ($rows as $index => $row) {
            $label = self::SECTION_TEMPLATES.'['.($index + 1).']';
            $payload = $row[self::KEY_PAYLOAD] ?? null;
            $sourceId = $row[self::KEY_SOURCE_ID] ?? null;

            if (! is_array($payload)) {
                $result->recordFailed($label.': invalid_row');

                continue;
            }

            $validator = Validator::make($payload, [
                BuilderTemplateSchema::NAME => ['required', 'string', 'max:255'],
                BuilderTemplateSchema::STATUS => ['required', 'string', 'in:draft,published'],
                BuilderTemplateSchema::THUMBNAIL_MEDIA_ID => ['nullable', 'integer'],
            ]);
            if ($validator->fails()) {
                $result->recordFailed($label.': '.$validator->errors()->first());

                continue;
            }

            try {
                $name = self::normalizeName($payload[BuilderTemplateSchema::NAME]);
                $status = BuilderTemplateStatusEnum::from($payload[BuilderTemplateSchema::STATUS]);
                $thumbnailSourceId = $payload[BuilderTemplateSchema::THUMBNAIL_MEDIA_ID] ?? null;

                // Thumbnail through the store-scoped resolver: unresolved
                // media nulls with its warning, never guesses a number.
                $thumbnailId = null;
                if ($thumbnailSourceId !== null) {
                    $resolution = $this->scopedIds->resolveMedia($options, (int) $thumbnailSourceId);
                    if ($resolution->warning !== null) {
                        $result->warn($resolution->warning);
                    }
                    $thumbnailId = $resolution->failed() ? null : $resolution->localId;
                }

                // Layout case (§7.4 three-case rule).
                $hasLayoutKey = array_key_exists('layout', $payload);
                $layoutKind = 'absent';
                $document = null;
                if ($hasLayoutKey && $payload['layout'] !== null) {
                    if (! is_string($payload['layout'])) {
                        $result->recordFailed($label.': layout_invalid:layout_json');

                        continue;
                    }
                    try {
                        $document = LayoutDocument::fromJson($payload['layout']);
                    } catch (InvalidLayoutException) {
                        $result->recordFailed($label.': layout_invalid:layout_json');

                        continue;
                    }
                    $failure = $this->scopedIds->resolveLayoutTree($document, $options, $result);
                    if ($failure !== null) {
                        $result->recordFailed($label.': '.$failure);

                        continue;
                    }
                    $layoutKind = 'save';
                } elseif ($hasLayoutKey) {
                    $layoutKind = 'delete';
                }

                $existing = BuilderTemplate::query()
                    ->where(BuilderTemplateSchema::NAME, $name)
                    ->first();

                if ($existing !== null && $options->strategy === TransferStrategyEnum::SKIP) {
                    $this->recordRemap($options, $sourceId, (int) $existing->getKey());
                    $result->warn('layout_untouched');
                    $result->recordSkipped();

                    continue;
                }

                if ($options->dryRun) {
                    $existing !== null ? $result->recordUpdated() : $result->recordCreated();
                    $result->warn(match ($layoutKind) {
                        'save' => 'layout_saved',
                        'delete' => 'layout_deleted',
                        default => 'layout_untouched',
                    });

                    continue;
                }

                $created = $existing === null;
                $templateId = (int) DB::transaction(function () use ($existing, $name, $status, $thumbnailId, $document, $layoutKind): int {
                    if ($existing === null) {
                        $created = $this->createTemplate->handle(
                            $name,
                            $status,
                            $thumbnailId,
                            $document ?? self::emptyDocument(),
                        );
                        $templateId = (int) $created['template']->getKey();

                        if ($layoutKind === 'delete') {
                            $this->layouts->delete(LayoutTarget::template($templateId));
                        }

                        return $templateId;
                    }

                    $templateId = (int) $existing->getKey();
                    BuilderTemplate::query()->lockForUpdate()->findOrFail($templateId);

                    $target = LayoutTarget::template($templateId);
                    $current = $this->layouts->find($target);
                    $currentDocument = $current ?? self::emptyDocument();

                    $existingThumbnail = $existing->{BuilderTemplateSchema::THUMBNAIL_MEDIA_ID} !== null
                        ? (int) $existing->{BuilderTemplateSchema::THUMBNAIL_MEDIA_ID}
                        : null;
                    $fieldsChanged = $existing->{BuilderTemplateSchema::NAME} !== $name
                        || $existing->{BuilderTemplateSchema::STATUS} !== $status
                        || $existingThumbnail !== $thumbnailId;

                    if ($layoutKind === 'save') {
                        $this->updateTemplate->handle(
                            $templateId,
                            $name,
                            $status,
                            $thumbnailId,
                            $document,
                            $current !== null ? $current->revision : 0,
                        );
                    } elseif ($fieldsChanged) {
                        // Null/absent keep the current document: replay
                        // the field update with it, then delete below
                        // for the null case.
                        $this->updateTemplate->handle(
                            $templateId,
                            $name,
                            $status,
                            $thumbnailId,
                            $currentDocument,
                            $current !== null ? $current->revision : 0,
                        );
                    }

                    if ($layoutKind === 'delete') {
                        $this->layouts->delete($target);
                    }

                    return $templateId;
                });

                $this->recordRemap($options, $sourceId, $templateId);
                $result->warn(match ($layoutKind) {
                    'save' => 'layout_saved',
                    'delete' => 'layout_deleted',
                    default => 'layout_untouched',
                });

                $created ? $result->recordCreated() : $result->recordUpdated();
            } catch (InvalidLayoutException $e) {
                TransferLockSessionLostException::rethrow($e);
                $result->recordFailed($label.': '.$this->scopedIds->rowFailureCode($e));
            } catch (Throwable $e) {
                TransferLockSessionLostException::rethrow($e);
                report($e);
                $result->recordFailed($label.': '.($e->getMessage() !== '' ? $e->getMessage() : class_basename($e)));
            }
        }

        return $result;
    }

    /**
     * Record the source id → local template id mapping (§7.4), keyed
     * by the file's source namespace. Skipped when the row carried no
     * usable source id.
     */
    private function recordRemap(ImportOptions $options, mixed $sourceId, int $localId): void
    {
        if (! is_numeric($sourceId) || (int) $sourceId < 1 || $options->dryRun) {
            return;
        }

        $this->remaps->record(
            $options->sourceInstallation,
            Module::NAME_LOWER,
            self::SECTION_TEMPLATES,
            (int) $sourceId,
            $localId,
        );
    }

    private static function normalizeName(string $name): string
    {
        return trim((string) preg_replace('/\s+/u', ' ', trim($name)));
    }

    private static function emptyDocument(): LayoutDocument
    {
        return LayoutDocument::fromBlocks([], 0);
    }
}
