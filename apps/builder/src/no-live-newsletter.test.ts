import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// §3.7: the builder app and both packages do not contain the
// newsletter endpoint string — only the storefront's live provider
// knows it. The needle is assembled so this test file itself does
// not trip the scan.

const NEEDLE = ["newsletter", "subscribers"].join("-");

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === ".next") continue;
    const path = join(dir, entry);
    const stat = statSync(path);
    if (stat.isDirectory()) out.push(...sourceFiles(path));
    else if (/\.(ts|tsx)$/.test(entry) && !entry.endsWith(".test.ts") && !entry.endsWith(".test.tsx")) {
      out.push(path);
    }
  }
  return out;
}

describe("no live newsletter endpoint in builder/packages (§3.7)", () => {
  it("the string appears in no builder or package source file", () => {
    const roots = [
      join(__dirname, ".."), // apps/builder
      join(__dirname, "../../../packages/block-kit"),
      join(__dirname, "../../../packages/blocks"),
    ];
    const offenders: string[] = [];
    for (const root of roots) {
      for (const file of sourceFiles(root)) {
        if (readFileSync(file, "utf8").includes(NEEDLE)) offenders.push(file);
      }
    }
    expect(offenders).toEqual([]);
  });
});
