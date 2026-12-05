<?php

namespace Modules\Content\Transformers\Public\Page;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Modules\Content\Models\Page;
use Modules\Content\Schemas\Page\PageSchema;
use Modules\Content\Schemas\Page\PageTranslationSchema as PTSchema;
use Modules\Core\Contracts\Gateways\Layout\LayoutGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutMediaReferences;
use Modules\Core\Contracts\Gateways\Layout\LayoutTarget;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Support\Layout\LayoutMediaMap;
use Modules\Core\Support\PicksTranslation;
use Modules\Core\Support\ResolvesPublicLanguage;

/** @mixin Page */
class PageResource extends JsonResource
{
    use ResolvesPublicLanguage;

    /**
     * Transform the resource into an array. The page is served in the
     * visitor's language (Accept-Language), falling back to the default.
     */
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $translation = $this->resource->translations
            ->firstWhere(PTSchema::LANGUAGE_ID, $this->resolvePublicLanguageId($request))
            ?? PicksTranslation::pick($this->resource->translations, $this->resolvePublicLanguageId($request));

        $imageVariants = [];

        if ($this->resource->{PageSchema::IMAGE_MEDIA_ID} !== null) {
            $imageVariants = app(MediaGatewayInterface::class)
                ->getVariantsByIds([$this->resource->{PageSchema::IMAGE_MEDIA_ID}])[$this->resource->{PageSchema::IMAGE_MEDIA_ID}] ?? [];
        }

        $layout = null;
        $media = [];
        $languageId = $translation?->{PTSchema::LANGUAGE_ID};
        if ($languageId !== null) {
            $document = app(LayoutGatewayInterface::class)->find(
                LayoutTarget::pageLanguage((int) $this->{PageSchema::ID}, (int) $languageId)
            );
            if ($document !== null) {
                $layout = $document->root;
                $media = LayoutMediaMap::build(
                    app(MediaGatewayInterface::class),
                    app(LayoutMediaReferences::class)->extract($document)
                );
            }
        }

        return [
            PageSchema::ID => $this->resource->{PageSchema::ID},
            PTSchema::TITLE => $translation?->{PTSchema::TITLE},
            PTSchema::SLUG => $translation?->{PTSchema::SLUG},
            PTSchema::DESCRIPTION => $translation?->{PTSchema::DESCRIPTION},
            PTSchema::CONTENT => $translation?->{PTSchema::CONTENT},
            PageSchema::IMAGE_URL => $this->resource->{PageSchema::IMAGE_URL},
            'image_variants' => (object) $imageVariants,
            PageSchema::CREATED_AT => $this->resource->{PageSchema::CREATED_AT},
            PageSchema::UPDATED_AT => $this->resource->{PageSchema::UPDATED_AT},
            'layout' => $layout,
            'media' => (object) $media,
        ];
    }
}
