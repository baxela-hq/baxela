<?php

namespace Modules\Content\Tests\Support;

use Illuminate\Support\Str;
use Modules\Core\Contracts\Gateways\Media\DTOs\CreateMediaInput;
use Modules\Core\Contracts\Gateways\Media\DTOs\CreateMediaOutput;
use Modules\Core\Contracts\Gateways\Media\DTOs\MediaDto;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Media\Models\Media;
use Modules\Media\Support\MediaGenerationRegistry;
use Modules\Media\Support\MediaObjectKey;

/**
 * Records generation/row lock calls (plan §12 media-lock matrix).
 * Delegates everything to the real gateway.
 */
class SpyMediaGateway implements MediaGatewayInterface
{
    /** @var list<int> */
    public array $generationCalls = [];

    /** @var list<int> */
    public array $rowCalls = [];

    public function __construct(private readonly MediaGatewayInterface $real) {}

    public function reset(): void
    {
        $this->generationCalls = [];
        $this->rowCalls = [];
    }

    public function create(CreateMediaInput $input): ?CreateMediaOutput
    {
        return $this->real->create($input);
    }

    public function delete(string $id): bool
    {
        return $this->real->delete($id);
    }

    public function findById(int|string $id): ?MediaDto
    {
        return $this->real->findById($id);
    }

    public function upsertLocal(string $sourcePath, string $targetPath, ?int $folderId = null, ?int $actorId = null): ?CreateMediaOutput
    {
        return $this->real->upsertLocal($sourcePath, $targetPath, $folderId, $actorId);
    }

    public function getFolderIdByPath(string $path): ?int
    {
        return $this->real->getFolderIdByPath($path);
    }

    public function getVariantsByIds(array $mediaIds): array
    {
        return $this->real->getVariantsByIds($mediaIds);
    }

    public function mediaLockKinds(array $mediaIds): array
    {
        return $this->real->mediaLockKinds($mediaIds);
    }

    public function withGenerationLock(int|string $mediaId, callable $work): mixed
    {
        $this->generationCalls[] = (int) $mediaId;

        return $this->real->withGenerationLock($mediaId, $work);
    }

    public function withReferenceRowLock(int|string $mediaId, callable $work): mixed
    {
        $this->rowCalls[] = (int) $mediaId;

        return $this->real->withReferenceRowLock($mediaId, $work);
    }

    // ---- fixture factories (media states of plan §3.6) ----

    public static function generationMedia(): int
    {
        $path = MediaObjectKey::build(1, hash('sha256', uniqid('', true)), 'jpg');
        $media = Media::factory()->create(['path' => $path, 'user_id' => auth()->id() ?? 1]);
        app(MediaGenerationRegistry::class)->insertEligible($path);

        return (int) $media->getKey();
    }

    public static function stagingMedia(): int
    {
        $media = Media::factory()->create([
            'path' => '.staging/media/'.(string) Str::uuid().'.png',
            'user_id' => auth()->id() ?? 1,
        ]);

        return (int) $media->getKey();
    }

    public static function legacyMedia(): int
    {
        $media = Media::factory()->create(['path' => 'images/source.jpg', 'user_id' => auth()->id() ?? 1]);

        return (int) $media->getKey();
    }

    public static function retiredMedia(): int
    {
        $path = MediaObjectKey::build(1, hash('sha256', uniqid('', true)), 'jpg');
        $media = Media::factory()->create(['path' => $path, 'user_id' => auth()->id() ?? 1]);
        $registry = app(MediaGenerationRegistry::class);
        $registry->insertEligible($path);
        $registry->retire($path);

        return (int) $media->getKey();
    }
}
