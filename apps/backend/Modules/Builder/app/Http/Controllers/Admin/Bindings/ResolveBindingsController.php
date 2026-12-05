<?php

namespace Modules\Builder\Http\Controllers\Admin\Bindings;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use JsonException;
use Modules\Builder\Bindings\BindingBudgets;
use Modules\Builder\Bindings\BindingResolver;
use Modules\Builder\Layout\BindingQueryValidator;
use Modules\Core\Contracts\Gateways\Core\CoreGatewayInterface;
use Modules\Core\Schemas\Language\LanguageSchema;
use Modules\Core\Support\Layout\Exceptions\InvalidLayoutException;

/**
 * POST admin/bindings/resolve (plan §3.4, §8.2). The clock starts
 * here, after authentication and the permission check.
 */
class ResolveBindingsController extends Controller
{
    public function __construct(
        private readonly BindingResolver $resolver,
        private readonly BindingQueryValidator $validator,
        private readonly CoreGatewayInterface $core,
    ) {}

    public function __invoke(Request $request): JsonResponse
    {
        $startedMs = BindingBudgets::nowMs();

        try {
            $body = $request->getContent();
            if (strlen($body) > 65536) {
                throw InvalidLayoutException::single('request.too_large');
            }

            try {
                $decoded = json_decode($body, false, 512, JSON_THROW_ON_ERROR);
            } catch (JsonException) {
                throw InvalidLayoutException::single('request.malformed_json');
            }

            if (! $decoded instanceof \stdClass) {
                throw InvalidLayoutException::single('request.malformed_json');
            }

            $locale = $decoded->locale ?? null;
            if (! is_string($locale) || ! $this->isActiveLanguage($locale)) {
                throw InvalidLayoutException::single('request.locale');
            }

            $sources = $decoded->sources ?? null;
            if (! is_array($sources) || $sources === [] || count($sources) > 12) {
                throw InvalidLayoutException::single('request.sources');
            }

            $normalized = [];
            foreach ($sources as $source) {
                if (! $source instanceof \stdClass
                    || ! isset($source->provider) || ! is_string($source->provider)
                    || ! property_exists($source, 'query')) {
                    throw InvalidLayoutException::single('binding.shape');
                }

                $faultAllowed = $source->provider === 'test.fault' && (bool) config('builder.test_faults', false);
                if (! $faultAllowed) {
                    $codes = $this->validator->validateQuery($source->query, $source->provider);
                    if ($codes !== []) {
                        throw InvalidLayoutException::withCodes($codes);
                    }
                }

                /** @var array<string, mixed> $query */
                $query = json_decode((string) json_encode($source->query), true);
                $normalized[] = ['provider' => $source->provider, 'query' => $query];
            }

            $results = $this->resolver->resolve($normalized, $locale, $startedMs);

            return response()->json(['data' => ['results' => $results]]);
        } finally {
            BindingBudgets::sweep();
        }
    }

    private function isActiveLanguage(string $code): bool
    {
        foreach ($this->core->getActiveLanguages() as $language) {
            if ($language->{LanguageSchema::CODE} === $code) {
                return true;
            }
        }

        return false;
    }
}
