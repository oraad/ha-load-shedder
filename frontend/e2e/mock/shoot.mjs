/**
 * Render the committed household panel build with the mockup's example data, and the mockup itself, to PNG files.
 *
 *   node e2e/mock/shoot.mjs [--out <dir>] [--open]   (default /tmp/opencode/ls-shots/mock/)
 *
 * --open also writes panel-*-open.png with every tier's device list opened.
 *
 * Env: PW_FRONTEND (a checkout holding node_modules/@playwright/test), CHROME (chrome-headless-shell),
 * MOCKUP (the mockup HTML file). Exits non-zero on a console error or page error.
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
  if (!file || !existsSync(file)) {
    res.writeHead(404).end("not found");
    return;
  }
  let body = readFileSync(file);
  // The mockup is an HTML fragment without a head: tell the browser its encoding.
  if (path === "/mockup.html") body = Buffer.concat([Buffer.from('<meta charset="utf-8">'), body]);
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
  for (const lang of ["en", "ar"]) {
    for (const theme of ["light", "dark"]) {
      for (const width of [360, 1280]) {
        const name = `panel-${lang}-${theme}-${width}`;
        const page = await browser.newPage({ viewport: { width, height: 900 } });
        watch(page, name);
        await page.goto(`${base}/?lang=${lang}&theme=${theme}&w=${width}`);
        await page.waitForFunction(() => window.__ready === true, null, { timeout: 20000 });
        await page.screenshot({ path: join(out, `${name}.png`), fullPage: true });
        if (width === 360) {
          // The devices text must sit at least 2 px below the line above it (no crowding, no overlap).
          const gaps = await page.evaluate(() => {
            const find = (root, sel, acc = []) => {
              for (const e of root.querySelectorAll("*")) {
                if (e.matches(sel)) acc.push(e);
                if (e.shadowRoot) find(e.shadowRoot, sel, acc);
              }
              return acc;
            };
            return find(document, "ls-tier-row").flatMap((row) => {
              const button = row.shadowRoot.querySelector("button.devices");
              if (!button) return [];
              const range = document.createRange();
              range.selectNodeContents(button);
              const text = Math.min(...[...range.getClientRects()].map((r) => r.top));
              const prev = button.previousElementSibling;
              const above = prev.getBoundingClientRect().bottom;
              return [{ tier: row.shadowRoot.querySelector(".name").textContent, gap: Math.round((text - above) * 10) / 10 }];
            });
          });
          for (const { tier, gap } of gaps) if (gap < 2) errors.push(`${name}: devices line of ${tier} is ${gap} px below the line above (< 2)`);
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
