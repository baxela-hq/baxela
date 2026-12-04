<?php

namespace Modules\Media\Support;

use Illuminate\Support\Str;

/**
 * Immutable physical object naming (multi-tenancy §6.4, row 61):
 * `media/{tenant_id}/{ab}/{sha256}-{ulid}.{ext}`. The hash identifies the
 * content, the ULID makes every generation a different physical object,
 * and the store prefix means identical uploads by two stores never share
 * an object — deletion of one store's file cannot affect the other's.
 */
final class MediaObjectKey
{
    private const string PREFIX = 'media';

    private const string PATTERN = '~^media/([1-9][0-9]*)/([0-9a-f]{2})/([0-9a-f]{64})-([0-9A-HJKMNP-TV-Z]{26})\.([a-z0-9]+)$~D';

    public static function build(int $tenantId, string $hash, string $extension, ?string $ulid = null): string
    {
        $hash = strtolower($hash);
        $extension = strtolower($extension);

        if ($tenantId < 1 || preg_match('/^[0-9a-f]{64}$/', $hash) !== 1 || preg_match('/^[a-z0-9]+$/', $extension) !== 1) {
            throw new \InvalidArgumentException('Invalid media object key components.');
        }

        $ulid ??= (string) Str::ulid();

        if (preg_match('/^[0-9A-HJKMNP-TV-Z]{26}$/', $ulid) !== 1) {
            throw new \InvalidArgumentException('Invalid media object generation.');
        }

        return self::PREFIX.'/'.$tenantId.'/'.substr($hash, 0, 2).'/'.$hash.'-'.$ulid.'.'.$extension;
    }

    /**
     * @return array{tenant_id: int, hash: string, ulid: string, extension: string}|null
     */
    public static function parse(string $key): ?array
    {
        if (preg_match(self::PATTERN, $key, $matches) !== 1 || $matches[2] !== substr($matches[3], 0, 2)) {
            return null;
        }

        return [
            'tenant_id' => (int) $matches[1],
            'hash' => $matches[3],
            'ulid' => $matches[4],
            'extension' => $matches[5],
        ];
    }

    public static function isValid(string $key, ?int $tenantId = null): bool
    {
        $parsed = self::parse($key);

        return $parsed !== null && ($tenantId === null || $parsed['tenant_id'] === $tenantId);
    }

    public static function hashOf(string $key): ?string
    {
        return self::parse($key)['hash'] ?? null;
    }

    /**
     * A new immutable generation for the same store/content/extension.
     * Used when an outbox entry's target generation was retired while it
     * was staged — the retired key can never become a new reference.
     */
    public static function freshFrom(string $key): string
    {
        $parsed = self::parse($key);

        if ($parsed === null) {
            throw new \InvalidArgumentException('Cannot derive a generation from an invalid media object key.');
        }

        return self::build($parsed['tenant_id'], $parsed['hash'], $parsed['extension']);
    }

    /** The SQL LIKE prefix that finds eligible generations of one hash in one store. */
    public static function hashPrefix(int $tenantId, string $hash): string
    {
        $hash = strtolower($hash);

        if ($tenantId < 1 || preg_match('/^[0-9a-f]{64}$/', $hash) !== 1) {
            throw new \InvalidArgumentException('Invalid media object hash.');
        }

        return self::PREFIX.'/'.$tenantId.'/%/'.$hash.'-%';
    }

    /**
     * Private trash location `trash://{tenant_id}/…`, always derived from
     * an already-validated object key (never from a content hash alone).
     */
    public static function trashKey(string $key, int $tenantId): string
    {
        $prefix = self::PREFIX.'/'.$tenantId.'/';

        if (str_starts_with($key, $prefix)) {
            return $tenantId.'/'.substr($key, strlen($prefix));
        }

        // Staging keys are not object generations; keep them identifiable
        // under the same tenant's trash root.
        return $tenantId.'/'.ltrim(str_replace('..', '__', $key), '/');
    }
}
