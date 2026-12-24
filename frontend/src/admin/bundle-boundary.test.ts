/// <reference types="node" />
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const IMPORT =
  /(?:import|export)\s[^"';]*?from\s*["']([^"']+)["']|import\s*["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g;

function resolveImport(from: string, spec: string): string | undefined {
  if (!spec.startsWith(".")) return undefined;
  const base = resolve(dirname(from), spec);
  for (const candidate of [base, `${base}.ts`, join(base, "index.ts")]) {
    if (candidate.endsWith(".ts") && existsSync(candidate)) return candidate;
  }
  return undefined;
}

/** Every .ts file the entry reaches through static relative imports, the entry included. */
function reachable(entry: string): Set<string> {
  const seen = new Set<string>();
  const queue = [entry];
  while (queue.length > 0) {
    const file = queue.pop() as string;
    if (seen.has(file)) continue;
    seen.add(file);
    for (const match of readFileSync(file, "utf8").matchAll(IMPORT)) {
      const target = resolveImport(file, match[1] ?? match[2] ?? match[3] ?? "");
      if (target !== undefined) queue.push(target);
    }
  }
  return seen;
}

const inAdmin = (root: string, files: Set<string>): string[] =>
  [...files].filter((file) => file.startsWith(join(root, "admin") + sep));

describe("bundle boundary", () => {
  it.each(["main-card.ts", "main-panel.ts"])("%s reaches nothing under src/admin/", (entry) => {
    const files = reachable(join(SRC, entry));
    expect(files.size).toBeGreaterThan(1);
    expect(inAdmin(SRC, files)).toEqual([]);
  });

  it("the admin entry does reach src/admin/ (the walker sees the folder)", () => {
    expect(inAdmin(SRC, reachable(join(SRC, "admin", "ws.ts")))).not.toEqual([]);
  });

  it("fails on a fixture that imports src/admin/ indirectly", () => {
    const root = mkdtempSync(join(tmpdir(), "ls-boundary-"));
    try {
      mkdirSync(join(root, "admin"));
      mkdirSync(join(root, "lib"));
      writeFileSync(join(root, "admin", "x.ts"), "export const x = 1;\n");
      writeFileSync(join(root, "lib", "y.ts"), 'import { x } from "../admin/x";\nexport const y = x;\n');
      writeFileSync(join(root, "main.ts"), 'import "./lib/y";\n');
      expect(inAdmin(root, reachable(join(root, "main.ts")))).toEqual([join(root, "admin", "x.ts")]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
