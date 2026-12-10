// Small pure helpers: JSON-path access (with array-map segments used by the
// normalizers), a qs-compatible query serializer, and a line differ for the
// report. No external deps — the harness must run anywhere.

export function isPlainObject(v: unknown): v is Record<string, unknown> {
    return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function deepClone<T>(v: T): T {
    return v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T);
}

/** One path segment: a key, optionally an array index, optionally a map. */
interface Segment {
    key: string | null;
    index: number | null;
    map: boolean;
}

/**
 * Path grammar: `a.b.c`, `a.b[]` (map every array element at `b`), `a.b[0]`.
 * Dotted object keys are escaped by wrapping the key in `?…?`, e.g.
 * `checks.?column?`.
 */
export function parsePath(path: string): Segment[] {
    const segments: Segment[] = [];
    let token = '';
    const flush = (): void => {
        if (token.length === 0) return;
        const map = token.endsWith('[]');
        const base = map ? token.slice(0, -2) : token;
        const idxMatch = /^(.*)\[(\d+)\]$/.exec(base);
        if (idxMatch && idxMatch[1] !== undefined) {
            segments.push({ key: idxMatch[1], index: Number(idxMatch[2]), map: false });
        } else {
            segments.push({ key: base, index: null, map: false });
            // `x[]` means "map the array stored at x": emit a map segment
            // *after* the key so walk() recurses into x first.
            if (map) segments.push({ key: null, index: null, map: true });
        }
        token = '';
    };
    for (let i = 0; i < path.length; i++) {
        const ch = path[i];
        if (ch === '?') {
            const end = path.indexOf('?', i + 1);
            if (end === -1) throw new Error(`unterminated ?…? escape in path: ${path}`);
            token += path.slice(i + 1, end);
            i = end;
        } else if (ch === '.') {
            flush();
        } else {
            token += ch;
        }
    }
    flush();
    return segments;
}

function walk(node: unknown, segments: Segment[], at: number, fn: (leaf: unknown) => unknown): unknown {
    if (at >= segments.length) return fn(node);
    const seg = segments[at]!;
    if (seg.map) {
        if (!Array.isArray(node)) return node;
        return node.map((el) => walk(el, segments, at + 1, fn));
    }
    if (Array.isArray(node) && seg.index !== null) {
        if (seg.index < 0 || seg.index >= node.length) return node;
        const copy = node.slice();
        copy[seg.index] = walk(node[seg.index], segments, at + 1, fn);
        return copy;
    }
    if (isPlainObject(node) && seg.key !== null && seg.key in node) {
        return { ...node, [seg.key]: walk(node[seg.key], segments, at + 1, fn) };
    }
    return node;
}

/** Apply `fn` to every value matched by `path`; returns a new structure. */
export function mapAtPath<T>(root: T, path: string, fn: (leaf: unknown) => unknown): T {
    try {
        return walk(root, parsePath(path), 0, fn) as T;
    } catch {
        return root;
    }
}

/** Count how many values `path` matches (used for normalizer sanity checks). */
export function countAtPath(root: unknown, path: string): number {
    let n = 0;
    mapAtPath(root, path, (v) => {
        n++;
        return v;
    });
    return n;
}

/** qs-style serialization: objects nest with [k], arrays repeat with []. */
export function buildQuery(query: Record<string, unknown> | undefined): string {
    if (!query) return '';
    const pairs: Array<[string, string]> = [];
    const add = (key: string, value: unknown): void => {
        if (value === undefined) return;
        if (Array.isArray(value)) {
            for (const item of value) add(`${key}[]`, item);
            return;
        }
        if (isPlainObject(value)) {
            for (const [k, v] of Object.entries(value)) add(`${key}[${k}]`, v);
            return;
        }
        if (value === null) {
            pairs.push([key, '']);
            return;
        }
        pairs.push([key, String(value)]);
    };
    for (const [k, v] of Object.entries(query)) add(k, v);
    return pairs.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
}

/** Pretty JSON preserving key insertion order (key order is part of parity). */
export function pretty(v: unknown): string {
    return JSON.stringify(v, null, 2) ?? 'null';
}

/** LCS-based unified diff of two line arrays; 3 lines of context. */
export function unifiedDiff(aLines: string[], bLines: string[], labelA: string, labelB: string): string {
    const n = aLines.length;
    const m = bLines.length;
    // Guard against pathological inputs.
    if (n * m > 25_000_000) {
        return `@@ ${labelA} vs ${labelB} @@\n(sizes ${n}/${m} too large for inline diff — see expected.json / actual.json)\n`;
    }
    const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) {
        for (let j = m - 1; j >= 0; j--) {
            lcs[i]![j] = aLines[i] === bLines[j] ? lcs[i + 1]![j + 1]! + 1 : Math.max(lcs[i + 1]![j]!, lcs[i]![j + 1]!);
        }
    }
    type Op = { type: 'eq' | 'del' | 'ins'; a?: number; b?: number };
    const ops: Op[] = [];
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
        if (aLines[i] === bLines[j]) {
            ops.push({ type: 'eq', a: i, b: j });
            i++;
            j++;
        } else if (lcs[i + 1]![j]! >= lcs[i]![j + 1]!) {
            ops.push({ type: 'del', a: i });
            i++;
        } else {
            ops.push({ type: 'ins', b: j });
            j++;
        }
    }
    while (i < n) ops.push({ type: 'del', a: i++ });
    while (j < m) ops.push({ type: 'ins', b: j++ });

    // Collapse into hunks with 3 lines of context.
    const context = 3;
    const changed = ops.map((o, k) => (o.type === 'eq' ? -1 : k)).filter((k) => k >= 0);
    if (changed.length === 0) return '';
    const keep = new Set<number>();
    for (const k of changed) {
        for (let d = -context; d <= context; d++) if (k + d >= 0 && k + d < ops.length) keep.add(k + d);
    }
    const out: string[] = [`--- ${labelA}`, `+++ ${labelB}`];
    let prev = -2;
    for (let k = 0; k < ops.length; k++) {
        if (!keep.has(k)) continue;
        if (k !== prev + 1) {
            const before = ops.slice(0, k).filter((o) => o.a !== undefined).length;
            out.push(`@@ line ${before + 1} @@`);
        }
        const o = ops[k]!;
        if (o.type === 'eq') out.push(`  ${aLines[o.a!]}`);
        else if (o.type === 'del') out.push(`- ${aLines[o.a!]}`);
        else out.push(`+ ${bLines[o.b!]}`);
        prev = k;
    }
    return out.join('\n') + '\n';
}
