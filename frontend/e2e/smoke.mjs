// Real-instance smoke test of the household card and panel (not part of CI). See README.md.
import { mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  BASE,
  CLIENT_ID,
  ENTRY_ID,
  connect,
  login,
  onboardOwner,
  prepare,
  setState,
  start,
  states,
  waitUp,
} from "./instance.mjs";
import { loadTierPages, pr3b2Flow } from "./loads-scenario.mjs";
import { importFlow } from "./import-scenario.mjs";
import { powerNowFlow } from "./power-now-scenario.mjs";
import { rangeErrorsFlow } from "./range-errors-scenario.mjs";
import { pr3b1Flow, sourcePages, sourceShots, sourcesFlow } from "./sources-scenario.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "out");
const SCRATCH = "/tmp/opencode/ls-e2e";
const PW_FRONTEND = process.env.PW_FRONTEND ?? "/root/ha-workspace/upstream/frontend";
const require = createRequire(join(PW_FRONTEND, "package.json"));
const { chromium } = require("@playwright/test");
const SHELL_DIR = join(process.env.HOME, ".cache/ms-playwright");
const shellRoot = readdirSync(SHELL_DIR).find((d) => d.startsWith("chromium_headless_shell-"));
const EXEC = process.env.CHROME ?? join(SHELL_DIR, shellRoot, "chrome-headless-shell-linux64/chrome-headless-shell");

const results = [];
const check = (name, ok, detail = "") => {
  results.push(ok);
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  -- ${detail}` : ""}`);
};
const shots = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
prepare(SCRATCH);
const hass = start(SCRATCH);
let browser;
let code = 1;
let cleaning;
/** Idempotent: every caller (a second signal included) waits for the one cleanup, so nobody exits before hass is dead. */
function cleanup() {
  cleaning ??= (async () => {
    await browser?.close().catch(() => {});
    hass.proc.kill("SIGTERM");
    const timer = setTimeout(() => hass.proc.kill("SIGKILL"), 10000);
    await new Promise((r) =>
      hass.proc.exitCode !== null || hass.proc.signalCode !== null ? r() : hass.proc.once("exit", r)
    );
    clearTimeout(timer);
  })();
  return cleaning;
}
for (const [sig, exitCode] of [
  ["SIGINT", 130],
  ["SIGTERM", 143],
])
  process.on(sig, async () => {
    await cleanup();
    process.exit(exitCode);
  });
try {
  await waitUp();
  const owner = await onboardOwner();
  const ownerToken = owner.access_token;
  const ws = await connect(ownerToken);
  // The scratch config sits on a non-default port: confirm it, or HA shows a blocking dialog and reverts it.
  await ws.call({ type: "http/config/promote" }).catch((e) => console.log("INFO  http promote:", e.message));

  // Second, non-admin user.
  const created = await ws.call({ type: "config/auth/create", name: "Guest", group_ids: ["system-users"] });
  await ws.call({
    type: "config/auth_provider/homeassistant/create",
    user_id: created.user.id,
    username: "guest",
    password: "guest-pass-1",
  });
  const guest = await login("guest", "guest-pass-1");

  // Dashboard with the card.
  await ws.call({
    type: "lovelace/dashboards/create",
    url_path: "ls-test",
    title: "LS",
    icon: "mdi:flash",
    show_in_sidebar: true,
    require_admin: false,
    mode: "storage",
  });
  await ws.call({
    type: "lovelace/config/save",
    url_path: "ls-test",
    config: {
      title: "LS",
      views: [{ title: "Home", path: "home", cards: [{ type: "custom:load-shedder-household-card" }] }],
    },
  });

  // Wait for the integration entities.
  let all = [];
  for (let i = 0; i < 60; i++) {
    all = await states(ownerToken);
    if (all.filter((s) => s.entity_id.startsWith("select.") && s.entity_id.includes("override")).length >= 3) break;
    await sleep(2000);
  }
  const overrides = all.filter((s) => s.entity_id.startsWith("select.") && s.entity_id.includes("override"));
  check(
    "setup: three override select entities exist",
    overrides.length === 3,
    overrides.map((s) => s.entity_id).join(",")
  );
  const statuses = all
    .filter((s) => s.entity_id.startsWith("sensor.") && s.entity_id.includes("status"))
    .map((s) => `${s.entity_id}=${s.state}`);
  console.log("INFO  status sensors:", statuses.join(", "));

  // Provoke a decision: grid reading over the cap.
  await setState(ownerToken, "input_number", "set_value", { entity_id: "input_number.grid_w", value: 3000 });
  let shedSeen = false;
  for (let i = 0; i < 40 && !shedSeen; i++) {
    await sleep(3000);
    const now = await states(ownerToken);
    shedSeen = now.some(
      (s) => s.entity_id.startsWith("sensor.") && s.entity_id.includes("status") && s.state === "shed"
    );
  }
  console.log(`INFO  shed state reached: ${shedSeen}`);

  browser = await chromium.launch({ executablePath: EXEC, args: ["--no-sandbox"] });

  async function newPage(tokens, { lang, dark, width }) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      colorScheme: dark ? "dark" : "light",
      locale: lang,
    });
    const hassTokens = {
      access_token: tokens.access_token,
      token_type: "Bearer",
      expires_in: 1800,
      hassUrl: BASE,
      clientId: CLIENT_ID,
      expires: Date.now() + 1800000,
      refresh_token: tokens.refresh_token,
    };
    await context.addInitScript(
      ([tk, isDark]) => {
        localStorage.setItem("hassTokens", JSON.stringify(tk));
        localStorage.setItem("selectedTheme", JSON.stringify({ dark: isDark }));
      },
      [hassTokens, dark]
    );
    const page = await context.newPage();
    const problems = [];
    page.on("console", (m) => {
      if (m.type() === "error" && (m.location().url ?? "").includes("/load_shedder_static/"))
        problems.push(`console: ${m.text()}`);
    });
    page.on("pageerror", (e) => {
      if ((e.stack ?? "").includes("/load_shedder_static/")) problems.push(`pageerror: ${e.message}`);
    });
    page.on("response", (r) => {
      if (r.url().includes("/load_shedder_static/") && r.status() >= 400)
        problems.push(`http ${r.status()} ${r.url()}`);
    });
    return { page, context, problems };
  }

  async function snap(page, name) {
    const path = join(OUT, `${name}.png`);
    await page.screenshot({ path });
    shots.push(path);
  }

  /** Elements inside the card/panel hosts that extend past the viewport; document overflow flag. */
  const overflow = (page, hostTag) =>
    page.evaluate((tag) => {
      const vw = document.documentElement.clientWidth;
      const wide = [];
      const walk = (root) => {
        for (const el of root.querySelectorAll("*")) {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && (r.right > vw + 1 || r.left < -1))
            wide.push(
              `${el.localName}${el.className ? "." + String(el.className).split(" ")[0] : ""} [${Math.round(r.left)},${Math.round(r.right)}]`
            );
          if (el.shadowRoot) walk(el.shadowRoot);
        }
      };
      const find = (root) => {
        for (const el of root.querySelectorAll("*")) {
          if (el.localName === tag) return el;
          if (el.shadowRoot) {
            const f = find(el.shadowRoot);
            if (f) return f;
          }
        }
        return null;
      };
      const host = find(document);
      if (host?.shadowRoot) walk(host.shadowRoot);
      const se = document.scrollingElement;
      return {
        docOverflow: se.scrollWidth > se.clientWidth,
        scrollWidth: se.scrollWidth,
        clientWidth: se.clientWidth,
        wide,
      };
    }, hostTag);

  /** Touch targets and theme variables of a host, walking every open shadow root below it. */
  const inspect = (page, hostTag) =>
    page.evaluate((tag) => {
      const find = (root) => {
        for (const el of root.querySelectorAll("*")) {
          if (el.localName === tag) return el;
          if (el.shadowRoot) {
            const f = find(el.shadowRoot);
            if (f) return f;
          }
        }
        return null;
      };
      const host = find(document);
      const targets = [];
      const walk = (root) => {
        for (const el of root.querySelectorAll("*")) {
          if (el.matches("button, [role=button], select, a")) {
            const r = el.getBoundingClientRect();
            targets.push({
              what: el.localName + (el.textContent ? `:${el.textContent.trim().slice(0, 16)}` : ""),
              h: Math.round(r.height),
              shown: r.width > 0 && r.height > 0,
            });
          }
          if (el.shadowRoot) walk(el.shadowRoot);
        }
      };
      walk(host.shadowRoot);
      const cs = getComputedStyle(host);
      return {
        dir: host.getAttribute("dir"),
        vars: Object.fromEntries(
          ["--ls-gap", "--ls-text", "--ls-surface", "--ls-accent"].map((v) => [v, cs.getPropertyValue(v).trim()])
        ),
        targets: targets.filter((t) => t.shown),
      };
    }, hostTag);
  const themeVars = {};
  const checkTargets = (tag, what, info) =>
    check(
      `[${tag}] ${what}: every button/select/link is >= 48 px high`,
      info.targets.length > 0 && info.targets.every((t) => t.h >= 48),
      `n=${info.targets.length} min=${info.targets.length === 0 ? "n/a" : Math.min(...info.targets.map((t) => t.h))} small=${info.targets
        .filter((t) => t.h < 48)
        .map((t) => t.what + "=" + t.h)
        .join(",")}`
    );

  /** Open every collapsed tier row of a host through its devices button ("Devices in …"): the load rows live inside. */
  const expandTiers = async (page, host) => {
    const heads = page.locator(`${host} ls-tier-row button.devices[aria-expanded=false]`);
    for (let n = await heads.count(); n > 0; n = await heads.count()) {
      await heads.first().click();
      await sleep(150);
    }
  };
  const pillText = (row) =>
    row.locator("ls-status-pill").evaluate((el) => (el.shadowRoot?.textContent ?? "").replace(/\s+/g, " ").trim());
  const CARD = "load-shedder-household-card";
  const PANEL = "load-shedder-household-panel";
  const ADMIN = "load-shedder-admin-panel";
  const SECTIONS = ["overview", "sources", "tiers", "loads", "activity", "options"];
  /** What shows once each section page has rendered its content. */
  const SECTION_READY = {
    overview: `${ADMIN} ls-admin-overview [data-load]`,
    activity: `${ADMIN} ls-admin-trace`,
    sources: `${ADMIN} ls-admin-settings [data-section=sources] [data-row]`,
    tiers: `${ADMIN} ls-admin-settings [data-section=tiers] [data-row]`,
    loads: `${ADMIN} ls-admin-settings [data-section=loads] [data-row]`,
    options: `${ADMIN} ls-admin-settings [data-section=options]`,
  };
  /** Open the admin panel and wait for its navigation (the list page on a phone, the side nav wide). */
  const openAdmin = async (page, section) => {
    await page.goto(`${BASE}/load-shedder-admin?config_entry=${ENTRY_ID}${section ? `&section=${section}` : ""}`);
    await page
      .locator(section ? SECTION_READY[section] : `${ADMIN} ls-admin-nav button[data-section="overview"]`)
      .first()
      .waitFor({ timeout: 60000 });
    await sleep(800);
  };
  /** Go to a section through the navigation; on a phone section page, back to the list first. */
  const openSection = async (page, section) => {
    // An item page: Back returns to its section page (the item header's back button).
    const itemBack = page.locator(`${ADMIN} ls-admin-item-header .back`);
    if ((await itemBack.count()) > 0) {
      await itemBack.first().click();
      await sleep(400);
    }
    const nav = page.locator(`${ADMIN} ls-admin-nav button[data-section="${section}"]`);
    if (!(await nav.isVisible())) {
      await page.locator(`${ADMIN} button.ls-back`).click();
      await nav.waitFor({ timeout: 10000 });
    }
    await nav.click();
    await page.locator(SECTION_READY[section]).first().waitFor({ timeout: 30000 });
    await sleep(600);
  };
  /** Open a row's item page from its section page; wait for the page's header. Returns the item id. */
  const openFirstRow = async (page, section, hasText) => {
    const row = page
      .locator(`${ADMIN} ls-admin-settings [data-section=${section}] [data-row]`, hasText ? { hasText } : {})
      .first();
    const id = await row.getAttribute("data-row");
    await row.locator("button.ls-lrow-main").click();
    await page.locator(`${ADMIN} ls-admin-item-header[data-item="${id}"]`).waitFor({ timeout: 30000 });
    await sleep(700);
    return id;
  };
  /** Press an entry of the ⋮ menu by its visible text. */
  const pressMenu = async (page, name) => {
    await page.locator(`${ADMIN} ls-admin-menu button.trigger`).click();
    await page.locator(`${ADMIN} ls-admin-menu [role=menuitem]`, { hasText: name }).click();
  };
  const setLanguage = (lang) => ws.call({ type: "frontend/set_user_data", key: "language", value: { language: lang } });

  for (const lang of ["en", "ar"]) {
    await setLanguage(lang);
    for (const dark of [false, true]) {
      const theme = dark ? "dark" : "light";
      for (const width of [360, 768, 1280]) {
        const tag = `${lang}-${theme}-${width}`;
        const { page, context, problems } = await newPage(owner, { lang, dark, width });
        try {
          // Card
          await page.goto(`${BASE}/ls-test/home`);
          await page.locator(`${CARD} ls-tier-row`).first().waitFor({ timeout: 60000 });
          await expandTiers(page, CARD);
          await page.locator(`${CARD} ls-load-row`).first().waitFor({ timeout: 60000 });
          await sleep(500);
          const rows = await page.locator(`${CARD} ls-load-row`).count();
          const texts = await page
            .locator(`${CARD} ls-load-row ls-status-pill`)
            .evaluateAll((els) => els.map((el) => (el.shadowRoot?.textContent ?? "").replace(/\s+/g, " ").trim()));
          check(
            `[${tag}] card: three load rows (inside the expanded tier rows) with state text`,
            rows === 3 && texts.length === 3 && texts.every((t) => t.trim().length > 0),
            `rows=${rows} states=${JSON.stringify(texts.map((t) => t.trim()))}`
          );
          await snap(page, `${tag}-card`);
          const cardOverflow = await overflow(page, CARD);
          if (width === 360 || lang === "ar")
            check(
              `[${tag}] card: no horizontal overflow`,
              !cardOverflow.docOverflow && cardOverflow.wide.length === 0,
              `${cardOverflow.scrollWidth}/${cardOverflow.clientWidth} ${cardOverflow.wide.slice(0, 5).join(" | ")}`
            );
          const info = await inspect(page, CARD);
          themeVars[`${lang}-${width}-${theme}`] = info.vars;
          check(
            `[${tag}] card: dir attribute matches language`,
            info.dir === (lang === "ar" ? "rtl" : "ltr"),
            `dir=${info.dir}`
          );
          check(
            `[${tag}] card: --ls-* theme variables resolve`,
            Object.values(info.vars).every((v) => v !== ""),
            JSON.stringify(info.vars)
          );
          if (width !== 768) checkTargets(tag, "card", info);
          if (width === 1280 && !dark) {
            const custom = await page.evaluate(
              () => window.customCards?.some((c) => c.type === "load-shedder-household-card") ?? false
            );
            check(`[${tag}] window.customCards lists the card`, custom);
          }
          // Override press, in English at the widest viewport
          if (lang === "en" && width === 1280 && !dark) {
            const overrideId =
              overrides.map((s) => s.entity_id).find((id) => id.includes("pump")) ?? overrides[0].entity_id;
            const readState = async (id) => (await states(ownerToken)).find((s) => s.entity_id === id)?.state ?? "";
            const before = await readState(overrideId);
            check(
              "card: the pump override is 'automatic' before the press",
              before === "automatic",
              `${overrideId}=${before}`
            );
            const row = page.locator(`${CARD} ls-load-row`, { hasText: "Garden pump" });
            const shortest = (
              (await states(ownerToken)).find((s) => s.entity_id === overrideId)?.attributes?.options ?? []
            )
              .filter((o) => /^keep_on_\d+$/.test(o))
              .sort((x, y) => Number(x.slice(8)) - Number(y.slice(8)))[0];
            const statusAttrs = async () =>
              (await states(ownerToken)).find((s) => s.entity_id === "sensor.garden_pump_status") ?? {
                state: "",
                attributes: {},
              };
            check(
              "card: the shed pump is not yet requested before the press",
              (await statusAttrs()).attributes.turn_on_requested !== true,
              `state=${(await statusAttrs()).state}`
            );
            await row.getByRole("button", { name: /^Turn on now/ }).click();
            let state = "";
            let requested = false;
            for (let i = 0; i < 20; i++) {
              await sleep(500);
              state = await readState(overrideId);
              requested = (await statusAttrs()).attributes.turn_on_requested === true;
              if (state === shortest && requested) break;
            }
            check(
              "card: pressing 'Turn on now' sets the override select to the shortest keep-on option",
              Boolean(shortest) && state === shortest,
              `${overrideId}=${state} (shortest=${shortest})`
            );
            check("card: the pump status sensor reports turn_on_requested=true", requested);
            await sleep(1500);
            const rowText = (await row.evaluate((el) => el.shadowRoot.textContent)).replace(/\s+/g, " ").trim();
            check("card: the row shows 'Requested…'", rowText.includes("Requested…"), rowText);
            check(
              "card: the requested row offers Cancel and no Turn on now",
              (await row.getByRole("button", { name: /^Cancel/ }).count()) > 0 &&
                (await row.getByRole("button", { name: /^Turn on now/ }).count()) === 0
            );
            const reasonText = (await statusAttrs()).attributes.reason_text ?? "";
            console.log(
              `INFO  pump reason_text: ${JSON.stringify(reasonText)} reason: ${(await statusAttrs()).attributes.reason}`
            );
            // The scenario restores nothing before the request, so `waiting_restore` never legitimately appears here;
            // extend the list if a scenario restores a load first.
            const SPECIFIC = ["admission", "min_off", "stale_hold", "on"];
            const reasonKey = (await statusAttrs()).attributes.reason;
            check(
              "card: the waiting reason is a specific one (admission / min_off / stale_hold), never waiting_restore (the row itself shows only Requested…)",
              SPECIFIC.includes(reasonKey) && reasonText.trim().length > 0,
              `reason=${reasonKey} text=${reasonText}`
            );
            await snap(page, `${tag}-card-after-override`);
            // Observation: the grid stays overloaded (3000 W vs the 1000 W cap), so the load must stay shed, never silently.
            const trail = [];
            let silent = false;
            for (let i = 0; i < 20; i++) {
              const status = await statusAttrs();
              const sw = await readState("input_boolean.pump");
              trail.push(`${i * 5}s:${status.state}/${sw}/${status.attributes.reason ?? "-"}`);
              if (
                status.state === "shed" &&
                (!(status.attributes.reason_text ?? "").trim() || !SPECIFIC.includes(status.attributes.reason))
              )
                silent = true;
              if (sw === "on" && (status.state === "override" || status.state === "on")) break;
              await sleep(5000);
            }
            console.log(`INFO  after turn on now (status/pump switch/reason): ${trail.join(" ")}`);
            const final = await statusAttrs();
            check(
              "card: with the overload the pump stays shed (or restores) and its reason is specific in the whole 100 s trail",
              !silent && (final.state !== "shed" || SPECIFIC.includes(final.attributes.reason)),
              `${final.state}: ${final.attributes.reason_text}`
            );
            const attrs = final.attributes;
            console.log(
              `INFO  pump status attributes: ${JSON.stringify({ reason: attrs.reason, reason_text: attrs.reason_text, eta: attrs.eta, override_until: attrs.override_until, turn_on_requested: attrs.turn_on_requested })}`
            );
            console.log(
              `INFO  supply: ${await readState("sensor.home_supply")}  grid_w: ${await readState("input_number.grid_w")}`
            );
          }
          // Tier switch and the global pause, in English at the widest viewport (the household controls of this redesign)
          if (lang === "en" && width === 1280 && !dark) {
            await page.goto(`${BASE}/ls-test/home`);
            await page.locator(`${CARD} ls-tier-row`).first().waitFor({ timeout: 60000 });
            await sleep(1000);
            const stateOf = async (id) => (await states(ownerToken)).find((s) => s.entity_id === id)?.state ?? "";

            // Global pause: "Off" in the segmented control.
            const pauseId = (await states(ownerToken)).find(
              (s) => s.entity_id.startsWith("select.") && (s.attributes.options ?? []).includes("pause_until_resumed")
            )?.entity_id;
            check("card: a pause select offers pause_until_resumed", Boolean(pauseId), `${pauseId}`);
            if (pauseId) {
              const sheddingSwitch = page.locator(`${CARD} ls-shedding-card ls-switch button`);
              try {
                await page.locator(`${CARD} ls-shedding-card ls-segmented button`, { hasText: /^\s*Off\s*$/ }).click();
                let sel = "";
                for (let i = 0; i < 20 && sel !== "pause_until_resumed"; i++) {
                  await sleep(500);
                  sel = await stateOf(pauseId);
                }
                check(
                  "card: picking Off sets the pause select to pause_until_resumed",
                  sel === "pause_until_resumed",
                  `${pauseId}=${sel}`
                );
                await sleep(1000);
                check(
                  "card: the header switch is off after picking Off",
                  (await sheddingSwitch.getAttribute("aria-checked")) === "false"
                );
                check(
                  "card: the paused line says the pause lasts until turned back on",
                  (await page.locator(`${CARD} ls-shedding-card`).evaluate((el) => el.shadowRoot.textContent)).includes(
                    "Paused until turned back on"
                  )
                );
                await snap(page, `${tag}-card-paused`);
                await sheddingSwitch.click();
                let auto = "";
                for (let i = 0; i < 20 && auto !== "automatic"; i++) {
                  await sleep(500);
                  auto = await stateOf(pauseId);
                }
                check(
                  "card: the header switch turns load shedding back on (select is automatic)",
                  auto === "automatic",
                  `${pauseId}=${auto}`
                );
              } finally {
                if ((await stateOf(pauseId)) !== "automatic") {
                  await sheddingSwitch.click().catch(() => {});
                  await sleep(1500);
                }
              }
            }
          }
          // Panel
          await page.goto(`${BASE}/load-shedder`);
          await page.locator(PANEL).first().waitFor({ timeout: 60000 });
          await page.locator(`${PANEL} .ls-header-title`).first().waitFor({ timeout: 30000 });
          await sleep(1000);
          const panelText = await page.evaluate((tag) => {
            const find = (root) => {
              for (const el of root.querySelectorAll("*")) {
                if (el.localName === tag) return el;
                if (el.shadowRoot) {
                  const f = find(el.shadowRoot);
                  if (f) return f;
                }
              }
              return null;
            };
            const host = find(document);
            const collect = (root) =>
              (root.textContent ?? "") +
              [...root.querySelectorAll("*")].map((e) => (e.shadowRoot ? collect(e.shadowRoot) : "")).join(" ");
            return { text: collect(host.shadowRoot), dir: host.getAttribute("dir") };
          }, PANEL);
          if (lang === "en" && width === 1280 && !dark) {
            for (const t of ["Essentials", "Comfort", "Luxury"])
              check(`panel: lists tier ${t}`, panelText.text.includes(t));
            for (const t of ["Load shedding", "Tiers"])
              check(`panel: shows the '${t}' card`, panelText.text.includes(t));
            check(
              "panel: Recent actions moved to the admin panel (not in the household panel)",
              !panelText.text.includes("Recent actions")
            );
          }
          if (lang === "en" && width === 1280 && !dark) {
            await expandTiers(page, PANEL);
            check(
              "panel: the expanded tier rows hold the three load rows",
              (await page.locator(`${PANEL} ls-tier-row ls-load-row`).count()) === 3
            );
            check(
              "panel: the household panel offers no Keep off and no Keep on 2 h button",
              (await page
                .locator(`${PANEL} ls-load-row`)
                .getByRole("button", { name: /Keep off|Keep on/ })
                .count()) === 0
            );
            check(
              "panel: the Load shedding card has the header switch, the segmented control and the supply meter",
              (await page.locator(`${PANEL} ls-shedding-card ls-switch`).count()) > 0 &&
                (await page.locator(`${PANEL} ls-shedding-card ls-segmented`).count()) > 0 &&
                (await page.locator(`${PANEL} ls-shedding-card ls-meter`).count()) > 0
            );
          }
          if (width !== 768) checkTargets(tag, "panel", await inspect(page, PANEL));
          check(
            `[${tag}] panel: dir attribute matches language`,
            panelText.dir === (lang === "ar" ? "rtl" : "ltr"),
            `dir=${panelText.dir}`
          );
          await snap(page, `${tag}-panel`);
          if (width === 360) {
            const pillHeights = await page
              .locator(`${PANEL} ls-tier-row ls-status-pill`)
              .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().height)));
            check(
              `[${tag}] panel: tier pills stay on one line at 360 px`,
              pillHeights.length >= 3 && pillHeights.every((h) => h <= 40),
              `heights=${pillHeights.join(",")}`
            );
          }
          const panelOverflow = await overflow(page, PANEL);
          if (width === 360)
            check(
              `[${tag}] panel: no horizontal overflow`,
              !panelOverflow.docOverflow && panelOverflow.wide.length === 0,
              `${panelOverflow.scrollWidth}/${panelOverflow.clientWidth} ${panelOverflow.wide.slice(0, 5).join(" | ")}`
            );
          check(`[${tag}] no console errors from our bundles`, problems.length === 0, problems.slice(0, 3).join(" | "));
          // Admin link on the household panel, then the admin panel itself
          const adminHref = await page.locator(`${PANEL} a.ls-admin-link`).first().getAttribute("href");
          check(
            `[${tag}] panel: the owner sees the Admin link to the admin panel`,
            adminHref === `/load-shedder-admin?config_entry=${ENTRY_ID}`,
            `href=${adminHref}`
          );
          await openAdmin(page);
          // A phone opens on the list of sections, a wide screen on the Overview.
          const narrow = width < 870;
          if (narrow) {
            await snap(page, `${tag}-admin-list`);
            const listInfo = await inspect(page, ADMIN);
            check(
              `[${tag}] admin: a phone opens on the list of six sections`,
              (await page.locator(`${ADMIN} ls-admin-nav button[data-section]`).count()) === 6
            );
            if (width === 360) {
              const o = await overflow(page, ADMIN);
              check(
                `[${tag}] admin list: no horizontal overflow`,
                !o.docOverflow && o.wide.length === 0,
                `${o.scrollWidth}/${o.clientWidth} ${o.wide.slice(0, 5).join(" | ")}`
              );
            }
            if (width !== 768) checkTargets(tag, "admin list", listInfo);
          } else {
            const current = await page
              .locator(`${ADMIN} ls-admin-nav button[aria-current="page"]`)
              .getAttribute("data-section");
            check(`[${tag}] admin: a wide screen opens on the Overview`, current === "overview", `current=${current}`);
          }
          for (const section of SECTIONS) {
            await openSection(page, section);
            const where = await page.evaluate(() => new URLSearchParams(location.search).get("section"));
            check(`[${tag}] admin ${section}: the address names the section`, where === section, `section=${where}`);
            const sectionInfo = await inspect(page, ADMIN);
            check(
              `[${tag}] admin ${section}: dir attribute matches language`,
              sectionInfo.dir === (lang === "ar" ? "rtl" : "ltr"),
              `dir=${sectionInfo.dir}`
            );
            if (width === 360) {
              const o = await overflow(page, ADMIN);
              check(
                `[${tag}] admin ${section}: no horizontal overflow`,
                !o.docOverflow && o.wide.length === 0,
                `${o.scrollWidth}/${o.clientWidth} ${o.wide.slice(0, 5).join(" | ")}`
              );
            }
            if (width !== 768) checkTargets(tag, `admin ${section}`, sectionInfo);
            await snap(page, `${tag}-admin-${section}`);
          }
          check(
            `[${tag}] admin: no console errors from our bundles`,
            problems.length === 0,
            problems.slice(0, 3).join(" | ")
          );

          // Every kind of item page: opened from its row, right dir, no overflow at 360, 48 px targets, Back works.
          for (const section of ["sources", "tiers", "loads"]) {
            await openSection(page, section);
            const id = await openFirstRow(page, section);
            const where = await page.evaluate(() => Object.fromEntries(new URLSearchParams(location.search)));
            check(
              `[${tag}] item page (${section}): the address names the section and the item`,
              where.section === section && where.item === id,
              `section=${where.section} item=${where.item}`
            );
            const itemInfo = await inspect(page, ADMIN);
            check(
              `[${tag}] item page (${section}): dir attribute matches language`,
              itemInfo.dir === (lang === "ar" ? "rtl" : "ltr"),
              `dir=${itemInfo.dir}`
            );
            if (width === 360) {
              const o = await overflow(page, ADMIN);
              check(
                `[${tag}] item page (${section}): no horizontal overflow`,
                !o.docOverflow && o.wide.length === 0,
                `${o.scrollWidth}/${o.clientWidth} ${o.wide.slice(0, 5).join(" | ")}`
              );
            }
            if (width !== 768) checkTargets(tag, `item page (${section})`, itemInfo);
            await snap(page, `${tag}-admin-item-${section}`);
            await page.locator(`${ADMIN} ls-admin-item-header .back`).first().click();
            await page.locator(`${ADMIN} ls-admin-settings [data-section=${section}] [data-row]`).first().waitFor({
              timeout: 30000,
            });
            const back = await page.evaluate(() => Object.fromEntries(new URLSearchParams(location.search)));
            check(
              `[${tag}] item page (${section}): Back returns to the section page`,
              back.section === section && back.item === undefined,
              `section=${back.section} item=${back.item}`
            );
          }

          await openSection(page, "sources");
          await sourceShots({ page, tag, lang, width, snap, check, overflow, inspect, checkTargets, sleep });
          await sourcePages({ page, tag, lang, width, check, overflow, inspect, checkTargets, sleep });
          await loadTierPages({ page, tag, lang, width, check, overflow, inspect, checkTargets, sleep });
          check(
            `[${tag}] sources: no console errors from our bundles`,
            problems.length === 0,
            problems.slice(0, 3).join(" | ")
          );
        } catch (e) {
          check(`[${tag}] page flow`, false, String(e).split("\n")[0]);
          await snap(page, `${tag}-error`).catch(() => {});
        } finally {
          await context.close();
        }
      }
    }
  }

  // Admin panel, functional flow (owner, en, light, 1280). Runs before the guest's release_all call.
  await setLanguage("en");
  {
    const { page, context, problems } = await newPage(owner, { lang: "en", dark: false, width: 1280 });
    const statusOf = async (id) =>
      (await states(ownerToken)).find((s) => s.entity_id === `sensor.${id}_status`) ?? { state: "", attributes: {} };
    const loadIds = ["water_heater", "air_conditioner", "garden_pump"];
    try {
      await openAdmin(page, "overview");
      const rows = page.locator(`${ADMIN} ls-admin-overview [data-load]`);
      check("admin: the overview lists three loads", (await rows.count()) === 3, `n=${await rows.count()}`);
      const shedRows = rows.filter({ hasText: /Switched off/ });
      const shedCount = await shedRows.count();
      check("admin: at least one load is shown as shed", shedCount > 0, `shed rows=${shedCount}`);
      for (let i = 0; i < shedCount; i++)
        await shedRows
          .nth(i)
          .getByRole("button", { name: /^Why now:/ })
          .click();
      await sleep(500);
      const blocks = await page.locator(`${ADMIN} ls-admin-overview ls-admin-load-why .ls-result-blocks`).count();
      check("admin: a shed load's 'why now' has at least one blocks check", blocks > 0, `blocks=${blocks}`);
      await snap(page, "admin-why-now");

      await openSection(page, "activity");
      await page.locator(`${ADMIN} ls-admin-trace li.ls-row`).first().waitFor({ timeout: 30000 });
      const records = await page.locator(`${ADMIN} ls-admin-trace li.ls-row`).count();
      const shedRecords = await page.locator(`${ADMIN} ls-admin-trace li.ls-row`, { hasText: /switched off/i }).count();
      check(
        "admin: Activity shows at least one switched-off record",
        records > 0 && shedRecords > 0,
        `records=${records} shed=${shedRecords}`
      );
      await snap(page, "admin-trace");
      const RELEASE_RECORD = /turned back on|release|restor/i;
      await openSection(page, "overview");

      // The ⋮ menu: Export settings, Import settings, Release all switched-off devices, Open in Home Assistant.
      await page.locator(`${ADMIN} ls-admin-menu button.trigger`).click();
      const menuItems = await page
        .locator(`${ADMIN} ls-admin-menu [role=menuitem]`)
        .evaluateAll((els) => els.map((el) => el.textContent.trim()));
      check(
        "admin: the ⋮ menu offers Export, Import, Release all and Open in Home Assistant",
        menuItems.length === 4 &&
          /^Export/.test(menuItems[0]) &&
          /^Import/.test(menuItems[1]) &&
          /^Release all/.test(menuItems[2]) &&
          /Home Assistant/.test(menuItems[3]),
        JSON.stringify(menuItems)
      );
      await page.keyboard.press("Escape");

      // Export
      const [download] = await Promise.all([
        page.waitForEvent("download", { timeout: 30000 }),
        pressMenu(page, "Export"),
      ]);
      const file = join(OUT, "export.json");
      await download.saveAs(file);
      const exported = JSON.parse(readFileSync(file, "utf8"));
      check(
        "admin: Export downloads JSON with 8 subentries",
        Array.isArray(exported.subentries) && exported.subentries.length === 8,
        `${download.suggestedFilename()} subentries=${exported.subentries?.length}`
      );

      // Release all
      const before = Object.fromEntries(await Promise.all(loadIds.map(async (id) => [id, (await statusOf(id)).state])));
      console.log(`INFO  statuses before release: ${JSON.stringify(before)}`);
      let wasShed = loadIds.filter((id) => before[id] === "shed");
      // Under the seeded overload every restore is blocked (admission), so Release all could change nothing visible.
      // Bring the grid reading under the cap and let the engine settle first: the release is then what restores a load.
      await setState(ownerToken, "input_number", "set_value", { entity_id: "input_number.grid_w", value: 50 });
      await sleep(15000);
      wasShed = (await Promise.all(wasShed.map(async (id) => [id, (await statusOf(id)).state])))
        .filter(([, st]) => st === "shed")
        .map(([id]) => id);
      console.log(`INFO  still shed after the grid dropped under the cap: ${wasShed.join(",")}`);
      const reasonBefore = Object.fromEntries(
        await Promise.all(wasShed.map(async (id) => [id, (await statusOf(id)).attributes.reason ?? ""]))
      );
      // Baseline taken now, after the settle: only release/restore records of the loads still shed count as Release all's effect.
      const NAMES = { water_heater: "Water heater", air_conditioner: "Air conditioner", garden_pump: "Garden pump" };
      const countRecords = async () => {
        await openSection(page, "activity");
        await page.locator(`${ADMIN} ls-admin-trace li.ls-row`).first().waitFor({ timeout: 30000 });
        let n = 0;
        for (const id of wasShed)
          n += await page
            .locator(`${ADMIN} ls-admin-trace li.ls-row`, { hasText: RELEASE_RECORD })
            .filter({ hasText: NAMES[id] })
            .count();
        await openSection(page, "overview");
        return n;
      };
      const releaseRecordsBefore = await countRecords();
      // The earlier household "Turn on now" request is not a release in force: the Shedding card still offers Release all.
      const releaseButton = page
        .locator(`${ADMIN} ls-admin-shedding-card`)
        .getByRole("button", { name: /^Release all/ });
      await releaseButton.waitFor({ timeout: 30000 });
      check(
        "admin: after a household 'Turn on now' the Shedding card offers Release all and no Cancel release",
        (await releaseButton.count()) > 0 && (await page.getByRole("button", { name: /^Cancel release/ }).count()) === 0
      );
      await page.locator(`${ADMIN} ls-admin-menu button.trigger`).click();
      const menuRelease = page.locator(`${ADMIN} ls-admin-menu [role=menuitem]`, { hasText: "Release all" });
      check(
        "admin: the ⋮ menu's Release all is enabled while a device is switched off",
        (await menuRelease.getAttribute("aria-disabled")) === null
      );
      await page.keyboard.press("Escape");
      await pressMenu(page, "Release all");
      await page.locator(`${ADMIN} ls-admin-confirm [role=alertdialog]`).waitFor({ timeout: 10000 });
      await snap(page, "admin-release-confirm");
      await page.locator(`${ADMIN} ls-admin-confirm button.ls-primary`).click();
      // The release may end at once (an allowed tier drops it), so "Cancel release" is not guaranteed to show.
      await page.locator(`${ADMIN} ls-admin-confirm [role=alertdialog]`).waitFor({ state: "detached", timeout: 30000 });
      check("admin: confirming Release all closes the confirmation", true);
      let moved = "";
      const trail = [];
      for (let i = 0; i < 20 && moved === ""; i++) {
        for (const id of wasShed) {
          const st = await statusOf(id);
          const reason = st.attributes.reason ?? "";
          const text = (st.attributes.reason_text ?? "").trim();
          trail.push(`${i * 5}s:${id}:${st.state}/${reason}`);
          if (
            st.state === "restoring" ||
            st.state === "on" ||
            (st.state === "shed" && text && reason !== reasonBefore[id])
          )
            moved = `${id}:${st.state}/${reason}/${text}`;
        }
        // Behave like a real meter: restores are paced by a fresh reading, so republish the value (a changed state).
        if (moved === "")
          await setState(ownerToken, "input_number", "set_value", {
            entity_id: "input_number.grid_w",
            value: i % 2 === 0 ? 51 : 50,
          });
        if (moved === "") await sleep(5000);
      }
      console.log(`INFO  after release all: ${trail.slice(-6).join(" ")}`);
      let releaseRecords = releaseRecordsBefore;
      if (moved === "") {
        // The reason may stay the same: then a new release/restore record of a still-shed load must show.
        releaseRecords = await countRecords();
        if (releaseRecords > releaseRecordsBefore)
          moved = `new trace record (${releaseRecordsBefore} -> ${releaseRecords})`;
      }
      check(
        "admin: within 100 s a shed load restores, changes its reason, or a new release/restore trace record shows",
        wasShed.length > 0 && moved !== "",
        moved || `shed before: ${wasShed.join(",")} reasons=${JSON.stringify(reasonBefore)}`
      );
      await snap(page, "admin-after-release");
      // While a release runs, the Shedding card reads "Cancel release" (the menu entry does too).
      const cancelButton = page
        .locator(`${ADMIN} ls-admin-shedding-card`)
        .getByRole("button", { name: /^Cancel release/ });
      if ((await cancelButton.count()) > 0) {
        await cancelButton.click();
        await cancelButton.waitFor({ state: "detached", timeout: 30000 });
        check("admin: Cancel release on the Shedding card ends the release", true);
      } else console.log("INFO  the release had already ended: no Cancel release to press");
      check(
        "admin: no console errors from our bundles (functional flow)",
        problems.length === 0,
        problems.slice(0, 3).join(" | ")
      );

      // Tiers and Loads sections: one Save for a whole-site change. Runs last because it changes the site.
      const reloadCount = () =>
        (
          readFileSync(join(SCRATCH, "home-assistant.log"), "utf8").match(
            /Reloading .* after its configuration changed/g
          ) ?? []
        ).length;
      const callWS = (payload) =>
        page.evaluate((p) => document.querySelector("home-assistant").hass.callWS(p), payload);
      await openSection(page, "tiers");
      await sleep(900);
      const reloadsBefore = reloadCount();
      console.log(`INFO  reload lines before save: ${reloadsBefore}`);
      const SETTINGS = `${ADMIN} ls-admin-settings`;
      const tiersSection = page.locator(`${SETTINGS} [data-section=tiers]`);
      const itemHeader = (id) => page.locator(`${ADMIN} ls-admin-item-header[data-item="${id}"]`);
      const backFromItem = async (section) => {
        await page.locator(`${ADMIN} ls-admin-item-header .back`).first().click();
        await page.locator(`${SETTINGS} [data-section=${section}] [data-row]`).first().waitFor({ timeout: 30000 });
        await sleep(300);
      };
      for (const name of ["E2E A", "E2E B"]) {
        await page.locator(`${SETTINGS} [data-action=add-tier]`).click();
        // "+ Create tier" stages the tier and opens its item page.
        await page.locator(`${ADMIN} ls-admin-item-header`).waitFor({ timeout: 10000 });
        const nameField = page.locator(`${SETTINGS} ls-admin-item-editor`).getByLabel("Name", { exact: true });
        await nameField.fill(name);
        await nameField.blur();
        await sleep(300);
        await backFromItem("tiers");
        await tiersSection
          .locator("[data-row] .ls-lrow-name", { hasText: name })
          .first()
          .waitFor({ timeout: 10000 });
      }
      await openSection(page, "loads");
      // Remove with Undo: from the item page's ⋮ menu; the stored load's row reads "Will be removed" with Undo.
      const pumpId = await openFirstRow(page, "loads", "Garden pump");
      await page.locator(`${ADMIN} ls-admin-item-header .trigger`).first().click();
      await page.locator(`${ADMIN} ls-admin-item-header [role=menuitem][data-action=remove]`).click();
      await page.locator(`${SETTINGS} [data-section=loads] [data-row="${pumpId}"] [data-action=undo]`).waitFor({
        timeout: 15000,
      });
      check(
        "settings: removing a load from its item page returns to Loads with the row marked and Undo",
        (await page.evaluate(() => new URLSearchParams(location.search).get("item"))) === null
      );
      await snap(page, "admin-load-removed");
      await page.locator(`${SETTINGS} [data-section=loads] [data-row="${pumpId}"] [data-action=undo]`).click();
      await page
        .locator(`${SETTINGS} [data-section=loads] [data-row="${pumpId}"] button.ls-lrow-main`)
        .waitFor({ timeout: 15000 });
      check("settings: Undo makes the removed load's row open again", true);
      // Edit a field on the item page, then Back: the edit stays in the change bar.
      await openFirstRow(page, "loads", "Garden pump");
      await itemHeader(pumpId).waitFor();
      const rated = page.locator(`${SETTINGS} ls-admin-item-editor`).getByLabel("Rated power", { exact: true });
      await rated.fill("750");
      await rated.blur();
      await snap(page, "admin-settings-edited");
      await backFromItem("loads");
      await snap(page, "admin-loads-after-back");
      // The pill's text lives in its shadow root, so read each pill's label.
      const pumpRow = page.locator(`${SETTINGS} [data-row="${pumpId}"]`);
      await pumpRow
        .locator("ls-status-pill")
        .first()
        .waitFor({ timeout: 5000 })
        .catch(() => {});
      const changedRow = await pumpRow.evaluate((el) =>
        [...el.querySelectorAll("ls-status-pill")].map((p) => p.label ?? "").join("|")
      );
      check(
        "settings: after Back the edited load's row is marked Changed and the change bar stays",
        (await page.locator(`${ADMIN} ls-admin-change-bar`).count()) === 1 && /Changed/.test(changedRow),
        `pills=${changedRow}`
      );
      await openSection(page, "tiers");
      // Moving between sections keeps the edits: the change bar shows on every page.
      // Reverse the five tiers: Essentials, Comfort, Luxury, E2E A, E2E B -> E2E B ... Essentials.
      const order = ["E2E B", "E2E A", "Luxury", "Comfort", "Essentials"];
      const up = (n) => page.getByRole("button", { name: `Move ${n} up`, exact: true });
      for (let target = 0; target < order.length; target++)
        for (let guard = 0; guard < 6; guard++) {
          const btn = up(order[target]);
          if ((await btn.getAttribute("aria-disabled")) === "true") break;
          // Stop when this tier already sits at its target position (the ones above it are done).
          const names = await tiersSection.locator("[data-row] .ls-lrow-name").allInnerTexts();
          if (names.map((x) => x.trim()).indexOf(order[target]) <= target) break;
          await btn.click();
          await sleep(150);
        }
      const bar = page.locator(`${ADMIN} ls-admin-change-bar`);
      const saveButton = bar.getByRole("button", { name: "Save", exact: true });
      let enabled = false;
      for (let i = 0; i < 60 && !enabled; i++) {
        enabled = (await saveButton.count()) > 0 && (await saveButton.isEnabled());
        if (!enabled) await sleep(500);
      }
      const why = await bar.innerText().catch(() => "no bar");
      check("settings: with every edit valid the change bar offers Save", enabled, why);
      await saveButton.click();
      let barGone = false;
      for (let i = 0; i < 60 && !barGone; i++) {
        barGone = (await page.locator(`${ADMIN} ls-admin-change-bar`).count()) === 0;
        if (!barGone) await sleep(500);
      }
      check("settings: after Save the change bar is gone within 30 s", barGone);
      await sleep(3000);
      const saved = await callWS({ type: "load_shedder/admin/config/get", entry_id: ENTRY_ID });
      const byLevel = Object.values(saved.tiers)
        .sort((x, y) => x.level - y.level)
        .map((t) => `${t.level}:${t.name}`);
      check(
        "settings: config/get shows five tiers with reversed levels",
        byLevel.length === 5 && byLevel.map((x) => x.split(":")[1]).join(",") === order.join(","),
        byLevel.join(" ")
      );
      const pumpSaved = Object.values(saved.loads).find((l) => l.name === "Garden pump");
      check("settings: the pump's rated power is 750", pumpSaved?.rated_w === 750, `rated_w=${pumpSaved?.rated_w}`);
      const reloadsAfter = reloadCount();
      check(
        "settings: one Save reloads the site exactly once",
        reloadsAfter - reloadsBefore === 1,
        `before=${reloadsBefore} after=${reloadsAfter}`
      );
      await snap(page, "admin-settings-saved");

      // Sources and input groups: add a generator that shares the grid's input, set the group to ATS, one Save.
      await sourcesFlow({ page, check, snap, sleep, callWS, reloadCount, entryId: ENTRY_ID });
      check(
        "admin: no console errors from our bundles (sources flow)",
        problems.length === 0,
        problems.slice(0, 3).join(" | ")
      );

      // Tier switch, on a tier without loads ("E2E A", added above): a tier with a shed load would read "Switched off" whatever its switch says.
      {
        await page.goto(`${BASE}/ls-test/home`);
        await page.locator(`${CARD} ls-tier-row`).first().waitFor({ timeout: 60000 });
        await sleep(1500);
        const stateOf = async (id) => (await states(ownerToken)).find((s) => s.entity_id === id)?.state ?? "";
        const tierSwitches = (await states(ownerToken)).filter(
          (s) => s.entity_id.startsWith("switch.") && s.attributes.tier_state !== undefined
        );
        console.log(
          `INFO  tier switches: ${tierSwitches.map((s) => `${s.entity_id}=${s.state}/${s.attributes.tier_state}`).join(", ")}`
        );
        check(
          "card: one tier switch entity per tier (five after the settings Save)",
          tierSwitches.length === 5,
          `n=${tierSwitches.length}`
        );
        const tierEntity =
          tierSwitches.find((s) => (s.attributes.friendly_name ?? "").includes("E2E A"))?.entity_id ?? "";
        check("card: the E2E A tier has a switch entity", tierEntity !== "", tierEntity);
        const tierRow = page.locator(`${CARD} ls-tier-row`, { hasText: "E2E A" }).first();
        const pillBefore = await pillText(tierRow);
        check("card: a tier without shed loads reads 'On'", pillBefore === "On", `pill=${pillBefore}`);
        const tierSwitch = tierRow.locator("ls-switch");
        const tierAria = (await tierSwitch.locator("button").getAttribute("aria-label")) ?? "";
        check(
          "card: the tier switch has no visible label and its accessible name carries the tier name",
          tierAria === "Switch off on low battery: E2E A",
          `aria=${tierAria}`
        );
        try {
          await tierRow.locator("ls-switch button").click();
          let swState = "";
          for (let i = 0; i < 20 && swState !== "off"; i++) {
            await sleep(500);
            swState = await stateOf(tierEntity);
          }
          check(
            "card: toggling a tier switch turns its switch entity off",
            swState === "off",
            `${tierEntity}=${swState}`
          );
          let pillAfter = "";
          for (let i = 0; i < 20 && pillAfter !== "Only on overload"; i++) {
            pillAfter = await pillText(tierRow);
            if (pillAfter !== "Only on overload") await sleep(500);
          }
          check(
            "card: the tier's pill reads 'Only on overload' after its switch goes off",
            pillAfter === "Only on overload",
            `pill=${pillAfter}`
          );
          await snap(page, "card-tier-off");
          await tierRow.locator("ls-switch button").click();
          let back = "";
          for (let i = 0; i < 20 && back !== "on"; i++) {
            await sleep(500);
            back = await stateOf(tierEntity);
          }
          check(
            "card: turning the tier switch back on restores its switch entity",
            back === "on",
            `${tierEntity}=${back}`
          );
        } finally {
          if ((await stateOf(tierEntity)) !== "on") {
            await tierRow
              .locator("ls-switch button")
              .click()
              .catch(() => {});
            await sleep(1500);
          }
        }
      }
      // 3b-1: the input group's add select, generator control with a start switch, a battery's maximum output.
      await openAdmin(page, "sources");
      await pr3b1Flow({ page, check, snap, sleep, callWS, entryId: ENTRY_ID });
      check(
        "admin: no console errors from our bundles (3b-1 flows)",
        problems.length === 0,
        problems.slice(0, 3).join(" | ")
      );
      // 3b-2: Keep it on a load page, a tier page (Add load, Runs on), a Site options duration.
      await pr3b2Flow({ page, check, snap, sleep, callWS, entryId: ENTRY_ID });
      check(
        "admin: no console errors from our bundles (3b-2 flows)",
        problems.length === 0,
        problems.slice(0, 3).join(" | ")
      );
      // Range errors name their limits (en; nothing is saved).
      await openAdmin(page, "sources");
      await rangeErrorsFlow({ page, lang: "en", check, snap, sleep });
      // Power now and the household bar measure against the active limit, with a mark (read-only).
      await powerNowFlow({ page, check, snap, sleep, entryId: ENTRY_ID, base: BASE });
      // The Import settings page and the Configure link; it ends by importing a changed rated power.
      await importFlow({ page, check, snap, sleep, callWS, entryId: ENTRY_ID, base: BASE });
      check("admin: no console errors from our bundles (import)", problems.length === 0, problems.slice(0, 3).join(" | "));
    } catch (e) {
      check("admin: functional flow", false, String(e).split("\n")[0]);
      await snap(page, "admin-error").catch(() => {});
    }
    await context.close();
  }

  // The same range errors in Arabic (owner, 1280); the battery exists by now. Nothing is saved.
  await setLanguage("ar");
  {
    const { page, context, problems } = await newPage(owner, { lang: "ar", dark: false, width: 1280 });
    try {
      await openAdmin(page, "sources");
      await rangeErrorsFlow({ page, lang: "ar", check, snap, sleep });
      check("admin: no console errors from our bundles (range errors, ar)", problems.length === 0, problems.slice(0, 3).join(" | "));
    } catch (e) {
      check("admin: range errors (ar)", false, String(e).split("\n")[0]);
      await snap(page, "range-errors-ar-error").catch(() => {});
    }
    await context.close();
  }

  // Non-admin user
  await setLanguage("en");
  {
    const { page, context, problems } = await newPage(guest, { lang: "en", dark: false, width: 1280 });
    try {
      await page.goto(`${BASE}/load-shedder`);
      await page.locator(PANEL).first().waitFor({ timeout: 60000 });
      await page.locator(`${PANEL} .ls-header-title`).first().waitFor({ timeout: 30000 });
      check("non-admin: the panel opens at /load-shedder", true);
      check("non-admin: Home Assistant rendered", (await page.locator("home-assistant").count()) > 0);
      const link = await page.locator('ha-sidebar a[href="/load-shedder"]').count();
      check("non-admin: the panel is in the sidebar", link > 0);
      await snap(page, "non-admin-panel");
      check(
        "non-admin: the household panel shows no Admin link",
        (await page.locator(`${PANEL} a.ls-admin-link`).count()) === 0
      );
      await page.goto(`${BASE}/load-shedder-admin?config_entry=${ENTRY_ID}`);
      await sleep(8000);
      check(
        "non-admin: /load-shedder-admin does not render the admin panel",
        (await page.locator(ADMIN).count()) === 0
      );
      await snap(page, "non-admin-admin-url");
      check("non-admin: no console errors from our bundles", problems.length === 0, problems.join(" | "));
    } catch (e) {
      check("non-admin: panel flow", false, String(e).split("\n")[0]);
      await snap(page, "non-admin-error").catch(() => {});
    }
    await context.close();
  }
  {
    const gws = await connect(guest.access_token);
    const payload = {
      type: "call_service",
      domain: "load_shedder",
      service: "release_all",
      service_data: { config_entry_id: ENTRY_ID },
    };
    let refusal = "call succeeded";
    let authorization = false;
    try {
      await gws.call(payload);
    } catch (e) {
      refusal = `${e.error?.code}: ${e.message}`;
      authorization = e.error?.code === "unauthorized" || /unauthori[sz]ed/i.test(e.message);
    }
    check("non-admin: load_shedder.release_all fails with an authorization error", authorization, refusal);
    gws.close();
    // Positive control, last: the same call by the owner succeeds (release_all only ends overrides and the pause).
    let control = "ok";
    try {
      await ws.call(payload);
    } catch (e) {
      control = `${e.error?.code}: ${e.message}`;
    }
    check("owner: the same release_all call succeeds", control === "ok", control);
  }
  for (const lang of ["en", "ar"])
    for (const width of [360, 768, 1280]) {
      const light = themeVars[`${lang}-${width}-light`];
      const dark = themeVars[`${lang}-${width}-dark`];
      check(
        `[${lang}-${width}] dark theme changes --ls-text and --ls-surface`,
        Boolean(light && dark) &&
          dark["--ls-text"] !== "" &&
          dark["--ls-surface"] !== "" &&
          dark["--ls-text"] !== light["--ls-text"] &&
          dark["--ls-surface"] !== light["--ls-surface"],
        `light=${light?.["--ls-text"]}/${light?.["--ls-surface"]} dark=${dark?.["--ls-text"]}/${dark?.["--ls-surface"]}`
      );
    }
  ws.close();
  const failed = results.filter((r) => !r).length;
  console.log(`\n${results.length - failed}/${results.length} assertions passed`);
  console.log("SCREENSHOTS:\n" + shots.join("\n"));
  code = failed === 0 ? 0 : 1;
} catch (e) {
  console.log("ABORT", e);
  console.log("---- hass log tail ----\n" + hass.log().split("\n").slice(-40).join("\n"));
} finally {
  await cleanup();
  process.exit(code);
}
