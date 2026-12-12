<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Modules\Setting\Schemas\Setting\SettingNameEnum;
use Modules\Setting\Schemas\Setting\SettingSchema;

/**
 * Adds `style_kit` to the name check constraint (Phase 4C). Fresh
 * installs already carry it via the create migration's enum cases;
 * this keeps existing databases (varchar + CHECK) in sync.
 */
return new class extends Migration
{
    public function up(): void
    {
        $this->replaceConstraint(SettingNameEnum::cases());
    }

    public function down(): void
    {
        $this->replaceConstraint(array_filter(
            SettingNameEnum::cases(),
            fn (SettingNameEnum $case): bool => $case !== SettingNameEnum::STYLE_KIT,
        ));
    }

    /**
     * @param  array<int, SettingNameEnum>  $cases
     */
    private function replaceConstraint(array $cases): void
    {
        if (DB::connection()->getDriverName() !== 'pgsql') {
            return;
        }

        $table = SettingSchema::TABLE;
        $column = SettingSchema::NAME;
        $values = implode(',', array_map(
            fn (SettingNameEnum $case): string => "'".$case->value."'",
            $cases,
        ));

        DB::statement("ALTER TABLE {$table} DROP CONSTRAINT IF EXISTS {$table}_{$column}_check");
        DB::statement("ALTER TABLE {$table} ADD CONSTRAINT {$table}_{$column}_check CHECK ({$column} IN ({$values}))");
    }
};
