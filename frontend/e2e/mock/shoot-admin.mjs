/**
 * The admin half of shoot.mjs: the committed admin build with the admin mockups' example data, and both mockups.
 *
 * Files: admin-<state>-<route>-<lang>-<theme>-<width>.png for states setup and running; routes list (360 only),
 * overview, activity and sources-dirty (running only: it needs the edited site); langs en/ar; themes light/dark;
 * widths 360/1280. And the mockup crops mockup-admin-*.png.
 *
 * The route is part of the page URL (`admin.html?state=&lang=&theme=&w=&section=&item=`); every parameter the harness
 * does not know is passed on untouched, so a later navigation scheme needs no change here. Today's build has tabs and no
 * `section` handling: where the panel shows `[role=tab]` buttons, the harness clicks the Activity/Trace tab or the
 * Settings tab itself, so the before-shots show those views.
 */
import { join } from "node:path";

const ROUTES = {
  list: { query: {}, widths: [360], states: ["setup", "running"] },
  overview: { query: { section: "overview" }, states: ["setup", "running"] },
  activity: { query: { section: "activity" }, states: ["setup", "running"] },
  "sources-dirty": { query: { section: "sources" }, states: ["running"] },
};

/** Text of the tab buttons a build without `section` handling has (en only: the harness clicks before shooting). */
const TAB_BY_ROUTE = { activity: /^\s*(trace|activity)\s*$/i, "sources-dirty": /^\s*settings\s*$/i };

export async function runAdmin({ browser, base, out, watch, errors }) {
  const pass = process.argv.includes("--pass")
    ? new URLSearchParams(process.argv[process.argv.indexOf("--pass") + 1])
    : new URLSearchParams();
  for (const state of ["setup", "running"]) {
    for (const [route, def] of Object.entries(ROUTES)) {
      if (!def.states.includes(state)) continue;
      for (const lang of ["en", "ar"]) {
        for (const theme of ["light", "dark"]) {
          for (const width of def.widths ?? [360, 1280]) {
            const name = `admin-${state}-${route}-${lang}-${theme}-${width}`;
            const page = await browser.newPage({ viewport: { width, height: 900 } });
            watch(page, name);
            const query = new URLSearchParams({ state, lang, theme, w: String(width), ...def.query });
            for (const [k, v] of pass) query.set(k, v);
            await page.goto(`${base}/admin.html?${query}`);
            await page.waitForFunction(() => window.__ready === true, null, { timeout: 20000 });
            await navigateByTab(page, route, lang, errors, name);
            if (route === "sources-dirty") await stage(page, errors, name);
            await page.waitForTimeout(250);
            await page.screenshot({ path: join(out, `${name}.png`), fullPage: true });
            await page.close();
          }
        }
      }
    }
  }
  await cropMockups(browser, base, out, watch);
}

/** A build that has no `section` handling shows tabs: click the tab the route stands for. */
async function navigateByTab(page, route, lang, errors, name) {
  const wanted = TAB_BY_ROUTE[route];
  if (wanted === undefined) return;
  const tabs = page.locator('[role="tab"]');
  if ((await tabs.count()) === 0) return; // a build with its own navigation shows the route itself
  // The labels are translated: pick by position (overview, trace, settings) when the language is not English.
  const index = route === "activity" ? 1 : 2;
  const tab = lang === "en" ? tabs.filter({ hasText: wanted }).first() : tabs.nth(index);
  if ((await tab.count()) === 0) {
    errors.push(`${name}: no tab for route ${route}`);
    return;
  }
  await tab.click();
  await page.waitForTimeout(300);
}

/**
 * Stage two changes through the UI (the site options' margin, and the name of the Comfort tier) and wait for the
 * validate answer, which rejects the margin: the change bar then reads "2 changes · 1 problem".
 */
async function stage(page, errors, name) {
  // Playwright selectors pierce open shadow roots. The rows are collapsed: open the options row and the Comfort row.
  await page.locator('ls-admin-settings [data-section="options"] button').first().click();
  await page.locator('ls-admin-settings [data-section="tiers"] button', { hasText: "Comfort" }).first().click();
  await page.waitForTimeout(200);
  const margin = page.locator('ls-admin-settings [data-section="options"] input').first();
  const tier = page.locator('ls-admin-settings [data-section="tiers"] input').first();
  const available = async (loc) => (await loc.count()) > 0;
  if (!(await available(margin)) || !(await available(tier))) {
    if (process.env.DEBUG_STAGE) {
      const info = await page.evaluate(() => {
        const out = [];
        const walk = (root) => {
          for (const e of root.querySelectorAll("*")) {
            if (e.matches("input,select,button,[data-section],[data-action]"))
              out.push(
                `${e.tagName} ${e.getAttribute("type") ?? ""} ${e.getAttribute("name") ?? ""} ${e.getAttribute("data-section") ?? ""} ${e.getAttribute("data-action") ?? ""} ${(e.textContent ?? "").trim().slice(0, 30)}`
              );
            if (e.shadowRoot) walk(e.shadowRoot);
          }
        };
        walk(document);
        return out;
      });
      console.error(info.join("\n"));
    }
    errors.push(`${name}: could not find the inputs to stage (options margin, tier name); see shoot-admin.mjs stage()`);
    return;
  }
  await margin.fill("99999");
  await margin.blur();
  await tier.fill("Comfort rooms");
  await tier.blur();
  await page.waitForTimeout(900); // the validate debounce
}

/** Crop the two mockups by element bounding boxes (they are HTML fragments, so stable selectors are few). */
async function cropMockups(browser, base, out, watch) {
  const shoot = async (page, file, handles) => {
    const boxes = [];
    for (const handle of handles) {
      const box = await handle.boundingBox();
      if (box === null) throw new Error(`no box for a crop of ${file}`);
      boxes.push(box);
    }
    const x = Math.min(...boxes.map((b) => b.x));
    const y = Math.min(...boxes.map((b) => b.y));
    const right = Math.max(...boxes.map((b) => b.x + b.width));
    const bottom = Math.max(...boxes.map((b) => b.y + b.height));
    await page.screenshot({
      path: join(out, file),
      fullPage: true,
      clip: { x, y, width: right - x, height: bottom - y },
    });
  };
  const layout = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  watch(layout, "mockup-admin-layout");
  await layout.goto(`${base}/mockup-admin-layout.html`);
  await layout.waitForTimeout(300);
  await layout.screenshot({ path: join(out, "mockup-admin-layout-c-v2.png"), fullPage: true });
  await shoot(layout, "mockup-admin-wide-setup.png", [
    await layout.locator(".ha > .bar").first().elementHandle(),
    await layout.locator('.ha > div[style*="190px"]').first().elementHandle(),
  ]);
  await shoot(layout, "mockup-admin-phone-list.png", [await layout.locator(".phone").first().elementHandle()]);
  await layout.close();

  const pr2 = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  watch(pr2, "mockup-admin-pr2");
  await pr2.goto(`${base}/mockup-admin-pr2.html`);
  await pr2.waitForTimeout(300);
  await pr2.screenshot({ path: join(out, "mockup-admin-pr2-v1.png"), fullPage: true });
  const bars = pr2.locator(".ha > .bar");
  const grids = pr2.locator('.ha > div[style*="190px"]');
  const phones = pr2.locator(".phone");
  // Section 1–2 (with the ⋮ menu), 3 (Details), 4 (Activity), 5 (a section page with the change bar), 6 (phones).
  await shoot(pr2, "mockup-admin-wide-running.png", [
    await bars.nth(0).elementHandle(),
    await grids.nth(0).elementHandle(),
  ]);
  await shoot(pr2, "mockup-admin-details.png", [await pr2.locator(".ha > .c").first().elementHandle()]);
  await shoot(pr2, "mockup-admin-activity.png", [
    await bars.nth(1).elementHandle(),
    await grids.nth(1).elementHandle(),
  ]);
  await shoot(pr2, "mockup-admin-section.png", [await bars.nth(2).elementHandle(), await grids.nth(2).elementHandle()]);
  await shoot(pr2, "mockup-admin-phone-overview.png", [await phones.nth(0).elementHandle()]);
  await shoot(pr2, "mockup-admin-phone-activity.png", [await phones.nth(1).elementHandle()]);
  await pr2.close();
}
