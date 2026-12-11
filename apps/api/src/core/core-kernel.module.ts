// The Phase F kernel: tenancy runtime, tokens, queue, scheduler,
// idempotency, slugs, storage, query, reference data + F-owned endpoints.
// Everything global so feature modules (H onward) consume without imports.
import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { APP_GUARD } from '@nestjs/core';
import { TenantContextService } from './tenancy/tenant-context.service';
import { CentralOperationRegistry, CentralOperationsService } from './tenancy/central-operations';
import { ResolvesMachineTenantService } from './tenancy/resolves-machine-tenant.service';
import { ResolveTenantGuard } from './tenancy/resolve-tenant.guard';
import { SlugService } from './slugs/slug.service';
import { StorageService } from './storage/storage.service';
import { CoreQueryModule } from './query/query.module';
import { CoreQueueModule } from './queue/queue.module';
import { CoreScheduler } from './scheduler/core.scheduler';
import { TokenService } from './auth/token.service';
import { PrincipalResolver } from './auth/principal-resolver.service';
import { PersonalAccessToken } from './auth/personal-access-token.entity';
import { Encrypter } from './crypto/encrypter.service';
import { IdempotencyKey } from './idempotency/idempotency-key.entity';
import { IdempotencyInterceptor } from './idempotency/idempotency.interceptor';
import { Country } from './reference/country.entity';
import { Currency } from './reference/currency.entity';
import { Language } from './reference/language.entity';
import { Region } from './reference/region.entity';
import { Extension } from './reference/extension.entity';
import {
    ListCountriesAction,
    ListCurrenciesAction,
    ListLanguagesAction,
    ListRegionsAction,
    ShowDefaultCurrencyAction,
} from './http/controllers/public/reference.actions';
import { PublicReferenceController } from './http/controllers/public/public-reference.controller';
import { CurrencySyncController, FailedJobsAdminController } from './http/controllers/admin/failed-jobs.controller';

@Global()
@Module({
    imports: [
        TypeOrmModule.forFeature([
            PersonalAccessToken,
            IdempotencyKey,
            Country,
            Currency,
            Language,
            Region,
            Extension,
        ]),
        ScheduleModule.forRoot(),
        CoreQueryModule,
        CoreQueueModule,
    ],
    controllers: [PublicReferenceController, FailedJobsAdminController, CurrencySyncController],
    providers: [
        TenantContextService,
        CentralOperationRegistry,
        CentralOperationsService,
        ResolvesMachineTenantService,
        SlugService,
        StorageService,
        CoreScheduler,
        TokenService,
        PrincipalResolver,
        Encrypter,
        IdempotencyInterceptor,
        ListCountriesAction,
        ListCurrenciesAction,
        ShowDefaultCurrencyAction,
        ListLanguagesAction,
        ListRegionsAction,
        // Stage 2 tenant identification runs first of all guards — K's auth
        // guard registers after it.
        { provide: APP_GUARD, useClass: ResolveTenantGuard },
    ],
    exports: [
        TenantContextService,
        CentralOperationRegistry,
        CentralOperationsService,
        SlugService,
        StorageService,
        TokenService,
        PrincipalResolver,
        Encrypter,
        IdempotencyInterceptor,
        CoreQueueModule,
    ],
})
export class CoreKernelModule {}
