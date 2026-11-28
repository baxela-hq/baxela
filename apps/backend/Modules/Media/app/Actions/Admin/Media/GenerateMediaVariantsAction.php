<?php

namespace Modules\Media\Actions\Admin\Media;

use Illuminate\Support\Facades\Storage;
use Intervention\Image\Drivers\Gd\Driver as GdDriver;
use Intervention\Image\Encoders\JpegEncoder;
use Intervention\Image\Encoders\PngEncoder;
use Intervention\Image\Encoders\WebpEncoder;
use Intervention\Image\ImageManager;
use Modules\Media\Gateways\MediaReferenceLock;
use Modules\Media\Models\Media;
use Modules\Media\Schemas\Media\MediaSchema;
use Modules\Media\Support\MediaDeletionCoordinator;
use Modules\Media\Support\MediaGenerationRegistry;
use Modules\Media\Support\MediaObjectKey;
use Modules\Media\Support\MediaObjectLease;
use RuntimeException;

/**
 * Generates the configured image presets for one media record (gap-C3),
 * serialized by the durable per-key lease of §6.4 instead of a cache lock.
 * The lease is renewed between presets and re-verified on every write; a
 * retired generation or an active deletion intent is never generated into.
 */
class GenerateMediaVariantsAction
{
    public function __construct(
        private readonly MediaObjectLease $leases,
        private readonly MediaGenerationRegistry $generations,
        private readonly MediaDeletionCoordinator $deletions,
        private readonly MediaReferenceLock $referenceLock,
    ) {}

    /**
     * @return string one of: generated|skipped|no-op|locked|failed-permanent
     */
    public function handle(Media $media, bool $force = false): string
    {
        $path = (string) $media->{MediaSchema::PATH};
        $tracked = MediaObjectKey::isValid($path);

        // Legacy rows have no generation record; they still need a durable
        // per-record lease so generation and deletion cannot interleave.
        $key = $tracked
            ? $path
            : 'legacy:'.$media->{MediaSchema::USER_ID}.':'.(int) $media->getKey();

        $hold = $this->leases->acquire($key, (int) config('media.images.lock_ttl_seconds'));

        try {
            return $this->generate($media, $hold, $force, $tracked);
        } finally {
            $this->leases->expireBestEffort($hold);
        }
    }

    /** @param  array{object_key: string, owner_token: string, generation: int}  $hold */
    private function generate(Media $media, array $hold, bool $force, bool $tracked): string
    {
        // Re-check inside the lease: the record may have been deleted while
        // this job waited, and retirement is permanent.
        /** @var Media|null $fresh */
        $fresh = Media::query()->find($media->getKey());

        if ($fresh === null) {
            return 'no-op';
        }

        if (! $this->stillGeneratable($hold, $tracked)) {
            return 'locked';
        }

        $mime = $fresh->{MediaSchema::MIME_TYPE}->value;

        if (! in_array($mime, (array) config('media.images.formats'), true)) {
            return 'skipped';
        }

        $metadata = (array) ($fresh->{MediaSchema::METADATA} ?? []);
        $fingerprint = md5((string) json_encode([
            'presets' => config('media.images.presets'),
            'quality' => config('media.images.quality'),
        ]));

        if (! $force
            && ($metadata['variants_fingerprint'] ?? null) === $fingerprint
            && ($metadata['variants'] ?? []) !== []) {
            return 'skipped';
        }

        $disk = Storage::disk($fresh->{MediaSchema::DISK});

        try {
            $contents = $disk->get($fresh->{MediaSchema::PATH});
        } catch (\Throwable) {
            // Storage outage is retryable — escape to the queue, nothing
            // marked permanent (D4).
            throw new RuntimeException('variant source read failed; retryable');
        }

        // Guard dimensions before any full decode (D3).
        $sourceInfo = @getimagesizefromstring($contents);

        if ($sourceInfo === false) {
            report(new RuntimeException('corrupt image source; permanent'));

            return 'failed-permanent';
        }

        [$sourceWidth, $sourceHeight] = $sourceInfo;

        if ($sourceWidth > (int) config('media.images.max_width')
            || $sourceHeight > (int) config('media.images.max_height')
            || $sourceWidth * $sourceHeight > (int) config('media.images.max_pixels')) {
            report(new RuntimeException('image exceeds configured dimension limits; permanent'));

            return 'failed-permanent';
        }

        $manager = new ImageManager(new GdDriver);

        $published = (array) ($metadata['variants'] ?? []);
        $version = (int) ($metadata['version'] ?? 0) + 1;
        $candidates = [];
        $oldPaths = array_map(
            fn (array $entry): string => (string) ($entry['path'] ?? ''),
            $published,
        );

        foreach ((array) config('media.images.presets') as $name => $preset) {
            if (! $this->stillGeneratable($hold, $tracked)) {
                return 'locked';
            }

            try {
                // Decode per preset: intervention v4's scale mutates the
                // image in place, so a shared instance would shrink each
                // subsequent preset to the previous one's width.
                $image = $manager->decodeBinary($contents);
                $targetWidth = min((int) $preset['width'], $sourceWidth);
                $variant = $image->scaleDown(width: $targetWidth);
                $encoder = $this->encoderFor($mime);
                $encoded = $variant->encode($encoder);
                $variantPath = $this->variantPath(
                    (string) $fresh->{MediaSchema::PATH},
                    (string) $name,
                    $version,
                );

                // A lease that expired between recheck and write must fail
                // closed before touching the filesystem.
                if (! $this->stillGeneratable($hold, $tracked)) {
                    return 'locked';
                }

                $disk->put($variantPath, $encoded->toString());

                $candidates[$name] = [
                    'status' => 'completed',
                    'path' => $variantPath,
                    'size' => strlen($encoded->toString()),
                    'width' => $variant->width(),
                    'height' => $variant->height(),
                ];
            } catch (\Throwable $t) {
                // Partial failure: this preset keeps its previous published
                // entry (never regresses); the failure is reported.
                report(new RuntimeException("preset {$name} failed: {$t->getMessage()}", previous: $t));
            }
        }

        // Every surviving candidate is completed by construction — presets
        // that failed this attempt are simply absent (their previous
        // published entry, if any, keeps serving).
        $completed = $candidates;

        if ($completed === []) {
            // Nothing new completed — the published set never regresses and
            // no absent preset appears (review v2 §3-Problem A).
            return 'failed-permanent';
        }

        $variants = [];
        $newPaths = [];

        foreach ($completed as $name => $entry) {
            $variants[$name] = $entry;
            $newPaths[] = $entry['path'];
        }

        if (! $this->stillGeneratable($hold, $tracked)) {
            return 'locked';
        }

        // Generation row first (MediaReferenceLock), then the media row.
        $this->referenceLock->withGenerationLock((int) $fresh->getKey(), function () use ($fresh, $metadata, $version, $fingerprint, $sourceWidth, $sourceHeight, $variants): void {
            $fresh->forceFill([
                MediaSchema::METADATA => array_merge($metadata, [
                    'version' => $version,
                    'variants_fingerprint' => $fingerprint,
                    'width' => $sourceWidth,
                    'height' => $sourceHeight,
                    'variants' => $variants,
                ]),
            ])->save();
        });

        // Prune only after a successful publication: superseded presets and
        // files from previous versions.
        foreach ($published as $old) {
            $oldPath = (string) ($old['path'] ?? '');

            if ($oldPath !== '' && ! in_array($oldPath, $newPaths, true)) {
                $disk->delete($oldPath);
            }
        }

        foreach (array_diff($oldPaths, $newPaths) as $stale) {
            if ($stale !== '') {
                $disk->delete($stale);
            }
        }

        return 'generated';
    }

    /**
     * Renews the lease and rechecks retirement/intent state, so the result
     * cannot be cached across calls.
     *
     * @phpstan-impure
     *
     * @param  array{object_key: string, owner_token: string, generation: int}  $hold
     */
    private function stillGeneratable(array $hold, bool $tracked): bool
    {
        $key = $hold['object_key'];

        if ($tracked && ($this->generations->isRetired($key) || $this->deletions->hasActiveIntent($key))) {
            return false;
        }

        if (! $this->leases->renew($hold, (int) config('media.images.lock_ttl_seconds'))) {
            return false;
        }

        $this->leases->assertOwned($hold);

        return true;
    }

    private function encoderFor(string $mime): object
    {
        $quality = (int) config('media.images.quality');

        return match ($mime) {
            'image/png' => new PngEncoder,
            'image/webp' => new WebpEncoder(quality: $quality),
            default => new JpegEncoder(quality: $quality),
        };
    }

    private function variantPath(string $originalPath, string $preset, int $version): string
    {
        $directory = str_contains($originalPath, '/')
            ? preg_replace('/\/[^\/]+$/', '', $originalPath)
            : '';
        $filename = basename($originalPath);
        $dot = strrpos($filename, '.');

        return ($directory === '' ? '' : $directory.'/')
            .($dot === false ? $filename : substr($filename, 0, $dot))
            ."-{$preset}-v{$version}"
            .($dot === false ? '' : substr($filename, $dot));
    }

    public function lockKey(Media $media): string
    {
        return 'media-object:'.$media->{MediaSchema::PATH};
    }
}
