<?php

namespace Modules\Core\Support\Layout\Exceptions;

use Modules\Core\Exceptions\BaseException;

/**
 * A layout (or request envelope) finding, with one code per finding in
 * `meta['errors']` (plan §3.5). The exception code is the first finding.
 */
class InvalidLayoutException extends BaseException
{
    /** @var list<string> */
    public readonly array $codes;

    /** @param list<string> $codes */
    public function __construct(array $codes)
    {
        $this->codes = $codes;
        parent::__construct($codes[0] ?? 'builder.layout.invalid', 422, [
            'errors' => $codes,
        ]);
    }

    /** @param list<string> $codes */
    public static function withCodes(array $codes): self
    {
        return new self($codes);
    }

    public static function single(string $code): self
    {
        return new self([$code]);
    }
}
