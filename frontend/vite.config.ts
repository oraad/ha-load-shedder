import { defineConfig } from "vite";
import { computeBuildId } from "./scripts/build-id.mjs";

// Two sequential builds (`--mode card`, then `--mode panel`): each a self-contained ES bundle, no shared chunks.
export default defineConfig(({ mode }) => ({
  define: { __BUILD_ID__: JSON.stringify(computeBuildId()) },
  build: {
    outDir: "../custom_components/load_shedder/frontend",
    emptyOutDir: mode === "card",
    target: "es2022",
    cssCodeSplit: false,
    sourcemap: false,
    rollupOptions: {
      input: { [mode]: `src/main-${mode}.ts` },
      output: {
        format: "es",
        entryFileNames: "[name].[hash].js",
        codeSplitting: false,
      },
    },
  },
}));
