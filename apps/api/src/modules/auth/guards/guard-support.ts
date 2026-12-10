// Shared guard plumbing (K): the audience grammar read from the handler's
// @RouteName metadata, and Laravel's bearerToken() extraction.
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { audienceOf, ROUTE_NAME_METADATA, type Audience } from '../../../core/tenancy/route-name.decorator';
import { TENANCY_CONFIG } from '../../../core/tenancy/tenancy.config';

/** `api.{module}.{audience}.…` — the audience of the matched route. */
export function audienceFor(ctx: ExecutionContext, reflector: Reflector): Audience {
    const name = reflector.get<string>(ROUTE_NAME_METADATA, ctx.getHandler()) ?? '';
    return audienceOf(name, TENANCY_CONFIG.platformRoutes);
}

export function routeNameOf(ctx: ExecutionContext, reflector: Reflector): string {
    return reflector.get<string>(ROUTE_NAME_METADATA, ctx.getHandler()) ?? '';
}

/** Laravel Request::bearerToken() — the `Authorization: Bearer …` value. */
export function bearerOf(req: Request): string | undefined {
    const header = req.headers['authorization'];
    if (!header || !header.startsWith('Bearer ')) return undefined;
    return header.slice('Bearer '.length);
}
