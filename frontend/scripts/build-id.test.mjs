// @vitest-environment node
import { cpSync, mkdtempSync, rmSync, writeFileSync, appendFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { computeBuildId } from "./build-id.mjs";

const frontend = fileURLToPath(new URL("..", import.meta.url));
/** @type {string[]} */
const copies = [];

function copyOfFrontend() {
  const dir = mkdtempSync(join(tmpdir(), "ls-build-id-"));
  copies.push(dir);
  for (const name of ["src", "scripts", "package.json", "package-lock.json", "tsconfig.json", "tsconfig.node.json"]) {
    cpSync(join(frontend, name), join(dir, name), { recursive: true });
  }
  for (const name of ["vite.config.ts", "vitest.config.ts"]) cpSync(join(frontend, name), join(dir, name));
  return dir;
}

afterEach(() => {
  for (const dir of copies.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("computeBuildId", () => {
  it("is twelve hex characters and stable", () => {
    expect(computeBuildId()).toMatch(/^[0-9a-f]{12}$/);
    expect(computeBuildId()).toBe(computeBuildId());
  });

  it("does not depend on the working directory", () => {
    const before = computeBuildId();
    const cwd = process.cwd();
    process.chdir(tmpdir());
    try {
      expect(computeBuildId()).toBe(before);
    } finally {
      process.chdir(cwd);
    }
  });

  it("is the same for an identical copy of the sources", () => {
    expect(computeBuildId(copyOfFrontend())).toBe(computeBuildId());
  });

  it.each([
    "src/main-card.ts",
    "package.json",
    "package-lock.json",
    "tsconfig.json",
    "tsconfig.node.json",
    "vite.config.ts",
    "vitest.config.ts",
    "scripts/write-manifest.mjs",
  ])("changes when %s changes", (file) => {
    const dir = copyOfFrontend();
    const before = computeBuildId(dir);
    appendFileSync(join(dir, file), "\n");
    expect(computeBuildId(dir)).not.toBe(before);
  });

  it("changes when a source file is added", () => {
    const dir = copyOfFrontend();
    const before = computeBuildId(dir);
    writeFileSync(join(dir, "src", "extra.ts"), "export {};\n");
    expect(computeBuildId(dir)).not.toBe(before);
  });
});
