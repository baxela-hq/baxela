// Minimal transactional surface passed to module code (a TypeORM EntityManager
// satisfies it structurally). Avoids importing typeorm types into `src/modules`.
export interface Tx {
    query(sql: string, params?: unknown[]): Promise<unknown>;
}
