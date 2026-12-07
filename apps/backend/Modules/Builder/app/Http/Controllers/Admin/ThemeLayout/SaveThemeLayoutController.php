<?php

namespace Modules\Builder\Http\Controllers\Admin\ThemeLayout;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Modules\Builder\Actions\Admin\ThemeLayout\SaveThemeLayoutAction;
use Modules\Builder\Transformers\Admin\ThemeLayout\ThemeLayoutResource;
use Modules\Core\Support\Layout\Exceptions\InvalidLayoutException;
use Modules\Core\Support\Layout\LayoutRequestDecoder;
use stdClass;

/**
 * Theme composition: the PUT for a theme region — the decoder/revision
 * contract is the page editor's, verbatim (plan §4.5 step 6).
 */
class SaveThemeLayoutController extends Controller
{
    public function __construct(
        private readonly SaveThemeLayoutAction $action,
        private readonly LayoutRequestDecoder $decoder,
    ) {}

    public function __invoke(string $theme, string $region, string $language, Request $request): ThemeLayoutResource
    {
        $envelope = $this->decoder->envelope($request);
        $revision = self::revisionFrom($envelope);
        $document = $this->decoder->document($envelope);

        return new ThemeLayoutResource(
            $this->action->handle($theme, $region, $language, $document, $revision)
        );
    }

    /** Step 6 of the decoder contract (plan §4.5): validated first. */
    private static function revisionFrom(stdClass $envelope): int
    {
        $revision = $envelope->revision ?? null;
        $int = is_int($revision) ? $revision
            : (is_float($revision) && is_finite($revision) && floor($revision) === $revision ? (int) $revision : null);

        if ($int === null || $int < 0) {
            throw InvalidLayoutException::single('request.revision');
        }

        return $int;
    }
}
