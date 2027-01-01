# Real-instance smoke test

Drives the built household card and panel in a real Home Assistant with headless Chromium. Not part of CI.

```sh
cd frontend
flock /tmp/ha-heavy.lock systemd-run --user --scope --quiet -p MemoryMax=1500M -p MemorySwapMax=0 \
  -p CPUQuota=150% nice -n 19 ionice -c3 node e2e/smoke.mjs
```

Run it alone (Home Assistant plus Chromium; never together with the test suites). It takes about five minutes on the
small LXC host and exits non-zero when an assertion fails. Screenshots go to `e2e/out/` (gitignored).

## Prerequisites (absolute paths, override with env)

- Home Assistant core venv: `/root/ha-workspace/upstream/core/.venv/bin/hass` (`HASS=...`), with the `frontend`,
  `http`, `onboarding` and `panel_custom` requirements installed.
- Playwright: `/root/ha-workspace/upstream/frontend/node_modules/@playwright/test` (`PW_FRONTEND=<frontend checkout>`).
- Chromium: the cached `~/.cache/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell`
  (`CHROME=<path>`).
- Node 24, the committed build in `custom_components/load_shedder/frontend/`, port 8133 free.

The script clears `e2e/out/` at the start, and on SIGINT/SIGTERM or at the end stops Home Assistant (SIGKILL after 10 s).

## What it does

- `instance.mjs` builds a scratch config in `/tmp/opencode/ls-e2e` (port 8133, `frontend`, `http`, `onboarding`,
  mock `input_boolean` / `input_number` helpers and two template binary sensors, `Generator 2 state` and `Inverter input present`), links this integration into `custom_components/`, and writes the
  config entry straight into `.storage/core.config_entries` (a grid and a generator source, three tiers, three loads
  of different tiers). It starts `upstream/core/.venv/bin/hass`, onboards an owner, creates a non-admin `guest`
  user and obtains their tokens. It confirms the pending HTTP port change (`http/config/promote`).
- It creates a storage dashboard `ls-test` holding `custom:load-shedder-household-card`, and raises the grid
  reading over the breaker cap so the engine sheds loads.
- Playwright (from `upstream/frontend/node_modules`) uses the cached `chrome-headless-shell`.

## Assertions

For `en` and `ar` x light and dark x 360, 768 and 1280 px:

- the card shows three load rows (inside the tier rows, which the script expands first) with state text, and the panel opens;
- no horizontal overflow (document and every element inside the card/panel shadow roots) at 360 px, and for the
  card in `ar` at every width;
- no console error, page error or HTTP failure from `/load_shedder_static/`;
- every button, `[role=button]`, select and link in the card and the panel host (all shadow levels) is at least 48 px high, at 360 and 1280 px;
- dark mode changes `--ls-text` and `--ls-surface`;
- `dir` is `rtl` under `ar` and `ltr` under `en` on the card and the panel host;
- `--ls-*` variables resolve, `window.customCards` lists the card.

Once (en, light, 1280): the pump override is `automatic` before, then pressing "Turn on now" on the shed Garden pump sets `select.garden_pump_override` to its shortest `keep_on_*` option and the status sensor reports `turn_on_requested`, the row shows "Requested…" with a "Cancel" button (the status sensor carries a specific waiting reason; the row no longer prints it), and under the seeded overload the pump never goes silent; the panel lists the
three tiers, shows the Load shedding and Tiers cards (header switch, segmented pause control, supply meter), holds the three load rows inside its
expanded tier rows (opened through each tier's "Devices in …" button), offers no "Keep off" or "Keep on 2 h" button, and no longer has Recent actions (they moved to the admin panel's Trace tab). Also once on the card: toggling a tier switch turns
its `switch.*` entity off (the switch has no visible label; its accessible name is "Switch off on low battery: {name}") and the tier's pill reads "Only on overload" (a tier with a shed load keeps "Switched off"), then back on; picking "Off" in
the segmented control sets the pause select to `pause_until_resumed`, turns the header switch off and shows "Paused until turned back on"; the header
switch then restores `automatic`.

Admin panel (`/load-shedder-admin?config_entry=<id>`): in every matrix cell the owner sees the household panel's Admin link, the admin
panel opens, its host has the right `dir`, no console error from our bundles, touch targets >= 48 px, and no horizontal overflow at
360 px (`en` and `ar`). Once (en, light, 1280), as the owner: the overview lists three loads; expanding the "Why now" of a shed load shows
at least one `blocks` check; the Trace tab shows a shed record; Export downloads JSON (Playwright download event) with 8 `subentries`;
right after the household "Turn on now" the toolbar still offers Release all and no Cancel release (a request is not a
release in force); before Release all the script drops the grid reading to 50 W (under the cap), waits 15 s and takes the baseline (reasons of
the loads still shed, their release/restore trace records); after the click it republishes the grid value every 5 s
(50/51 W, as a real meter would) because restores are paced by a fresh reading; then Release all + confirmation closes the confirmation and within 100 s a shed load restores, changes its
reason from the one recorded before, or a new release/restore record of a still-shed load shows in the Trace tab. Screenshots: `*-admin.png`, `admin-*.png`.

Settings tab: in every matrix cell the Settings tab opens, has no horizontal overflow at 360 px, and every touch target is >= 48 px (`*-settings.png`).
Once, at the very end of the admin flow (en, light, 1280, after Release all because it changes the site): the script notes the count of
"Reloading ... after its configuration changed" lines in the scratch `home-assistant.log`, adds two tiers ("E2E A", "E2E B"), sets Garden pump's rated power to 750, reverses the
five tiers with the Move up buttons, waits for the change bar to offer Save and presses it. Within 30 s the bar is gone; `config/get` (through `hass.callWS` in the page) shows five tiers with reversed levels
and a rated power of 750; and the reload count rose by exactly one (one Save, one reload). Screenshots: `admin-settings-edited.png`, `admin-settings-saved.png`.
The scratch configuration sets `logger` to debug for `custom_components.load_shedder`, which the reload count reads.

For the non-admin user: the household panel shows no Admin link, `/load-shedder-admin` does not render `load-shedder-admin-panel`, the panel opens at `/load-shedder`, is in the sidebar, Home Assistant rendered (`home-assistant` element present), and `load_shedder.release_all` fails with an authorization error (the owner's same call succeeds as control).
The script also logs (INFO, no assertion) how the pump status and reason evolve for up to 100 s after the "Turn on now" press.

Sources and input groups (`sources-scenario.mjs`): in every matrix cell the Sources section with a row open and the add panel's
check view (generator suggestion) are screenshotted (`*-source-row.png`, `*-source-add.png`), with no horizontal overflow at 360 px.
Once (en, light, 1280), after the tier Save: add a generator from the suggestion (`Generator 2`), share an inverter input with the
grid, answer the input sensor question (`Inverter input present`), Add to changes, set the new group to Automatic transfer switch
with the grid preferred, one Save. `config/get` then shows the generator (with its `kind`), a group with both members, `mode: "ats"`,
and the site reloaded exactly once.

## Mock harness

Renders the committed household panel build with the household mockup's example data (no Home Assistant needed), so a
change can be compared with the approved mockup side by side. Not part of CI.

```sh
cd frontend
flock /tmp/ha-heavy.lock systemd-run --user --scope --quiet -p MemoryMax=1500M -p MemorySwapMax=0 \
  -p CPUQuota=150% nice -n 19 ionice -c3 node e2e/mock/shoot.mjs [--out <dir>]
```

- Output (default `/tmp/opencode/ls-shots/mock/`): `panel-{en,ar}-{light,dark}-{360,1280}.png` and
  `mockup-household-v2.png` (the mockup HTML rendered at 1280 px), `mockup-phone.png` and `mockup-wide.png` (element crops). Exits non-zero on a console or page error.
- It serves the bundle named in `custom_components/load_shedder/frontend/build-manifest.json`, so rebuild first
  (`npm run build`) to see source changes.
- `mock/fixture.mjs` holds the fake `hass` and status feed (one site "Home", supply Generator, 88 % of the limit, three
  tiers, seven loads, an admin user); `mock/page.html` defines the default Home Assistant theme variables, stub `ha-icon` (real mdi paths from `@mdi/js`) and `ha-card` elements, and mounts
  `<load-shedder-household-panel>` (`?lang=en|ar&theme=light|dark&w=<px>`; `narrow` below 870 px, `dir="rtl"` for `ar`).
- Env overrides: `PW_FRONTEND` (a checkout with `node_modules/@playwright/test`), `CHROME` (chrome-headless-shell),
  `MOCKUP` (the mockup HTML file).

`node e2e/mock/shoot.mjs --panel admin --out <dir>` does the same for the admin panel and both admin mockups
(`admin-layout-c-v2.html`, `admin-pr2-v1.html`; folder override `MOCKUP_ADMIN_DIR`): `mock/admin.html` mounts
`<load-shedder-admin-panel>` on `mock/admin-fixture.mjs` (states `setup` and `running`; `callWS` and both feeds answered from
the mockups' data), `mock/shoot-admin.mjs` writes `admin-<state>-<route>-<lang>-<theme>-<width>.png` (routes `list` at
360, `overview`, `activity`, `sources-dirty` = two staged edits and one validate problem) and the `mockup-admin-*.png`
crops. The route is in the page URL (`section=`); `--pass "a=b&c=d"` adds further query parameters. A build without
`section` handling is navigated by clicking its tabs.
