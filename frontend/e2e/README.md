# Real-instance smoke test

Drives the built household card and panel in a real Home Assistant with headless Chromium. Not part of CI.

```sh
cd frontend
flock /tmp/ha-heavy.lock systemd-run --user --scope --quiet -p MemoryMax=1500M -p MemorySwapMax=0 \
  -p CPUQuota=150% nice -n 19 ionice -c3 node e2e/smoke.mjs
```

Run it alone (Home Assistant plus Chromium; never together with the test suites). It takes about five minutes on the
small LXC host and exits non-zero when an assertion fails. Screenshots go to `e2e/out/` (gitignored).

## What it does

- `instance.mjs` builds a scratch config in `/tmp/opencode/ls-e2e` (port 8133, `frontend`, `http`, `onboarding`,
  mock `input_boolean` / `input_number` helpers), links this integration into `custom_components/`, and writes the
  config entry straight into `.storage/core.config_entries` (a grid and a generator source, three tiers, three loads
  of different tiers). It starts `upstream/core/.venv/bin/hass`, onboards an owner, creates a non-admin `guest`
  user and obtains their tokens. It confirms the pending HTTP port change (`http/config/promote`).
- It creates a storage dashboard `ls-test` holding `custom:load-shedder-household-card`, and raises the grid
  reading over the breaker cap so the engine sheds loads.
- Playwright (from `upstream/frontend/node_modules`) uses the cached `chrome-headless-shell`.

## Assertions

For `en` and `ar` x light and dark x 360, 768 and 1280 px:

- the card shows three load rows with state text, and the panel opens;
- no horizontal overflow (document and every element inside the card/panel shadow roots) at 360 px, and for the
  card in `ar` at every width;
- no console error, page error or HTTP failure from `/load_shedder_static/`;
- `dir` is `rtl` under `ar` and `ltr` under `en` on the card and the panel host;
- `--ls-*` variables resolve, every button is at least 48 px high, `window.customCards` lists the card.

Once (en, light, 1280): pressing "Keep on 1 h" sets `select.garden_pump_override` to `keep_on_60`; the panel lists the
three tiers and, after the shed, recent actions.

For the non-admin user: the panel opens at `/load-shedder`, is in the sidebar, and `load_shedder.release_all` is
refused.
