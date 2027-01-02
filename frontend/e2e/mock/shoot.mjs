/**
 * Render the committed household panel build with the mockup's example data, and the mockup itself, to PNG files.
 *
 *   node e2e/mock/shoot.mjs [--out <dir>] [--open]   (default /tmp/opencode/ls-shots/mock/)
 *   node e2e/mock/shoot.mjs --panel admin [--out <dir>]   (the admin panel and both admin mockups)
 *
 * --panel admin --mockups-only writes just the mockup crops (mockup-admin-*.png, mockup-pr3a-*.png, mockup-pr3b1-*.png and mockup-pr3b2-*.png); --all also runs the routes that need a later task.
 * --open also writes panel-*-open.png with every tier's device list opened.
 *
 * Env: PW_FRONTEND (a checkout holding node_modules/@playwright/test), CHROME (chrome-headless-shell),
 * MOCKUP (the mockup HTML file), MOCKUP_ADMIN_DIR (the folder of the two admin mockups). Exits non-zero on a console error or page error.
 */
import { createServer } from "node:http";
import { existsSync, readFileSync, mkdirSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { homedir } from "node:os";

const here = dirname(fileURLToPath(import.meta.url));
const build = resolve(here, "../../../custom_components/load_shedder/frontend");
const pwRoot = process.env.PW_FRONTEND ?? "/root/ha-workspace/upstream/frontend";
const mockup = process.env.MOCKUP ?? "/root/ha-workspace/.superpowers/brainstorm/683912-1798748939/content/household-v2.html";

const adminMockups = process.env.MOCKUP_ADMIN_DIR ?? "/root/ha-workspace/.superpowers/brainstorm/683912-1798748939/content";
const panelIndex = process.argv.indexOf("--panel");
const panelMode = panelIndex > 0 ? process.argv[panelIndex + 1] : "household";
if (panelMode !== "household" && panelMode !== "admin") throw new Error(`--panel household|admin, not ${panelMode}`);

const mdiRoot = join(pwRoot, "node_modules/@mdi/js");
const openToo = process.argv.includes("--open");
const outIndex = process.argv.indexOf("--out");
const out = resolve(outIndex > 0 ? process.argv[outIndex + 1] : "/tmp/opencode/ls-shots/mock/");
mkdirSync(out, { recursive: true });

function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const base = join(homedir(), ".cache/ms-playwright");
  const dir = readdirSync(base)
    .filter((d) => d.startsWith("chromium_headless_shell-"))
    .sort((a, b) => Number(a.split("-")[1]) - Number(b.split("-")[1]))
    .pop();
  return join(base, dir, "chrome-headless-shell-linux64/chrome-headless-shell");
}

const { chromium } = createRequire(join(pwRoot, "package.json"))("@playwright/test");

const types = { ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".html": "text/html; charset=utf-8", ".json": "application/json" };
const server = createServer((req, res) => {
  const path = new URL(req.url, "http://x").pathname;
  let file;
  if (path === "/") file = join(here, "page.html");
  else if (path.startsWith("/mock/")) file = join(here, path.slice(6));
  else if (path.startsWith("/static/")) file = join(build, path.slice(8));
  else if (path.startsWith("/mdi/")) file = join(mdiRoot, path.slice(5));
  else if (path === "/mockup.html") file = mockup;
  else if (path === "/mockup-admin-layout.html") file = join(adminMockups, "admin-layout-c-v2.html");
  else if (path === "/mockup-admin-pr2.html") file = join(adminMockups, "admin-pr2-v1.html");
  else if (path === "/mockup-admin-pr3a.html") file = join(adminMockups, "admin-pr3a-v1.html");
  else if (path === "/mockup-admin-pr3b1.html") file = join(adminMockups, "admin-pr3b1-v2.html");
  else if (path === "/mockup-admin-pr3b2.html") file = join(adminMockups, "admin-pr3b2-v1.html");
  else if (path === "/admin.html") file = join(here, "admin.html");
  if (!file || !existsSync(file)) {
    res.writeHead(404).end("not found");
    return;
  }
  let body = readFileSync(file);
  // The mockup is an HTML fragment without a head: tell the browser its encoding.
  if (path.startsWith("/mockup")) body = Buffer.concat([Buffer.from('<meta charset="utf-8">'), body]);
  res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" }).end(body);
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const base = `http://127.0.0.1:${server.address().port}`;

const errors = [];
const browser = await chromium.launch({ executablePath: findChrome() });
const stop = async () => {
  await browser.close().catch(() => undefined);
  server.close();
};
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => void stop().finally(() => process.exit(130)));
}
try {
  const watch = (page, label) => {
    page.on("console", (m) => m.type() === "error" && errors.push(`${label} console: ${m.text()}`));
    page.on("pageerror", (e) => errors.push(`${label} pageerror: ${e.message}`));
  };
  if (panelMode === "admin") {
    const { runAdmin } = await import("./shoot-admin.mjs");
    await runAdmin({ browser, base, out, watch, errors });
  } else {
  for (const lang of ["en", "ar"]) {
    for (const theme of ["light", "dark"]) {
      for (const width of [360, 1280]) {
        // HOUSEHOLD_VARIANT=battery-missing shoots frame B4 of power-now-v1 (files get the variant in their name).
        const variant = process.env.HOUSEHOLD_VARIANT ?? "";
        const name = `panel-${lang}-${theme}-${width}${variant === "" ? "" : `-${variant}`}`;
        const page = await browser.newPage({ viewport: { width, height: 900 } });
        watch(page, name);
        await page.goto(`${base}/?lang=${lang}&theme=${theme}&w=${width}&variant=${variant}`);
        await page.waitForFunction(() => window.__ready === true, null, { timeout: 20000 });
        await page.screenshot({ path: join(out, `${name}.png`), fullPage: true });
        if (width === 360) {
          // Text lines of a tier row sit on one even pitch, measured between text rects (content area, not line box):
          // 12.5 px text on a 1.45 line with a 4 px margin is a 22 px pitch (the mockup's), i.e. 8 px between rects.
          // Text under another text line: 6-10 px, the same in every tier. The first line under the name: 6-12 px and
          // equal across tiers (en only: a wrapped ar pill makes the header row taller). No status pill wraps (en).
          const geometry = await page.evaluate(() => {
            const find = (root, sel, acc = []) => {
              for (const e of root.querySelectorAll("*")) {
                if (e.matches(sel)) acc.push(e);
                if (e.shadowRoot) find(e.shadowRoot, sel, acc);
              }
              return acc;
            };
            const rects = (el) => {
              const range = document.createRange();
              range.selectNodeContents(el);
              return [...range.getClientRects()].filter((r) => r.width > 0);
            };
            const top = (el) => Math.min(...rects(el).map((r) => r.top));
            const bottom = (el) => Math.max(...rects(el).map((r) => r.bottom));
            const gaps = find(document, "ls-tier-row").map((row) => {
              const sr = row.shadowRoot;
              const texts = [sr.querySelector(".name"), ...sr.querySelectorAll(".band, .line, button.devices")].filter(Boolean);
              return {
                tier: sr.querySelector(".name").textContent,
                gaps: texts.slice(1).map((el, i) => ({
                  kind: i === 0 ? "first" : el.matches("button.devices") ? "devices" : el.className,
                  gap: Math.round((top(el) - bottom(texts[i])) * 10) / 10,
                })),
              };
            });
            const pills = find(document, "ls-status-pill").map((p) => ({
              label: p.label,
              height: Math.round(p.getBoundingClientRect().height),
            }));
            return { gaps, pills };
          });
          const kinds = {};
          for (const { tier, gaps } of geometry.gaps)
            for (const { kind, gap } of gaps) {
              if (kind === "first" && lang !== "en") continue;
              const [min, max] = kind === "first" ? [6, 12] : [6, 10];
              if (gap < min || gap > max) errors.push(`${name}: ${kind} text of ${tier} is ${gap} px below the line above (want ${min}-${max})`);
              (kinds[kind] ??= []).push(gap);
            }
          for (const [kind, list] of Object.entries(kinds))
            if (Math.max(...list) - Math.min(...list) > 1) errors.push(`${name}: ${kind} gaps differ across tiers: ${list.join(", ")}`);
          if (lang === "en")
            for (const { label, height } of geometry.pills)
              if (height > 26) errors.push(`${name}: pill "${label}" is ${height} px tall (wraps)`);
        }
        if (openToo) {
          // Playwright selectors pierce the open shadow roots.
          for (const button of await page.locator("button.devices").all()) await button.click();
          await page.waitForTimeout(150);
          await page.screenshot({ path: join(out, `${name}-open.png`), fullPage: true });
        }
        await page.close();
      }
    }
  }
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  watch(page, "mockup");
  await page.goto(`${base}/mockup.html`);
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(out, "mockup-household-v2.png"), fullPage: true });
  // Element crops for same-width comparison: the phone frame and the wide pair of cards.
  await page.locator(".phone").screenshot({ path: join(out, "mockup-phone.png") });
  await page.locator(".grid").first().screenshot({ path: join(out, "mockup-wide.png") });
  await page.close();
  }
} catch (error) {
  if (errors.length > 0) console.error(errors.join("\n"));
  throw error;
} finally {
  await stop();
}
if (errors.length > 0) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`screenshots in ${out}`);
