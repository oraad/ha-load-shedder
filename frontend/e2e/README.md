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
expanded tier rows (opened through each tier's "Devices in …" button), offers no "Keep off" or "Keep on 2 h" button, and no longer has Recent actions (they moved to the admin panel's Activity page). Also once on the card: toggling a tier switch turns
its `switch.*` entity off (the switch has no visible label; its accessible name is "Switch off on low battery: {name}") and the tier's pill reads "Only on overload" (a tier with a shed load keeps "Switched off"), then back on; picking "Off" in
the segmented control sets the pause select to `pause_until_resumed`, turns the header switch off and shows "Paused until turned back on"; the header
switch then restores `automatic`.

Admin panel (`/load-shedder-admin?config_entry=<id>`): the panel has six sections (Overview, Sources, Tiers, Loads, Activity, Site options),
named by `section=` in the address, and a ⋮ menu (Export settings, Import settings, Release all switched-off devices, Open in Home Assistant). A phone (below 870 px)
opens on the list of sections; a wide screen on the Overview. In every matrix cell the owner sees the household panel's Admin link and the admin panel
opens; a phone shows the list of six sections (no overflow at 360 px, touch targets >= 48 px); then for each of the six sections, opened through the
navigation (a phone goes back to the list first): the address names the section, the host has the right `dir`, touch targets are >= 48 px, and there is no
horizontal overflow at 360 px (`en` and `ar`); no console error from our bundles. Screenshots: `*-admin-list.png`, `*-admin-<section>.png`.

Once (en, light, 1280), as the owner: the Overview's Tiers and loads card lists three loads; expanding the "Why now" of a shed load shows at least one
`blocks` check; the Activity page shows a "switched off" record; the ⋮ menu offers its four entries and Export settings downloads JSON (Playwright
download event) with 8 `subentries`; right after the household "Turn on now" the Shedding card still offers Release all and no Cancel release (a request
is not a release in force) and the menu's Release all is enabled; before Release all the script drops the grid reading to 50 W (under the cap), waits 15 s
and takes the baseline (reasons of the loads still shed, their release/restore records on the Activity page); after the press it republishes the grid value
every 5 s (50/51 W, as a real meter would) because restores are paced by a fresh reading; then Release all (from the ⋮ menu) + confirmation closes the
confirmation and within 100 s a shed load restores, changes its reason from the one recorded before, or a new release/restore record of a still-shed load
shows on Activity; if the release is still running, Cancel release on the Shedding card ends it. Screenshots: `admin-*.png`.

Item pages: every cell of the matrix also opens the first row of Sources, Tiers and Loads (`button.ls-lrow-main`) and checks that the address names the section and `item=`, `dir`, no overflow at 360 px, 48 px targets, and that Back (the item header's back button) returns to the section page. Screenshots: `*-admin-item-<section>.png`.

Tiers, Loads and the change bar: once at the very end of the admin flow (en, light, 1280, after Release all because it changes the site): the script notes
the count of "Reloading ... after its configuration changed" lines in the scratch `home-assistant.log`, adds two tiers ("E2E A", "E2E B") with "+ Create tier" (each opens its item page; the script names it and goes Back), removes Garden pump from its item page's ⋮ menu (back on Loads the row reads "Will be removed" with Undo) and presses Undo, then sets its rated power to 750 on its item page and goes Back (the row shows "Changed", the change bar stays), goes back to Tiers (the edits survive moving between sections) and reverses the five tiers
with the Move up buttons, waits for the change bar to offer Save and presses it. Within 30 s the bar is gone; `config/get` (through `hass.callWS` in the page)
shows five tiers with reversed levels and a rated power of 750; and the reload count rose by exactly one (one Save, one reload). Screenshots:
`admin-settings-edited.png`, `admin-settings-saved.png`. The scratch configuration sets `logger` to debug for `custom_components.load_shedder`, which the reload count reads.

For the non-admin user: the household panel shows no Admin link, `/load-shedder-admin` does not render `load-shedder-admin-panel`, the panel opens at `/load-shedder`, is in the sidebar, Home Assistant rendered (`home-assistant` element present), and `load_shedder.release_all` fails with an authorization error (the owner's same call succeeds as control).
The script also logs (INFO, no assertion) how the pump status and reason evolve for up to 100 s after the "Turn on now" press.

Sources and input groups (`sources-scenario.mjs`): in every matrix cell the Sources section (one page with the input groups) with a row open and the add panel's
check view (generator suggestion) are screenshotted (`*-source-row.png`, `*-source-add.png`), with no horizontal overflow at 360 px.
Once (en, light, 1280), after the tier Save: add a generator from the suggestion (`Generator 2`), share an inverter input with the
grid, answer the input sensor question (`Inverter input present`), Add to changes, set the new group to Automatic transfer switch
with the grid preferred, one Save. `config/get` then shows the generator (with its `kind`), a group with both members, `mode: "ats"`,
and the site reloaded exactly once.

Source and input group pages (3b-1, `sources-scenario.mjs`): in every matrix cell each source row opens its own page, and so does an input group (an empty one staged with "+ Add input group" and discarded again, as the scratch site has no group yet) with the
right `dir`, no overflow at 360 px, 48 px targets (not at 768) and Back to Sources; the New power source page (generator chosen) has the same checks.
Once at the end of the admin flow (en, light, 1280): the input group's "+ Add source" shows while another source could join, its select stays while the
dropdown opens (headless Chromium draws no native popup, so this is focus and visibility only), a choice adds a member chip and Discard (with its confirmation)
clears it; the new "Generator 2" starts with control off, turning it on writes nothing, picking the start switch `Generator 2 output` (`input_boolean.gen2_out`)
and Save stores `generator.output_entity`, and after a reload control is still on with the switch shown; a new Battery is added on the New power source page
(sensors `Battery state of charge` and `Battery power`, template sensors of the scratch config, then "Work out roles"), "Use it" on its Maximum output fills `12` kW
(from the template sensor `Inverter rated power`), the suggestion line goes, and Save stores `battery.inverter_limit_w: 12000`. Screenshots: `pr3b1-*.png`.

Load, tier and Site options pages (3b-2, `loads-scenario.mjs`): in every matrix cell each load page and each tier page (and the Site options page) has the right `dir`, no overflow at 360 px, 48 px targets (not at 768), and Back to its section.
Once at the end of the admin flow (en, light, 1280): on Garden pump's page the "Right now" card's "On for 1 h" sets `select.garden_pump_override` to a `keep_on_*` option, the segment shows highlighted, no change bar appears, and Automatic sets the select back; on the Comfort tier page "+ Add load" opens a new load in that tier (discarded with Discard), toggling one "Runs on" chip and Save stores it in `allowed_sources` (it stays after a reload); on Site options "+ Add" under "Keep on for" takes `45` and Save stores `45` in `override_durations_min` (it stays after a reload). Screenshots: `pr3b2-*.png`.

Range errors (`range-errors-scenario.mjs`): once in `en` (at the end of the admin flow) and once in `ar` (own page, 1280 px, light), nothing saved. On the Grid's page a breaker size of `0` must read the limits under the box in the box's unit ("Enter a value from 0.1 to 10000 A." in `en`; the Arabic sentence with Arabic digits in `ar`); on the battery's page a Maximum output of `0` must read them in kW (0.001 to 10000 kW); Discard clears the change bar. Screenshots: `range-errors-*.png`.

Import settings and Configure (`import-scenario.mjs`, once, en, 1280, owner, after the Power now checks; it changes the site and puts it back, so it runs last in the admin flow): `get_panels` reports `config_panel_domain: "load_shedder"` for the admin panel and none for the household panel, and `/load-shedder-admin?config_entry=<id>` (no `section`) opens the Overview; with unsaved changes (a tier renamed) the ⋮ menu's Import entry is disabled and reads "Save or discard your changes first", and after Discard it is enabled; the entry opens `page=import`; a file that is not from Load Shedder reads "This isn't a settings file from Load Shedder." with no Replace; the site's own export previews with nothing added or removed; the export without one load lists it under Removed with the removal warning, and Cancel leaves the stored loads unchanged; Replace with the own export puts focus on Cancel in the inline confirmation, then shows "Settings imported" on the Overview; a file with one load's rated power set to 777 lists it under Changed, and after Replace the server stores 777 and the load's page shows it (no stale working copy); last, the original export is imported again and the stored rated power is the original one. Screenshots: `import-*.png` (frame 6, the toast, is `import-toast.png`).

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
- `mock/fixture.mjs` holds the fake `hass` and status feed (one site "Home", supply Generator, 72 % of the limit with the mark at 90 %, three
  tiers, seven loads, an admin user); `mock/page.html` defines the default Home Assistant theme variables, stub `ha-icon` (real mdi paths from `@mdi/js`) and `ha-card` elements, and mounts
  `<load-shedder-household-panel>` (`?lang=en|ar&theme=light|dark&w=<px>`; `narrow` below 870 px, `dir="rtl"` for `ar`).
- Env overrides: `PW_FRONTEND` (a checkout with `node_modules/@playwright/test`), `CHROME` (chrome-headless-shell),
  `MOCKUP` (the mockup HTML file).

`node e2e/mock/shoot.mjs --panel admin --out <dir>` does the same for the admin panel and both admin mockups
(`admin-layout-c-v2.html`, `admin-pr2-v1.html`; folder override `MOCKUP_ADMIN_DIR`): `mock/admin.html` mounts
`<load-shedder-admin-panel>` on `mock/admin-fixture.mjs` (states `setup`, `running` and, for the Import page of import-v1, `imp-3`, `imp-4`, `imp-5a`, `imp-5b`, `imp-5c`, `imp-5d`; `callWS` and both feeds answered from
the mockups' data), `mock/shoot-admin.mjs` writes `admin-<state>-<route>-<lang>-<theme>-<width>.png` (routes `list` at
360, `overview`, `activity`, `sources-dirty` = two staged edits and one validate problem) and the `mockup-admin-*.png`
crops. The route is in the page URL (`section=`); `--pass "a=b&c=d"` adds further query parameters.

Power now (read-only, en, 1280, owner; after the range-error checks): the Overview's Power now card draws a meter whose label reads "… of the grid's/generator's/inverter's …", whose legend names where switching off starts ("Switches devices off from …") and whose mark sits between 0 and 100 %; the household panel's Load shedding card draws the bar ("N % of the limit") with the same mark and the same percentage. A battery without a limit (frame A6) needs the house to run on the battery, which the scratch setup's input numbers do not reach; the mock harness states `pn-a1`..`pn-a7` and `HOUSEHOLD_VARIANT=pct72|battery-missing|pct94|pct51-battery` (every tier on; none shed except `pct94`, which keeps one) draw it. Screenshots: `power-now-overview.png`, `power-now-household.png`.
