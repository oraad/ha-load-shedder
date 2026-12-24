// Writes build-manifest.json next to the three hashed bundles; run after all Vite builds.
import { readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { computeBuildId } from "./build-id.mjs";

const outDir = fileURLToPath(new URL("../../custom_components/load_shedder/frontend/", import.meta.url));
const files = readdirSync(outDir);

/** @param {string} name */
function bundle(name) {
  const found = files.filter((f) => new RegExp(`^${name}\\.[^.]+\\.js$`).test(f));
  if (found.length !== 1) {
    throw new Error(`expected exactly one ${name} bundle, found ${found.length}`);
  }
  return found[0];
}

const manifest = { card: bundle("card"), panel: bundle("panel"), admin: bundle("admin"), build: computeBuildId() };
writeFileSync(`${outDir}build-manifest.json`, `${JSON.stringify(manifest, null, 2)}\n`);
