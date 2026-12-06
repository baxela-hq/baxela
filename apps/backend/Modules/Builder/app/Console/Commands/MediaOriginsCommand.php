<?php

namespace Modules\Builder\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;
use Modules\Media\Schemas\Media\MediaDiskEnum;
use Throwable;

/**
 * Prints the origins the Template Builder editor must allow in its
 * CSP img-src (plan §8.6, F76): the API origin (APP_URL) and, for
 * each disk the Media module can store on, the origin of the URLs
 * Storage::disk($disk)->url() produces — the same call the media
 * gateway makes for layout image URLs (§1.66), so the answer cannot
 * drift from the real URLs. Operators paste the disk origins into
 * BUILDER_MEDIA_ORIGINS when building the builder image.
 *
 * The storefront origin is builder-build configuration
 * (NEXT_PUBLIC_STOREFRONT_URL), not a backend value, so it is not
 * printed here.
 */
class MediaOriginsCommand extends Command
{
    protected $signature = 'builder:media-origins';

    protected $description = 'Print the media origins for the builder CSP (BUILDER_MEDIA_ORIGINS)';

    public function handle(): int
    {
        $this->line('api '.self::originOf((string) config('app.url')));

        foreach (MediaDiskEnum::cases() as $disk) {
            $name = $disk->value;
            try {
                $origin = self::originOf(Storage::disk($name)->url('media-origin-probe'));
            } catch (Throwable) {
                $origin = null;
            }
            $this->line($origin === null ? "{$name} (no public URL)" : "{$name} {$origin}");
        }

        return self::SUCCESS;
    }

    private static function originOf(string $url): ?string
    {
        $parts = parse_url(trim($url));
        if ($parts === false || ! isset($parts['scheme'], $parts['host'])) {
            return null;
        }

        $origin = $parts['scheme'].'://'.$parts['host'];

        if (isset($parts['port'])) {
            $origin .= ':'.$parts['port'];
        }

        return $origin;
    }
}
