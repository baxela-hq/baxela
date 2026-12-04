<?php

namespace Modules\Media\Providers;

use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Support\Facades\Blade;
use Illuminate\Support\ServiceProvider;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Support\Tenancy\CentralOperationRegistry;
use Modules\Media\Actions\Maintenance\DiscoverMediaMaintenanceAction;
use Modules\Media\Actions\Maintenance\DiscoverPendingMediaOutboxAction;
use Modules\Media\Console\Commands\ProcessMediaOutboxCommand;
use Modules\Media\Console\Commands\RegenerateMediaVariantsCommand;
use Modules\Media\Console\Commands\SweepMediaStagingCommand;
use Modules\Media\Gateways\MediaGateway;
use Modules\Media\Operations\DiscoverMediaMaintenanceOperation;
use Modules\Media\Operations\DiscoverPendingMediaOutboxOperation;
use Nwidart\Modules\Traits\PathNamespace;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;

class MediaServiceProvider extends ServiceProvider
{
    use PathNamespace;

    protected string $name = 'Media';

    protected string $nameLower = 'media';

    /** @var array<class-string, class-string> */
    public $bindings = [
        MediaGatewayInterface::class => MediaGateway::class,
    ];

    /**
     * Boot the application events.
     */
    public function boot(): void
    {
        $this->registerCommands();
        $this->registerCommandSchedules();
        $this->registerTranslations();
        $this->registerConfig();
        $this->registerViews();
        $this->registerCentralOperations();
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
            ProcessMediaOutboxCommand::class,
            SweepMediaStagingCommand::class,
            // K2 (multi-tenancy §8 Phase 5): the variant-regeneration
            // command joins the registered surface; tenant-fan-out mode
            // declared in §6.7.2 (Phase 5 batch 4).
            RegenerateMediaVariantsCommand::class,
        ]);
    }

    /**
     * Register command Schedules.
     */
    protected function registerCommandSchedules(): void
    {
        $this->app->booted(function (): void {
            $schedule = $this->app->make(Schedule::class);

            // Media outbox (postgres-migration §3.3): the durable
            // publication recovery path — inline post-commit processing is
            // only the latency optimization.
            $schedule->command('media:outbox:process')->everyMinute()->withoutOverlapping();
            $schedule->command('media:outbox:sweep')->daily();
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
     * Registered central discovery for the two media console commands
     * (§6.7.2). Both handlers read only; every write happens later under
     * the work item's own tenant.
     */
    protected function registerCentralOperations(): void
    {
        $registry = $this->app->make(CentralOperationRegistry::class);

        $operations = [
            DiscoverPendingMediaOutboxOperation::class => [
                DiscoverPendingMediaOutboxAction::class,
                ProcessMediaOutboxCommand::class,
            ],
            DiscoverMediaMaintenanceOperation::class => [
                DiscoverMediaMaintenanceAction::class,
                SweepMediaStagingCommand::class,
            ],
        ];

        foreach ($operations as $operation => [$handler, $caller]) {
            $registry->register($operation, [
                'handler' => [$handler, 'execute'],
                'callers' => [$caller, $handler],
                'jobs' => [],
            ]);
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
     */
    /** @return list<string> */
    public function provides(): array
    {
        return [];
    }

    /** @return list<string> */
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
}
