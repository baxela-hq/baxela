import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { CapabilityRegistry, Spec } from './types.js';
import { PATHS } from './paths.js';
import { validateSpecSafety } from './safety.js';

export interface ResolvedSpec {
    spec: Spec;
    /** Absolute path to the spec file (for error messages). */
    file: string;
    status: 'ready' | 'skipped';
    skipReason?: string;
}

export function loadCapabilities(): CapabilityRegistry {
    const raw = readFileSync(PATHS.capabilities, 'utf8');
    const parsed = JSON.parse(raw) as CapabilityRegistry;
    if (!Array.isArray(parsed.completedPhases)) {
        throw new Error('capabilities.json: completedPhases must be an array');
    }
    return parsed;
}

export function phaseCompleted(registry: CapabilityRegistry, phase: string): boolean {
    return registry.completedPhases.includes(phase);
}

function walkJson(dir: string): string[] {
    if (!existsSync(dir)) return [];
    const out: string[] = [];
    for (const entry of readdirSync(dir)) {
        const full = join(dir, entry);
        const st = statSync(full);
        if (st.isDirectory()) out.push(...walkJson(full));
        else if (entry.endsWith('.json')) out.push(full);
    }
    return out;
}

export function discoverSpecFiles(dir: string = PATHS.specs): string[] {
    return walkJson(dir).sort();
}

export function loadSpecs(filter?: { module?: string; specId?: string }): ResolvedSpec[] {
    const registry = loadCapabilities();
    const files = discoverSpecFiles();
    const resolved: ResolvedSpec[] = [];

    for (const file of files) {
        const spec = JSON.parse(readFileSync(file, 'utf8')) as Spec;
        // Safety is enforced on the *authored* spec, before anything runs.
        validateSpecSafety(spec, file);

        if (filter?.module && spec.module !== filter.module) continue;
        if (filter?.specId && spec.id !== filter.specId) continue;

        if (spec.requiresPhase && !phaseCompleted(registry, spec.requiresPhase)) {
            resolved.push({
                spec,
                file,
                status: 'skipped',
                skipReason: `requiresPhase ${spec.requiresPhase} not yet completed`,
            });
        } else {
            resolved.push({ spec, file, status: 'ready' });
        }
    }
    return resolved;
}

/** Group every not-yet-runnable spec by the phase it waits on (global sweep). */
export function sweepSkips(specs: ResolvedSpec[]): Record<string, string[]> {
    const out: Record<string, string[]> = {};
    for (const r of specs) {
        if (r.status !== 'skipped' || !r.spec.requiresPhase) continue;
        (out[r.spec.requiresPhase] ??= []).push(r.spec.id);
    }
    return out;
}

export function relativeSpecPath(file: string): string {
    return relative(PATHS.root, file);
}
