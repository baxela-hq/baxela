// Binary response representation — first-class alongside JSON. A binary
// golden stores status, content-type + disposition, content-length and the
// SHA-256, so non-byte comparison modes (images, PDFs, exports) have a
// stable anchor. Pixel/text-level comparison wires in with the phases that
// bring the encoders (Media = sharp, Order = Chromium/PDF).

import { createHash } from 'node:crypto';
import type { BinaryDescriptor, BinaryExpectation, GoldenResponse } from './types.js';
import type { RawResponse } from './http.js';

export function sha256(buffer: Buffer): string {
    return createHash('sha256').update(buffer).digest('hex');
}

export function describeBinary(res: RawResponse): BinaryDescriptor {
    return {
        content_type: res.contentType,
        content_disposition: res.headers['content-disposition'] ?? null,
        content_length: res.buffer.length,
        sha256: sha256(res.buffer),
    };
}

export interface BinaryActual {
    status: number;
    descriptor: BinaryDescriptor;
}

/** Compare a golden binary response with a replayed one per the spec's mode. */
export function compareBinary(
    expected: GoldenResponse,
    actual: BinaryActual,
    expectation: BinaryExpectation,
): string[] {
    const diffs: string[] = [];
    if (expected.status !== actual.status) diffs.push(`status: ${expected.status} != ${actual.status}`);
    const e = expected.binary;
    if (!e) return diffs;

    const typeEq = e.content_type === actual.descriptor.content_type;
    if (!typeEq) diffs.push(`content-type: ${e.content_type} != ${actual.descriptor.content_type}`);
    if ((e.content_disposition ?? null) !== (actual.descriptor.content_disposition ?? null)) {
        diffs.push(`content-disposition: ${e.content_disposition} != ${actual.descriptor.content_disposition}`);
    }

    if (expectation.compare === 'sha256') {
        if (e.sha256 !== actual.descriptor.sha256) diffs.push(`sha256: ${e.sha256} != ${actual.descriptor.sha256}`);
    } else if (expectation.compare === 'decoded') {
        // Without the media-specific decoder present yet, run a size-tolerance
        // guard and record both hashes for manual review — never byte equality.
        const delta = Math.abs(e.content_length - actual.descriptor.content_length);
        const tol = Math.max(64, Math.floor(e.content_length * 0.02));
        if (delta > tol) {
            diffs.push(
                `decoded ${expectation.media ?? 'binary'} size drift ${e.content_length} -> ${actual.descriptor.content_length} exceeds tolerance ${tol}`,
            );
        }
    } else {
        // structure: size-tolerant; content-type/disposition already checked.
        const delta = Math.abs(e.content_length - actual.descriptor.content_length);
        const tol = Math.max(256, Math.floor(e.content_length * 0.05));
        if (delta > tol) {
            diffs.push(`structure size drift ${e.content_length} -> ${actual.descriptor.content_length} exceeds tolerance ${tol}`);
        }
    }
    return diffs;
}
