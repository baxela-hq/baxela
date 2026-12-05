<?php

namespace Modules\Core\Support\Layout;

use Illuminate\Http\Request;
use JsonException;
use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;
use Modules\Core\Support\Layout\Exceptions\InvalidLayoutException;
use stdClass;

/**
 * The one request decoder for layout envelopes (plan §4.5). Decodes the
 * raw body once with objects kept, takes the `layout` member alone and
 * hands its canonical text to LayoutDocument::fromJson(). The
 * framework's request helpers are never used on layout endpoints.
 */
final class LayoutRequestDecoder
{
    /** Steps 1 and 2. Throws InvalidLayoutException with `request.malformed_json`. */
    public function envelope(Request $request): stdClass
    {
        $body = $request->getContent();

        try {
            $decoded = json_decode($body, false, 512, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            throw InvalidLayoutException::single('request.malformed_json');
        }

        if (! $decoded instanceof stdClass) {
            throw InvalidLayoutException::single('request.malformed_json');
        }

        return $decoded;
    }

    /** Steps 3 to 5. Throws InvalidLayoutException with `layout.type`. */
    public function document(stdClass $envelope): LayoutDocument
    {
        if (! property_exists($envelope, 'layout') || ! $envelope->layout instanceof stdClass) {
            throw InvalidLayoutException::single('layout.type');
        }

        $text = json_encode($envelope->layout, LayoutDocument::ENCODE_FLAGS);

        return LayoutDocument::fromJson($text);
    }
}
