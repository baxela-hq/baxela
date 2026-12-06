<?php

namespace Modules\Content\Http\Controllers\Admin\Page;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Modules\Content\Actions\Admin\Page\SavePageLayoutAction;
use Modules\Content\Transformers\Admin\Page\PageLayoutResource;
use Modules\Core\Support\Layout\Exceptions\InvalidLayoutException;
use Modules\Core\Support\Layout\LayoutRequestDecoder;
use stdClass;

class SavePageLayoutController extends Controller
{
    public function __construct(
        private readonly SavePageLayoutAction $action,
        private readonly LayoutRequestDecoder $decoder,
    ) {}

    public function __invoke(string $id, string $language, Request $request): PageLayoutResource
    {
        $envelope = $this->decoder->envelope($request);
        $revision = self::revisionFrom($envelope);
        $document = $this->decoder->document($envelope);

        return new PageLayoutResource(
            $this->action->handle((int) $id, $language, $document, $revision)
        );
    }

    /** Step 6 of the decoder contract (plan §4.5): validated first. */
    public static function revisionFrom(stdClass $envelope): int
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
