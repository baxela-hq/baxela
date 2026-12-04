<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Modules\Core\Schemas\Shared\TenantColumn;
use Modules\Media\Schemas\MediaDeletionIntent\MediaDeletionIntentSchema;
use Modules\Media\Schemas\MediaDeletionIntent\MediaDeletionIntentStatusEnum;
use Modules\Media\Schemas\MediaObjectGeneration\MediaObjectGenerationSchema;
use Modules\Media\Schemas\MediaObjectGeneration\MediaObjectGenerationStatusEnum;
use Modules\Media\Schemas\MediaObjectLock\MediaObjectLockSchema;

return new class extends Migration
{
    /**
     * Generation-first media coordination (multi-tenancy §4.4/§6.4): the
     * per-key lease, the durable deletion intent state machine and the
     * never-pruned retirement record. Created before Core's whole-inventory
     * immutability migration so that gate still covers every table it sees.
     * Explicit index/trigger names stay below PostgreSQL's 63-byte limit.
     */
    public function up(): void
    {
        $this->createLocks();
        $this->createIntents();
        $this->createGenerations();
        $this->createTriggers();
    }

    public function down(): void
    {
        $driver = Schema::getConnection()->getDriverName();
        $immutableFunction = 'baxela_media_tenant_immutable';

        foreach ([
            MediaObjectLockSchema::TABLE,
            MediaDeletionIntentSchema::TABLE,
            MediaObjectGenerationSchema::TABLE,
        ] as $table) {
            $trigger = $table.'_tenant_immutable';

            if ($driver === 'pgsql') {
                DB::statement("DROP TRIGGER IF EXISTS {$trigger} ON \"{$table}\"");
            } elseif ($driver === 'sqlite') {
                DB::statement("DROP TRIGGER IF EXISTS {$trigger}");
            }
        }

        if ($driver === 'pgsql') {
            DB::statement('DROP TRIGGER IF EXISTS '.MediaObjectGenerationSchema::NO_UNRETIRE_TRIGGER.' ON "'.MediaObjectGenerationSchema::TABLE.'"');
            DB::statement('DROP FUNCTION IF EXISTS baxela_media_generation_no_unretire()');
            DB::statement("DROP FUNCTION IF EXISTS {$immutableFunction}()");
        } elseif ($driver === 'sqlite') {
            DB::statement('DROP TRIGGER IF EXISTS '.MediaObjectGenerationSchema::NO_UNRETIRE_TRIGGER);
        }

        Schema::dropIfExists(MediaObjectGenerationSchema::TABLE);
        Schema::dropIfExists(MediaDeletionIntentSchema::TABLE);
        Schema::dropIfExists(MediaObjectLockSchema::TABLE);
    }

    private function createLocks(): void
    {
        Schema::create(MediaObjectLockSchema::TABLE, function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger(TenantColumn::TENANT_ID);
            $table->string(MediaObjectLockSchema::OBJECT_KEY);
            $table->uuid(MediaObjectLockSchema::OWNER_TOKEN);
            $table->unsignedBigInteger(MediaObjectLockSchema::GENERATION);
            $table->timestamp(MediaObjectLockSchema::HEARTBEAT_AT, 6)->nullable();
            $table->timestamp(MediaObjectLockSchema::EXPIRES_AT, 6);
            $table->timestamps();
            $table->unique(
                [TenantColumn::TENANT_ID, MediaObjectLockSchema::OBJECT_KEY],
                'media_locks_tenant_key_unique',
            );
            $table->index(
                [TenantColumn::TENANT_ID, MediaObjectLockSchema::EXPIRES_AT],
                'media_locks_tenant_expiry_idx',
            );
        });
    }

    private function createIntents(): void
    {
        Schema::create(MediaDeletionIntentSchema::TABLE, function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger(TenantColumn::TENANT_ID);
            $table->string(MediaDeletionIntentSchema::OBJECT_KEY);
            $table->string(MediaDeletionIntentSchema::DISK);
            $table->uuid(MediaDeletionIntentSchema::OWNER_TOKEN);
            $table->unsignedBigInteger(MediaDeletionIntentSchema::GENERATION);
            $table->string(MediaDeletionIntentSchema::STATUS)->default(MediaDeletionIntentStatusEnum::PENDING->value);
            $table->timestamps();
            $table->index(
                [TenantColumn::TENANT_ID, MediaDeletionIntentSchema::STATUS],
                'media_intents_tenant_status_idx',
            );
        });

        // Both engines support partial unique indexes; NULL-vs-status
        // semantics are identical here because status is NOT NULL.
        DB::statement(sprintf(
            'CREATE UNIQUE INDEX %s ON "%s" ("%s", "%s") WHERE "%s" IN (\'%s\', \'%s\')',
            MediaDeletionIntentSchema::ACTIVE_UNIQUE_INDEX,
            MediaDeletionIntentSchema::TABLE,
            TenantColumn::TENANT_ID,
            MediaDeletionIntentSchema::OBJECT_KEY,
            MediaDeletionIntentSchema::STATUS,
            MediaDeletionIntentStatusEnum::PENDING->value,
            MediaDeletionIntentStatusEnum::EXECUTING->value,
        ));
    }

    private function createGenerations(): void
    {
        Schema::create(MediaObjectGenerationSchema::TABLE, function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger(TenantColumn::TENANT_ID);
            $table->string(MediaObjectGenerationSchema::OBJECT_KEY);
            $table->string(MediaObjectGenerationSchema::STATUS)->default(MediaObjectGenerationStatusEnum::ELIGIBLE->value);
            $table->timestamps();
            $table->unique(
                [TenantColumn::TENANT_ID, MediaObjectGenerationSchema::OBJECT_KEY],
                MediaObjectGenerationSchema::UNIQUE_INDEX,
            );
            $table->index(
                [TenantColumn::TENANT_ID, MediaObjectGenerationSchema::STATUS, MediaObjectGenerationSchema::OBJECT_KEY],
                MediaObjectGenerationSchema::STATUS_INDEX,
            );
        });
    }

    private function createTriggers(): void
    {
        $driver = Schema::getConnection()->getDriverName();
        $column = TenantColumn::TENANT_ID;
        $tables = [
            MediaObjectLockSchema::TABLE,
            MediaDeletionIntentSchema::TABLE,
            MediaObjectGenerationSchema::TABLE,
        ];

        if ($driver === 'pgsql') {
            DB::statement("CREATE OR REPLACE FUNCTION baxela_media_generation_no_unretire() RETURNS trigger AS \$\$ BEGIN IF OLD.status = 'retired' AND NEW.status <> 'retired' THEN RAISE EXCEPTION 'media generation cannot be un-retired'; END IF; RETURN NEW; END; \$\$ LANGUAGE plpgsql;");
            DB::statement('DROP TRIGGER IF EXISTS '.MediaObjectGenerationSchema::NO_UNRETIRE_TRIGGER.' ON "'.MediaObjectGenerationSchema::TABLE.'"');
            DB::statement('CREATE TRIGGER '.MediaObjectGenerationSchema::NO_UNRETIRE_TRIGGER.' BEFORE UPDATE ON "'.MediaObjectGenerationSchema::TABLE.'" FOR EACH ROW EXECUTE FUNCTION baxela_media_generation_no_unretire()');

            DB::statement("CREATE OR REPLACE FUNCTION baxela_media_tenant_immutable() RETURNS trigger AS \$\$ BEGIN IF NEW.{$column} IS DISTINCT FROM OLD.{$column} THEN RAISE EXCEPTION 'tenant_id is immutable'; END IF; RETURN NEW; END; \$\$ LANGUAGE plpgsql;");
        }

        foreach ($tables as $table) {
            $trigger = $table.'_tenant_immutable';

            if ($driver === 'pgsql') {
                DB::statement("DROP TRIGGER IF EXISTS {$trigger} ON \"{$table}\"");
                DB::statement("CREATE TRIGGER {$trigger} BEFORE UPDATE ON \"{$table}\" FOR EACH ROW WHEN (OLD.{$column} IS DISTINCT FROM NEW.{$column}) EXECUTE FUNCTION baxela_media_tenant_immutable()");
            } elseif ($driver === 'sqlite') {
                DB::statement("DROP TRIGGER IF EXISTS {$trigger}");
                DB::statement("CREATE TRIGGER {$trigger} BEFORE UPDATE ON \"{$table}\" FOR EACH ROW WHEN OLD.{$column} IS NOT NEW.{$column} BEGIN SELECT RAISE(ABORT, 'tenant_id is immutable'); END;");
            }
        }

        if ($driver === 'sqlite') {
            DB::statement('DROP TRIGGER IF EXISTS '.MediaObjectGenerationSchema::NO_UNRETIRE_TRIGGER);
            DB::statement('CREATE TRIGGER '.MediaObjectGenerationSchema::NO_UNRETIRE_TRIGGER.' BEFORE UPDATE ON "'.MediaObjectGenerationSchema::TABLE.'" FOR EACH ROW WHEN OLD.status = \'retired\' AND NEW.status <> \'retired\' BEGIN SELECT RAISE(ABORT, \'media generation cannot be un-retired\'); END;');
        }
    }
};
