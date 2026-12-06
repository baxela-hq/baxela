<?php

namespace Modules\Core\Tests\Feature;

use Illuminate\Http\Testing\File;
use Illuminate\Http\UploadedFile;
use Modules\Auth\Models\User;
use Modules\Core\Contracts\Gateways\Transfer\DTOs\ImportOptions;
use Modules\Core\Contracts\Gateways\Transfer\DTOs\ImportResult;
use Modules\Core\Contracts\Gateways\Transfer\DTOs\TransferSection;
use Modules\Core\Contracts\Gateways\Transfer\ModuleTransferInterface;
use Modules\Core\Models\Country;
use Modules\Core\Models\Currency;
use Modules\Core\Models\Language;
use Modules\Core\Schemas\Currency\CurrencySchema;
use Modules\Core\Schemas\Language\LanguageSchema;
use Modules\Core\Support\Transfer\ModuleTransferRunner;
use Modules\Core\Support\Transfer\TransferFormat;

trait HelperTransferTrait
{
    public function baseUrl(string $endpoint): string
    {
        return 'api/v1/core'.$endpoint;
    }

    public function superAdminUser(): User
    {
        return User::factory()->superAdmin()->create();
    }

    /** Two languages (en default), one default currency, two countries. */
    public function seedCoreTransferData(): void
    {
        Language::factory()->create([
            LanguageSchema::LOCALE => 'en',
            LanguageSchema::CODE => 'en',
            LanguageSchema::CODE3 => 'eng',
            LanguageSchema::NAME => 'English',
            LanguageSchema::IS_DEFAULT => true,
            LanguageSchema::IS_ACTIVE => true,
            LanguageSchema::POSITION => 1,
        ]);
        Language::factory()->create([
            LanguageSchema::LOCALE => 'de',
            LanguageSchema::CODE => 'de',
            LanguageSchema::CODE3 => 'deu',
            LanguageSchema::NAME => 'German',
            LanguageSchema::IS_DEFAULT => false,
            LanguageSchema::IS_ACTIVE => true,
            LanguageSchema::POSITION => 2,
        ]);
        Currency::factory()->create([
            CurrencySchema::CODE => 'USD',
            CurrencySchema::NAME => 'US Dollar',
            CurrencySchema::IS_DEFAULT => true,
            CurrencySchema::IS_ACTIVE => true,
        ]);
        Country::factory()->create(['code' => 'DE', 'code3' => 'DEU', 'name' => 'Germany']);
        Country::factory()->create(['code' => 'US', 'code3' => 'USA', 'name' => 'United States']);
    }

    /**
     * Export through the module's own data endpoint and return the
     * decoded envelope.
     *
     * @return array<string, mixed>
     */
    public function exportedCoreFile(): array
    {
        return json_decode(
            $this->getJson($this->baseUrl('/admin/data/export'))->assertOk()->streamedContent(),
            true
        );
    }

    /**
     * A probe transfer capturing the ImportOptions it was replayed
     * with (signature tests, plan §12 U/K): one section, no rows,
     * creates one row per delivered row.
     */
    public function signatureProbeTransfer(): ModuleTransferInterface
    {
        return new class implements ModuleTransferInterface
        {
            public ?ImportOptions $seen = null;

            /** @var list<string> */
            public array $order = [];

            public function sections(): array
            {
                return [TransferSection::full('probe')];
            }

            public function exportRows(string $section): array
            {
                return [];
            }

            public function importRows(string $section, array $rows, ImportOptions $options): ImportResult
            {
                $this->seen = $options;
                $this->order[] = 'module';
                $result = ImportResult::empty();
                foreach ($rows as $row) {
                    $result->recordCreated();
                }

                return $result;
            }
        };
    }

    /**
     * A runner-signed envelope for the probe transfer ('probe').
     *
     * @return array<string, mixed>
     */
    public function signedProbeEnvelope(ModuleTransferInterface $probe): array
    {
        return app(ModuleTransferRunner::class)->envelope($probe, 'probe');
    }

    /** The multipart file field for the data-import endpoints. */
    public function transferFile(string $content, string $name = 'transfer.json'): File
    {
        return UploadedFile::fake()->createWithContent($name, $content);
    }

    /**
     * A minimal identified transfer file for the tax module with one
     * importable row — the payload shape Tax's admin create accepts.
     */
    public function taxTransferFileContent(string $sourceInstallation): string
    {
        return json_encode([
            TransferFormat::KEY_FORMAT => TransferFormat::FORMAT,
            TransferFormat::KEY_MODULE => 'tax',
            TransferFormat::KEY_VERSION => TransferFormat::VERSION,
            TransferFormat::KEY_EXPORTED_AT => now()->toIso8601String(),
            TransferFormat::KEY_SOURCE_INSTALLATION => $sourceInstallation,
            TransferFormat::KEY_SECTIONS => [
                [
                    TransferFormat::KEY_ENTITY => 'tax-classes',
                    TransferFormat::KEY_ROWS => [
                        ['source_id' => 1, 'payload' => [
                            'name' => 'Standard',
                            'is_default' => false,
                            'is_shipping' => true,
                        ]],
                    ],
                ],
            ],
        ]);
    }
}
