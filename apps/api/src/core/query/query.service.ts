// spatie/laravel-query-builder parity for list endpoints.
// Param format + operator census: ./param-format.md. Rejection parity:
// unknown filter/sort/include → BaseException('http.400', 400) — rendered
// as {"message":"http.400","code":"http.400","errors":{},"meta":{}}
// (Laravel maps spatie's InvalidFilterQuery the same way; the spatie
// message text is never rendered).
import { Injectable } from '@nestjs/common';
import type { SelectQueryBuilder } from 'typeorm';
import { BaseException } from '../errors/base.exception';
import { currentPage, perPage } from '../http/pagination';

export type FilterValue = string | string[];
export type FilterCallback = (
    qb: SelectQueryBuilder<never>,
    value: FilterValue,
    property: string,
) => void;

export interface AllowedFilter {
    name: string;
    apply: FilterCallback;
}

export interface AllowedSort {
    /** Sort key as exposed to clients. */
    name: string;
    /** Column to order by when different (relation-qualified names). */
    field?: string;
}

export interface QuerySpec {
    filters?: AllowedFilter[];
    sorts?: AllowedSort[];
    /** Relation includes (`?include=`) — the only two Laravel users are ProductQuery + ListOrderAction. */
    includes?: string[];
    /** Always-applied tiebreakers after allowed sorts (Laravel's chained ->orderBy()). */
    trailingSorts?: Array<{ field: string; direction: 'ASC' | 'DESC' }>;
}

const toArray = (value: FilterValue): string[] => (Array.isArray(value) ? value : [value]);

/** AllowedFilter::exact — `col = v` / `col IN (…)` for arrays. */
export function exact(name: string, field?: string): AllowedFilter {
    return {
        name,
        apply: (qb, value, property) => {
            const column = field ?? property;
            const alias = qb.alias;
            if (Array.isArray(value)) {
                qb.andWhere(`${alias}.${column} IN (:...${paramName(name)})`, {
                    [paramName(name)]: value,
                });
                return;
            }
            qb.andWhere(`${alias}.${column} = :${paramName(name)}`, { [paramName(name)]: value });
        },
    };
}

/** AllowedFilter::partial — `col LIKE '%v%'` — plain LIKE: the oracle itself runs PostgreSQL (spatie passes the raw value, case-sensitive). */
export function partial(name: string, field?: string): AllowedFilter {
    return {
        name,
        apply: (qb, value, property) => {
            const column = field ?? property;
            const alias = qb.alias;
            const first = toArray(value)[0] ?? '';
            qb.andWhere(`${alias}.${column} LIKE :${paramName(name)}`, {
                [paramName(name)]: `%${first}%`,
            });
        },
    };
}

/** AllowedFilter::callback / ::custom — arbitrary predicate (custom filter classes port as callbacks). */
export function callback(name: string, apply: FilterCallback): AllowedFilter {
    return { name, apply };
}

function paramName(name: string): string {
    return `q_${name.replace(/[^a-zA-Z0-9_]/g, '_')}`;
}

@Injectable()
export class QueryService {
    /** Apply filters/sorts/includes from the parsed query string to a TypeORM select builder. */
    apply<T extends object>(qb: SelectQueryBuilder<T>, spec: QuerySpec, query: Record<string, unknown>): void {
        this.applyFilters(qb, spec, query);
        this.applySorts(qb, spec, query);
        this.applyIncludes(qb, spec, query);
        for (const sort of spec.trailingSorts ?? []) {
            qb.addOrderBy(`${qb.alias}.${sort.field}`, sort.direction);
        }
    }

    /** Paginator inputs for the follow-up getCount/getMany pair. */
    pagination(query: Record<string, unknown>): { page: number; perPage: number; skip: number; take: number } {
        const page = currentPage(query);
        const size = perPage(query);
        return { page, perPage: size, skip: (page - 1) * size, take: size };
    }

    private applyFilters<T extends object>(
        qb: SelectQueryBuilder<T>,
        spec: QuerySpec,
        query: Record<string, unknown>,
    ): void {
        const requested = (query.filter ?? {}) as Record<string, FilterValue>;
        const allowed = new Map((spec.filters ?? []).map((f) => [f.name, f]));

        for (const [name, value] of Object.entries(requested)) {
            const filter = allowed.get(name);
            if (!filter) throw new BaseException('http.400', 400);
            if (value === undefined || value === null) continue;
            filter.apply(qb as SelectQueryBuilder<never>, value, name);
        }
    }

    private applySorts<T extends object>(
        qb: SelectQueryBuilder<T>,
        spec: QuerySpec,
        query: Record<string, unknown>,
    ): void {
        const raw = query.sort;
        if (raw === undefined || raw === null || raw === '') return;

        const requested = (Array.isArray(raw) ? raw : String(raw).split(',')) as string[];
        const allowed = new Map((spec.sorts ?? []).map((s) => [s.name, s]));

        for (const entry of requested) {
            if (entry === '') continue;
            const direction = entry.startsWith('-') ? 'DESC' : 'ASC';
            const name = entry.replace(/^-/, '');
            const sort = allowed.get(name);
            if (!sort) throw new BaseException('http.400', 400);
            qb.addOrderBy(`${qb.alias}.${sort.field ?? sort.name}`, direction);
        }
    }

    private applyIncludes<T extends object>(
        qb: SelectQueryBuilder<T>,
        spec: QuerySpec,
        query: Record<string, unknown>,
    ): void {
        const raw = query.include;
        if (raw === undefined || raw === null || raw === '') return;

        const requested = (Array.isArray(raw) ? raw : String(raw).split(',')) as string[];
        const allowed = new Set(spec.includes ?? []);

        for (const relation of requested) {
            if (relation === '') continue;
            if (!allowed.has(relation)) throw new BaseException('http.400', 400);
            qb.leftJoinAndSelect(`${qb.alias}.${relation}`, relation);
        }
    }
}
