// Real-instance smoke test of the household card and panel (not part of CI). See README.md.
import { mkdirSync, readdirSync, rmSync } from "node:fs";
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

  const CARD = "load-shedder-household-card";
  const PANEL = "load-shedder-household-panel";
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
          await page.locator(`${CARD} ls-load-row`).first().waitFor({ timeout: 60000 });
          await sleep(500);
          const rows = await page.locator(`${CARD} ls-load-row`).count();
          const texts = await page.locator(`${CARD} ls-load-row .ls-state`).allInnerTexts();
          check(
            `[${tag}] card: three load rows with state text`,
            rows === 3 && texts.every((t) => t.trim().length > 0),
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
            await row.getByRole("button", { name: "Keep on 1 h" }).click();
            let state = "";
            for (let i = 0; i < 20; i++) {
              await sleep(500);
              state = await readState(overrideId);
              if (state === "keep_on_60") break;
            }
            check(
              "card: pressing 'Keep on 1 h' sets the override select",
              state === "keep_on_60",
              `${overrideId}=${state}`
            );
            await sleep(500);
            await snap(page, `${tag}-card-after-override`);
            // Investigation (report only): does a shed load come back after keep_on?
            const trail = [];
            for (let i = 0; i < 20; i++) {
              const status = await readState("sensor.garden_pump_status");
              const sw = await readState("input_boolean.pump");
              trail.push(`${i * 5}s:${status}/${sw}`);
              if (sw === "on" && (status === "override" || status === "on")) break;
              await sleep(5000);
            }
            console.log(`INFO  after keep_on_60 (status/pump switch): ${trail.join(" ")}`);
            const attrs =
              (await states(ownerToken)).find((s) => s.entity_id === "sensor.garden_pump_status")?.attributes ?? {};
            console.log(
              `INFO  pump status attributes: ${JSON.stringify({ reason: attrs.reason, reason_text: attrs.reason_text, eta: attrs.eta, override_until: attrs.override_until })}`
            );
            console.log(
              `INFO  supply: ${await readState("sensor.home_supply")}  grid_w: ${await readState("input_number.grid_w")}`
            );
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
            const recent = panelText.text.includes("Recent actions");
            check("panel: has the recent actions section", recent);
            console.log(
              `INFO  recent actions empty: ${panelText.text.includes("No recent actions")}  (shed reached: ${shedSeen})`
            );
            if (shedSeen) check("panel: recent actions list a decision", !panelText.text.includes("No recent actions"));
          }
          if (width !== 768) checkTargets(tag, "panel", await inspect(page, PANEL));
          check(
            `[${tag}] panel: dir attribute matches language`,
            panelText.dir === (lang === "ar" ? "rtl" : "ltr"),
            `dir=${panelText.dir}`
          );
          await snap(page, `${tag}-panel`);
          const panelOverflow = await overflow(page, PANEL);
          if (width === 360)
            check(
              `[${tag}] panel: no horizontal overflow`,
              !panelOverflow.docOverflow && panelOverflow.wide.length === 0,
              `${panelOverflow.scrollWidth}/${panelOverflow.clientWidth} ${panelOverflow.wide.slice(0, 5).join(" | ")}`
            );
          check(`[${tag}] no console errors from our bundles`, problems.length === 0, problems.slice(0, 3).join(" | "));
        } catch (e) {
          check(`[${tag}] page flow`, false, String(e).split("\n")[0]);
          await snap(page, `${tag}-error`).catch(() => {});
        } finally {
          await context.close();
        }
      }
    }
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
      const link = await page.locator('ha-sidebar a[href="/load-shedder"]').count();
      check("non-admin: the panel is in the sidebar", link > 0);
      await snap(page, "non-admin-panel");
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
