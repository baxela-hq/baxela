<?php

namespace Modules\Core\Contracts\Gateways\Media;

use Modules\Core\Contracts\Gateways\Media\DTOs\MediaDto;

/**
 * Generation-first serialization for code outside Media that attaches,
 * detaches or otherwise changes a media reference (multi-tenancy §6.4,
 * row 123). The callback runs under the generation row's FOR UPDATE lock,
 * before any reference rows are touched; it receives the validated media
 * DTO and must not import Media's internal schemas.
 */
interface MediaReferenceLockInterface
{
    /**
     * @template T
     *
     * @param  callable(MediaDto): T  $work
     * @return T
     */
    public function withGenerationLock(int|string $mediaId, callable $work): mixed;

    /**
     * Locks the media row FOR UPDATE inside the caller's transaction,
     * then runs $work($dto). Requires an open transaction (a savepoint
     * when the caller already has one). Throws ModelNotFoundException
     * when the row is gone (plan §3.6).
     *
     * @template T
     *
     * @param  callable(MediaDto): T  $work
     * @return T
     */
    public function withReferenceRowLock(int|string $mediaId, callable $work): mixed;
}
