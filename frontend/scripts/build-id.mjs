// Build id: first 12 hex of a sha256 over the frontend sources, computed before bundling (no self-reference).
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const FILES = ["package-lock.json", "vite.config.ts", "vitest.config.ts", "scripts/build-id.mjs"];

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

export function computeBuildId() {
  const paths = [...walk(join(root, "src")), ...FILES.map((f) => join(root, f))]
    .map((p) => relative(root, p).split("\\").join("/"))
    .sort();
  const hash = createHash("sha256");
  for (const path of paths) {
    hash.update(`${path}\0`);
    hash.update(readFileSync(join(root, path)));
    hash.update("\0");
  }
  return hash.digest("hex").slice(0, 12);
}
