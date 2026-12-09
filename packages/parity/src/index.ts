// Re-export the harness surface for programmatic use (@baxela/parity).
export { runHarness } from './runner.js';
export { runSchemaGate } from './schema/index.js';
export { loadSpecs, loadCapabilities, sweepSkips } from './loader.js';
export * from './types.js';