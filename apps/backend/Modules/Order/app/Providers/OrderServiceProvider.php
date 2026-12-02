<?php

namespace Modules\Order\Providers;

use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Support\Facades\Blade;
use Illuminate\Support\ServiceProvider;
use Modules\Core\Contracts\Gateways\Order\DocumentRendererInterface;
use Modules\Core\Contracts\Gateways\Order\OrderGatewayInterface;
use Modules\Core\Support\Tenancy\CentralOperationRegistry;
use Modules\Order\Actions\Admin\Order\ResolveOrderCodeAction;
use Modules\Order\Console\Commands\CancelExpiredOrdersCommand;
use Modules\Order\Console\Commands\ReconcileRefundCreditNotesCommand;
use Modules\Order\Console\Commands\SweepGeneratingDocumentsCommand;
use Modules\Order\Documents\MpdfRenderer;
use Modules\Order\Gateways\OrderGateway;
use Modules\Order\Operations\ResolveOrderCodeOperation;
use Nwidart\Modules\Traits\PathNamespace;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;

class OrderServiceProvider extends ServiceProvider
{
    use PathNamespace;

    protected string $name = 'Order';

    protected string $nameLower = 'order';

    public array $bindings = [
        OrderGatewayInterface::class => OrderGateway::class,
        // B.1 D12: the renderer seam — one core provider today; country
        // document providers arrive as extensions on this same binding.
        DocumentRendererInterface::class => MpdfRenderer::class,
    ];

    /**
     * Boot the application events.
     */
    public function boot(): void
    {
        $this->registerCommands();
        $this->registerCentralOperations();
        $this->registerCommandSchedules();
        $this->registerTranslations();
        $this->registerConfig();
        $this->registerViews();
        $this->loadMigrationsFrom(module_path($this->name, 'database/migrations'));
    }

    /**
     * Register the service provider.
     */
    public function register(): void
    {
        $this->app->register(EventServiceProvider::class);
        $this->app->register(RouteServiceProvider::class);
    }

    /**
     * Register commands in the format of Command::class
     */
    protected function registerCommands(): void
    {
        $this->commands([
            CancelExpiredOrdersCommand::class,
            SweepGeneratingDocumentsCommand::class,
            ReconcileRefundCreditNotesCommand::class,
        ]);
    }

    /**
     * Register command Schedules.
     */
    protected function registerCommandSchedules(): void
    {
        $this->app->booted(function (): void {
            $schedule = $this->app->make(Schedule::class);
            $schedule->command('order:cancel-expired')->everyFiveMinutes();

            // D7: release expired PDF generation leases so a crashed
            // worker cannot wedge a document in `generating`.
            $schedule->command('order:sweep-generating-documents')->everyFifteenMinutes();

            // D15: close the refund-event crash window — one credit
            // note per finalized refund, eventually.
            $schedule->command('order:reconcile-refund-credit-notes')->daily();
        });
    }

    /**
     * Register translations.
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

    /**
     * Register config.
     */
    protected function registerConfig(): void
    {
        $configPath = module_path($this->name, config('modules.paths.generator.config.path'));

        if (is_dir($configPath)) {
            $iterator = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($configPath));

            foreach ($iterator as $file) {
                if ($file->isFile() && $file->getExtension() === 'php') {
                    $config = str_replace($configPath.DIRECTORY_SEPARATOR, '', $file->getPathname());
                    $config_key = str_replace([DIRECTORY_SEPARATOR, '.php'], ['.', ''], $config);
                    $segments = explode('.', $this->nameLower.'.'.$config_key);

                    // Remove duplicated adjacent segments
                    $normalized = [];
                    foreach ($segments as $segment) {
                        if (end($normalized) !== $segment) {
                            $normalized[] = $segment;
                        }
                    }

                    $key = ($config === 'config.php') ? $this->nameLower : implode('.', $normalized);

                    $this->publishes([$file->getPathname() => config_path($config)], 'config');
                    $this->merge_config_from($file->getPathname(), $key);
                }
            }
        }
    }

    /**
     * Merge config from the given path recursively.
     */
    protected function merge_config_from(string $path, string $key): void
    {
        $existing = config($key, []);
        $module_config = require $path;

        config([$key => array_replace_recursive($existing, $module_config)]);
    }

    /**
     * Register views.
     */
    public function registerViews(): void
    {
        $viewPath = resource_path('views/modules/'.$this->nameLower);
        $sourcePath = module_path($this->name, 'resources/views');

        $this->publishes([$sourcePath => $viewPath], ['views', $this->nameLower.'-module-views']);

        $this->loadViewsFrom(array_merge($this->getPublishableViewPaths(), [$sourcePath]), $this->nameLower);

        Blade::componentNamespace(config('modules.namespace').'\\'.$this->name.'\\View\\Components', $this->nameLower);
    }

    /**
     * Get the services provided by the provider.
     *
     * @return list<string>
     */
    public function provides(): array
    {
        return [];
    }

    /**
     * @return list<string>
     */
    private function getPublishableViewPaths(): array
    {
        $paths = [];
        foreach (config('view.paths') as $path) {
            if (is_dir($path.'/modules/'.$this->nameLower)) {
                $paths[] = $path.'/modules/'.$this->nameLower;
            }
        }

        return $paths;
    }

    /**
     * The module's central operations (multi-tenancy §6.9, §6.5 Category
     * 1): the order-code lookup's bootstrap read — code →
     * (id, tenant_id, user_id), never order content. ResolveOrderCodeAction
     * is its only authorized caller.
     */
    protected function registerCentralOperations(): void
    {
        $registry = $this->app->make(CentralOperationRegistry::class);

        $registry->register(ResolveOrderCodeOperation::class, [
            'handler' => [ResolveOrderCodeAction::class, 'execute'],
            'callers' => [ResolveOrderCodeAction::class],
            'jobs' => [],
        ]);
    }
}
