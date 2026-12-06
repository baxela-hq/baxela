<?php

namespace Modules\Builder\Http\Controllers\Admin\PageType;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Modules\Builder\Actions\Admin\PageType\SavePageTypeLayoutAction;
use Modules\Content\Transformers\Admin\Page\PageLayoutResource;
use Modules\Core\Support\Layout\Exceptions\InvalidLayoutException;
use Modules\Core\Support\Layout\LayoutRequestDecoder;
use stdClass;

/**
 * E3: the PUT for a page-type layout — the decoder/revision contract is
 * the page editor's, verbatim (plan §4.5 step 6).
 */
class SavePageTypeLayoutController extends Controller
{
    public function __construct(
        private readonly SavePageTypeLayoutAction $action,
        private readonly LayoutRequestDecoder $decoder,
    ) {}

    public function __invoke(string $type, string $language, Request $request): PageLayoutResource
    {
        $envelope = $this->decoder->envelope($request);
        $revision = self::revisionFrom($envelope);
        $document = $this->decoder->document($envelope);

        return new PageLayoutResource(
            $this->action->handle($type, $language, $document, $revision)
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
