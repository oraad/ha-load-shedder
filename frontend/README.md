# Load Shedder household UI (frontend)

Lit 3 + TypeScript sources of the household card and panel. The build output lives in
`custom_components/load_shedder/frontend/` and is committed (hashed file names plus `build-manifest.json`).

```sh
npm ci            # install the pinned dependencies
npm run typecheck # tsc --noEmit
npm run test      # vitest, single worker
npm run build     # two sequential Vite builds (card, panel), then the manifest
```

The build is deterministic: the build id in `build-manifest.json` is a hash of the sources, computed before
bundling. CI rebuilds and fails when the committed output differs.
