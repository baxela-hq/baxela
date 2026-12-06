import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  blockPropsSchema,
  defaultManifests,
  parseDocument,
  type ManifestSet,
} from "./document";

const here = dirname(fileURLToPath(import.meta.url));
const contracts = resolve(here, "../../../contracts");

const probeManifest = JSON.parse(
  readFileSync(resolve(contracts, "fixtures/documents/manifests/identity-probe.json"), "utf8"),
) as ManifestSet[string];

const manifests: ManifestSet = {
  ...defaultManifests,
  "identity-probe": probeManifest,
};

interface DocCase {
  id: string;
  document: unknown;
  verdict: "valid" | "invalid";
  error?: string;
}

const cases = JSON.parse(
  readFileSync(resolve(contracts, "fixtures/documents/cases.json"), "utf8"),
) as DocCase[];

describe("document parity fixtures V1-V29", () => {
  for (const c of cases) {
    it(`${c.id}: ${c.verdict}`, () => {
      const result = parseDocument(JSON.stringify(c.document), manifests);
      if (c.verdict === "valid") {
        expect(result.success).toBe(true);
        if (result.success) expect(result.document.blocks.length).toBeGreaterThanOrEqual(0);
      } else {
        expect(result.success).toBe(false);
        if (!result.success) {
          // Same assertion style as the PHP suite: the fixture's code
          // is present (later findings may add further codes).
          expect(result.errors).toContain(c.error);
        }
      }
    });
  }
});

describe("zod block schemas accept the valid fixture blocks", () => {
  it("V1 blocks parse against their manifest schemas", () => {
    const v1 = cases.find((c) => c.id === "V1");
    if (!v1) throw new Error("V1 missing");
    const doc = v1.document as { blocks: Array<{ type: string; schemaVersion: number; props: unknown }> };
    for (const block of doc.blocks) {
      const manifest = manifests[block.type];
      const schema = blockPropsSchema(manifest, block.schemaVersion);
      const parsed = schema.safeParse(block.props);
      expect(parsed.success).toBe(true);
    }
  });
});
