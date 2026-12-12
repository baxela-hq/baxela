// Vitest alias target for the `server-only` package (see
// vitest.config.ts): importing it outside an RSC bundle throws by
// design; unit tests exercise the resolver logic directly.
export {};
