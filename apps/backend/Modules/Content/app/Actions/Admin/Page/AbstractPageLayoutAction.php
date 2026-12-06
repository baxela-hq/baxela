<?php

namespace Modules\Content\Actions\Admin\Page;

use Illuminate\Database\Eloquent\ModelNotFoundException;
use Modules\Core\Contracts\Gateways\Core\CoreGatewayInterface;
use Modules\Core\Schemas\Language\LanguageSchema;

abstract class AbstractPageLayoutAction
{
    public function __construct(protected CoreGatewayInterface $core) {}

    /** An active store language id for the code, else 404 (plan §7.2). */
    protected function resolveLanguageId(string $code): int
    {
        foreach ($this->core->getActiveLanguages() as $language) {
            if ($language->{LanguageSchema::CODE} === $code) {
                return (int) $language->getKey();
            }
        }

        throw new ModelNotFoundException('Language not found.');
    }
}
