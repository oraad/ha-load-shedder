import { defineConfig } from "vite";
import { computeBuildId } from "./scripts/build-id.mjs";

const MODES = ["card", "panel", "admin"];

// Three sequential builds (`--mode card`, `panel`, then `admin`): each a self-contained ES bundle, no shared chunks.
export default defineConfig(({ mode }) => {
  if (!MODES.includes(mode)) {
    throw new Error(`Unknown build mode "${mode}"; use one of: ${MODES.join(", ")}`);
  }
  return {
    define: { __BUILD_ID__: JSON.stringify(computeBuildId()) },
    build: {
      outDir: "../custom_components/load_shedder/frontend",
      emptyOutDir: mode === "card",
      target: "es2022",
      cssCodeSplit: false,
      sourcemap: false,
      rolldownOptions: {
        input: { [mode]: `src/main-${mode}.ts` },
        output: {
          format: "es",
          entryFileNames: "[name].[hash].js",
          codeSplitting: false,
        },
      },
    },
  };
});
