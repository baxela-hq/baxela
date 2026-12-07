import { DefaultNamingStrategy } from 'typeorm';

// TypeORM 1.x no longer ships SnakeNamingStrategy. This is the standard
// snake_case semantics (parity with the well-known typeorm-naming-strategies
// implementation): camelCase properties ↔ snake_case columns, snake_case
// tables, and explicit override names always win. Column names must match
// Laravel DDL byte-for-byte — explicit `name:` options (and the ADR-013
// column-const objects) remain the source of truth; this strategy is the
// safety net for anything relying on convention.
export class SnakeNamingStrategy extends DefaultNamingStrategy {
    override tableName(className: string, customName?: string): string {
        return customName ?? snakeCase(className);
    }

    override columnName(propertyName: string, customName: string | undefined, embeddedPrefixes: string[]): string {
        const prefix = embeddedPrefixes.map((p) => snakeCase(p)).join('_');
        const column = customName ?? snakeCase(propertyName);
        return prefix ? `${prefix}_${column}` : column;
    }

    override relationName(propertyName: string): string {
        return snakeCase(propertyName);
    }

    override joinColumnName(relationName: string, referencedColumnName: string): string {
        return snakeCase(`${relationName}_${referencedColumnName}`);
    }

    override joinTableName(
        firstTableName: string,
        secondTableName: string,
        firstPropertyName: string,
        _secondPropertyName: string,
    ): string {
        return snakeCase(`${firstTableName}_${firstPropertyName.replaceAll('_', '')}_${secondTableName}`);
    }

    override joinTableColumnName(tableName: string, propertyName: string, columnName?: string): string {
        return snakeCase(`${tableName}_${columnName ?? propertyName}`);
    }
}

export function snakeCase(name: string): string {
    return name
        .replace(/([a-z])([A-Z])/g, '$1_$2')
        .replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2')
        .toLowerCase();
}
