<?php

namespace Modules\Carousel\Providers;

use Modules\Carousel\Gateways\CarouselBindingGateway;
use Modules\Core\Contracts\Gateways\Bindings\CarouselBindingGatewayInterface;
use Nwidart\Modules\Support\ModuleServiceProvider;

class CarouselServiceProvider extends ModuleServiceProvider
{
    /**
     * The name of the module.
     */
    protected string $name = 'Carousel';

    /**
     * The lowercase version of the module name.
     */
    protected string $nameLower = 'carousel';

    /** @var array<class-string, class-string> */
    public array $bindings = [
        CarouselBindingGatewayInterface::class => CarouselBindingGateway::class,
    ];

    /**
     * Command classes to register.
     *
     * @var string[]
     */
    // protected array $commands = [];

    /**
     * Provider classes to register.
     *
     * @var string[]
     */
    protected array $providers = [
        EventServiceProvider::class,
        RouteServiceProvider::class,
    ];

    /**
     * Register translations under the module namespace ("carousel::…") so
     * that seeder payloads and error messages resolve like the other
     * modules.
     */
    public function registerTranslations(): void
    {
        $langPath = resource_path('lang/modules/'.$this->nameLower);

        if (is_dir($langPath)) {
            $this->loadTranslationsFrom($langPath, $this->nameLower);
            $this->loadJsonTranslationsFrom($langPath);
        } else {
            $this->loadTranslationsFrom(module_path($this->name, 'lang'), $this->nameLower);
            $this->loadJsonTranslationsFrom(module_path($this->name, 'lang'));
        }
    }
}
