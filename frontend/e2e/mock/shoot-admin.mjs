/**
 * The admin half of shoot.mjs: the committed admin build with the admin mockups' example data, and both mockups.
 *
 * Files: admin-<state>-<route>-<lang>-<theme>-<width>.png for states setup and running; routes list (360 only),
 * overview, activity and sources-dirty (running only: it needs the edited site); langs en/ar; themes light/dark;
 * widths 360/1280. And the mockup crops mockup-admin-*.png, mockup-pr3a-*.png, mockup-pr3b1-*.png and mockup-pr3b2-*.png.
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
  // The Overview with the Water heater's "Why" open (frame 2 of admin-pr2-v1), and with Details open (frame 3).
  "overview-why": { query: { section: "overview" }, states: ["running"], click: '[data-load="l1"] button.why' },
  "overview-details": {
    query: { section: "overview" },
    states: ["running"],
    click: "ls-admin-details-card button.toggle",
  },
  activity: { query: { section: "activity" }, states: ["setup", "running"] },
  // The Failed filter hides every record of the running site: the "no results" state (the setup site shows "nothing yet").
  "activity-none": {
    query: { section: "activity" },
    states: ["running"],
    click: "ls-admin-trace ls-segmented button:nth-of-type(5)",
  },
  "sources-dirty": { query: { section: "sources" }, states: ["running"] },
  // The 3a pages (admin-pr3a-v1): the section pages, and the empty sections of frame 5 (setup has no tiers and no loads,
  // blank has no sources at all).
  sources: { query: { section: "sources" }, states: ["running", "setup", "blank"] },
  tiers: { query: { section: "tiers" }, states: ["running", "setup", "blank"] },
  loads: { query: { section: "loads" }, states: ["running", "setup", "blank"] },
  options: { query: { section: "options" }, states: ["running"] },
  // The item pages (frame 4 is the Generator, ⋮ open). A route with `item` throws unless the page marks that item.
  "item-source": { query: { section: "sources", item: "gen" }, states: ["running"], item: "gen" },
  "item-source-menu": { query: { section: "sources", item: "gen" }, states: ["running"], item: "gen", itemMenu: true },
  "item-tier": { query: { section: "tiers", item: "t1" }, states: ["running"], item: "t1" },
  // The 3b-2 pages (admin-pr3b2-v1): the Living room AC (frame 1, 5), the locked-out Dryer and the kept-on Bedroom AC
  // (frame 2), Advanced open (frame 2), the Comfort tier (frame 3). Site options is `options` above (frame 4, 5). Until
  // the cards are built they render today's editor, so none is `pending`.
  "item-load": { query: { section: "loads", item: "l2" }, states: ["running"], item: "l2" },
  "item-load-locked": { query: { section: "loads", item: "l7" }, states: ["running"], item: "l7" },
  "item-load-kept": { query: { section: "loads", item: "l3" }, states: ["running"], item: "l3" },
  "item-load-advanced": {
    query: { section: "loads", item: "l2" },
    states: ["running"],
    item: "l2",
    open: ['[data-card="advanced"] [data-toggle]'],
  },
  // The 3b-1 pages (admin-pr3b1-v2). `open` lists controls to click once the page is up; a control a later task builds
  // is a soft miss (printed) until `--all`, when it is an error. `pending` routes need a later task and are skipped
  // unless `--all`: the Overview's Recommended step (Task 10).
  "item-battery": { query: { section: "sources", item: "battery" }, states: ["running"], item: "battery" },
  "item-grid": { query: { section: "sources", item: "grid" }, states: ["running"], item: "grid" },
  "item-grid-advanced": {
    query: { section: "sources", item: "grid" },
    states: ["running"],
    item: "grid",
    open: ['[data-card="advanced"] [data-toggle]'],
  },
  "item-solar": { query: { section: "sources", item: "solar" }, states: ["running"], item: "solar" },
  "item-group": { query: { section: "sources", item: "g1" }, states: ["running"], item: "g1" },
  // Frame 1: the generator only watched (control off) with a breaker size of 0, which the mock validate rejects.
  "item-generator-watched": { query: { section: "sources", item: "gen" }, states: ["watched"], item: "gen" },
  "item-generator-control": {
    query: { section: "sources", item: "gen" },
    states: ["running"],
    item: "gen",
    open: ['[data-more="limits"]'],
  },
  "new-source": {
    query: { section: "sources", add: "source" },
    states: ["running"],
    addPage: true,
    open: ['[data-kind="generator"]'],
  },
  // The Power now card's frames A1 to A7 of power-now-v1: the state names the frame (`pn-a1` to `pn-a7`).
  "power-now": {
    query: { section: "overview" },
    states: ["pn-a1", "pn-a2", "pn-a3", "pn-a4", "pn-a5", "pn-a6", "pn-a7"],
  },
  "overview-recommended": { query: { section: "overview" }, states: ["recommended"] },
  "overview-done": { query: { section: "overview" }, states: ["running"] },
  // Frame 2 of the mockup: the ⋮ menu open on the wide Overview.
  menu: { query: { section: "overview" }, widths: [1280], states: ["running"], openMenu: true },
  // The Import page (import-v1): frame 2 (no file), 3 (a clean preview), 5a (blocked), 5b (item problems). `file` is
  // chosen through the page's own input, as a person would; the fixture answers the dry run by the state `imp-<frame>`.
  "import-choose": { query: { page: "import" }, states: ["running"], importPage: true },
  "import-3": { query: { page: "import" }, states: ["imp-3"], importPage: true, file: "home-settings-2027-01-02.json" },
  "import-5a": { query: { page: "import" }, states: ["imp-5a"], importPage: true, file: "cabin-settings.json" },
  // Frame 4 (the inline confirmation) and 5d (the site changed between preview and Replace): Replace is pressed first.
  "import-4": { query: { page: "import" }, states: ["imp-4"], importPage: true, file: "home-settings-2027-01-02.json", clicks: ["ls-admin-import ls-button[variant=danger-outlined]"] },
  "import-5d": { query: { page: "import" }, states: ["imp-5d"], importPage: true, file: "home-settings-2027-01-02.json", clicks: ["ls-admin-import ls-button[variant=danger-outlined]", "ls-admin-import ls-button[variant=danger]"] },
  "import-5c": { query: { page: "import" }, states: ["imp-5c"], importPage: true, file: "photo.json" },
  // Frame 1b: the ⋮ menu with unsaved changes (two staged edits), where Import is disabled and says why.
  "menu-dirty": { query: { section: "overview" }, widths: [1280], states: ["running"], dirty: true, openMenu: true },
  "import-5b": { query: { page: "import" }, states: ["imp-5b"], importPage: true, file: "home-old.json" },
};

/** The file a route chooses: an export with the items the dry-run frames name (the page words ids by these titles). */
function importFile(name) {
  const item = (subentry_id, subentry_type, label) => ({ subentry_id, subentry_type, data: { name: label }, unique_id: null });
  return {
    name,
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        format: "load_shedder_export",
        version: 1,
        entry: { options: {} },
        subentries: [
          item("gen", "source", "Generator"),
          item("pump", "load", "Pool pump"),
          item("dryer", "load", "Dryer"),
          item("night", "tier", "Night"),
        ],
      })
    ),
  };
}

/** The section titles the panel shows, by language (the top bar names the section on a narrow section page). */
/** The label of the Grid source's power cap field, by language (`admin.field.source.cap.max_power_w`). */
const MAX_POWER = { en: "Maximum power", ar: "أقصى قدرة" };

const TITLES = {
  en: { overview: "Overview", activity: "Activity", sources: "Sources", tiers: "Tiers", loads: "Loads", options: "Site options" },
  ar: { overview: "نظرة عامة", activity: "النشاط", sources: "المصادر", tiers: "مستويات الأولوية", loads: "الأحمال", options: "إعدادات الموقع" },
};

export async function runAdmin({ browser, base, out, watch, errors }) {
  const pass = process.argv.includes("--pass")
    ? new URLSearchParams(process.argv[process.argv.indexOf("--pass") + 1])
    : new URLSearchParams();
  const all = process.argv.includes("--all");
  const mockupsOnly = process.argv.includes("--mockups-only");
  // `--routes a,b` shoots only those routes (and no mockup crops).
  const only = process.argv.includes("--routes") ? process.argv[process.argv.indexOf("--routes") + 1].split(",") : null;
  for (const state of mockupsOnly ? [] : ["setup", "running", "watched", "recommended", "blank", "pn-a1", "pn-a2", "pn-a3", "pn-a4", "pn-a5", "pn-a6", "pn-a7", "imp-3", "imp-4", "imp-5a", "imp-5b", "imp-5c", "imp-5d"]) {
    for (const [route, def] of Object.entries(ROUTES)) {
      if (!def.states.includes(state)) continue;
      if (only !== null && !only.includes(route)) continue;
      if (def.pending && !all) {
        console.log(`skipped ${route}: needs a later task (pass --all)`);
        continue;
      }
      for (const lang of ["en", "ar"]) {
        for (const theme of ["light", "dark"]) {
          for (const width of def.widths ?? [360, 1280]) {
            const name = `admin-${state}-${route}-${lang}-${theme}-${width}`;
            const page = await browser.newPage({ viewport: { width, height: 900 }, timezoneId: "UTC" });
            await page.clock.install({ time: NOW });
            watch(page, name);
            const query = new URLSearchParams({ state, lang, theme, w: String(width), ...def.query });
            for (const [k, v] of pass) query.set(k, v);
            await page.goto(`${base}/admin.html?${query}`);
            await page.waitForFunction(() => window.__ready === true, null, { timeout: 20000 });
            await navigateByTab(page, route, lang, name, def, width);
            if (def.item) await assertItemPage(page, name, def.item);
            if (def.addPage) await assertAddPage(page, name);
            if (def.file) {
              await page.locator("ls-admin-import input[type=file]").setInputFiles(importFile(def.file));
              await page.locator("ls-admin-import section.group, ls-admin-import ls-alert").first().waitFor({ timeout: 5000 });
            }
            for (const selector of def.clicks ?? []) {
              await page.locator(selector).first().click();
              await page.waitForTimeout(300);
            }
            for (const selector of def.open ?? []) await openControl(page, errors, name, selector, all);
            if (def.itemMenu) await openItemMenu(page, name, def.item);
            if (def.dirty) await stage(page, errors, name, lang);
            if (def.openMenu) await openMenu(page, name);
            if (def.click) await page.locator(def.click).first().click();
            if (route === "sources-dirty") await stage(page, errors, name, lang);
            await page.waitForTimeout(250);
            await page.screenshot({ path: join(out, `${name}.png`), fullPage: true });
            await page.close();
          }
        }
      }
    }
  }
  if (only === null) await cropMockups(browser, base, out, watch);
}

/** The moment every run renders at, so relative times ("back in about 25 min", Today/Yesterday) never change. */
const NOW = new Date("2027-01-01T12:40:00Z");

/** Tab position of a route in today's build (overview, trace, settings). */
const TAB_INDEX = {
  overview: 0,
  "overview-why": 0,
  "overview-details": 0,
  activity: 1,
  "activity-none": 1,
  "sources-dirty": 2,
};

/**
 * Assert the route is shown. With tabs (a build before the section navigation) the route's tab is clicked and must end
 * up selected. Without tabs, a route with a `section` needs a visible `[aria-current="page"]` item (the navigation's
 * current row); on a narrow section page the navigation is not on screen, so the top bar must show the back button and
 * the section's title instead. The `list` route needs the visible list with no current row. Anything else throws: a
 * shot of the wrong page is worse than none.
 */
async function navigateByTab(page, route, lang, name, def, width) {
  const tabs = page.locator('[role="tab"]');
  if ((await tabs.count()) > 0) {
    const index = TAB_INDEX[route];
    if (index === undefined) return; // `list`: today's build has no list page, the tabs open on Overview
    const tab = tabs.nth(index);
    if (route !== "overview") {
      await tab.click();
      await page.waitForTimeout(300);
    }
    if ((await tab.getAttribute("aria-selected")) !== "true")
      throw new Error(`${name}: the ${route} tab is not selected`);
    return;
  }
  const narrow = width < 870; // the mock page's narrow breakpoint (admin.html)
  if (def.importPage) {
    const shown = page.locator("ls-admin-import");
    if ((await shown.count()) !== 1 || !(await shown.isVisible())) throw new Error(`${name}: the Import page is not shown`);
    return;
  }
  if (def.query.section === undefined) {
    if (!narrow) return;
    const rows = page.locator("ls-admin-nav button[data-section]");
    if ((await rows.count()) !== 6 || !(await rows.first().isVisible()))
      throw new Error(`${name}: the list route does not show the list of six sections`);
    return;
  }
  if (narrow) {
    // An item page's top bar is the item header, not the section's: assertItemPage checks that page.
    if (def.item !== undefined || def.addPage) return;
    const title = (await page.locator(".ls-header-title").first().innerText()).trim();
    const back = page.locator(".ls-header .ls-back");
    if (title !== TITLES[lang]?.[def.query.section] || (await back.count()) === 0 || !(await back.first().isVisible()))
      throw new Error(
        `${name}: route section=${def.query.section} is not shown: top bar reads "${title}", expected "${TITLES[lang]?.[def.query.section]}" with a back button`
      );
    return;
  }
  const marker = page.locator('[aria-current="page"]').first();
  const text = (await marker.count()) > 0 && (await marker.isVisible()) ? (await marker.innerText()).trim() : "";
  if (text === "")
    throw new Error(
      `${name}: route section=${def.query.section} is not shown: the build has neither tabs nor a visible [aria-current="page"] item`
    );
}

/**
 * Assert the page is the own page of the item `id`: its header (`ls-admin-item-header[data-item="<id>"]`) is visible
 * and has a visible Back button. Anything else throws: the shot would show the section page or another item.
 */
async function assertItemPage(page, name, id) {
  const header = page.locator(`ls-admin-item-header[data-item="${id}"]`);
  if ((await header.count()) !== 1 || !(await header.isVisible()))
    throw new Error(`${name}: item=${id} is not shown: no visible ls-admin-item-header[data-item="${id}"]`);
  const back = header.locator("button.back");
  if ((await back.count()) === 0 || !(await back.first().isVisible()))
    throw new Error(`${name}: the item page of ${id} has no visible Back button`);
}

/** Assert the new-power-source page is shown: the header of an item page with no id yet, and a Back button. */
async function assertAddPage(page, name) {
  const header = page.locator("ls-admin-item-header").first();
  if ((await header.count()) === 0 || !(await header.isVisible()))
    throw new Error(`${name}: add=source is not shown: no visible ls-admin-item-header`);
}

/**
 * Click a control the route needs open (the closed Advanced card, "More limit settings", a kind tile). A control
 * that is not there yet is printed, and an error under `--all`: the shot must never show a page that is not open.
 */
async function openControl(page, errors, name, selector, all) {
  const control = page.locator(selector).first();
  if ((await control.count()) === 0 || !(await control.isVisible())) {
    if (all) errors.push(`${name}: nothing to open at ${selector}`);
    else console.log(`${name}: not built yet, nothing at ${selector}`);
    return;
  }
  await control.click();
  await page.waitForTimeout(200);
}

/** Open the item header's ⋮ menu and assert its entries (revert, open in Home Assistant, remove) are on screen. */
async function openItemMenu(page, name, id) {
  const header = page.locator(`ls-admin-item-header[data-item="${id}"]`);
  const button = header.locator('button[aria-haspopup="menu"]');
  if ((await button.count()) === 0) throw new Error(`${name}: item ${id} has no ⋮ menu button to open`);
  await button.first().click();
  await page.waitForTimeout(150);
  const items = header.locator('[role="menu"] [role="menuitem"]');
  if ((await items.count()) !== 3 || !(await items.first().isVisible()))
    throw new Error(`${name}: the item ⋮ menu did not open with its three entries`);
}

/** Open the ⋮ menu by clicking it, and assert the menu with its four entries is on screen. */
async function openMenu(page, name) {
  await page.locator('ls-admin-menu button[aria-haspopup="menu"]').first().click();
  const items = page.locator('ls-admin-menu [role="menuitem"]');
  await page.waitForTimeout(150);
  if ((await items.count()) !== 4 || !(await items.first().isVisible()))
    throw new Error(`${name}: the ⋮ menu did not open with its four entries`);
}

/** Open a section through the navigation: the side card when it is on screen, else back to the phone's list first. */
async function openSection(page, section) {
  const itemBack = page.locator("ls-admin-item-header button.back");
  if ((await itemBack.count()) > 0 && (await itemBack.first().isVisible())) {
    await itemBack.first().click(); // an item's page goes back to its section first
    await page.waitForTimeout(150);
  }
  const row = page.locator(`ls-admin-nav button[data-section="${section}"]`);
  if ((await row.count()) === 0 || !(await row.first().isVisible())) {
    await page.locator("button.ls-back").first().click();
    await page.waitForTimeout(150);
  }
  await row.first().click();
  await page.waitForTimeout(250);
}

/**
 * Stage two changes through the UI: the Comfort tier's name on Tiers, and the Grid source's power cap set below zero on Sources
 * (the mock validate answers a negative cap with one problem on Grid). The shot shows Sources: "2 changes · 1 problem" and the
 * Sources badge "1". Anything not found is reported, never skipped.
 */
async function stage(page, errors, name, lang) {
  // Playwright selectors pierce open shadow roots. Rows are collapsed: open the one to edit.
  await openSection(page, "tiers");
  await page.locator('ls-admin-settings [data-section="tiers"] .ls-lrow-main', { hasText: "Comfort" }).first().click();
  const tier = page.locator("ls-admin-settings ls-admin-item-editor input").first();
  await tier.waitFor({ timeout: 2000 }).catch(() => undefined);
  if ((await tier.count()) === 0) {
    errors.push(`${name}: could not find the tier name input to stage; see shoot-admin.mjs stage()`);
    return;
  }
  await tier.fill("Comfort rooms");
  await tier.blur();
  await openSection(page, "sources");
  await page.locator('ls-admin-settings [data-row="grid"] .ls-lrow-main').first().click();
  await page.waitForTimeout(200);
  // The Grid's "Maximum power" (its label, by language) is set to a negative number: the mock validate rejects it.
  const source = page
    .locator('ls-admin-settings [data-row="grid"] ls-admin-field')
    .filter({ hasText: MAX_POWER[lang] })
    .locator("input")
    .first();
  if ((await source.count()) === 0) {
    errors.push(`${name}: could not find the Grid's "${MAX_POWER[lang]}" input to stage; see shoot-admin.mjs stage()`);
    return;
  }
  await source.fill("-5");
  await source.blur();
  await page.waitForTimeout(900); // the validate debounce
  const bar = await page.locator("ls-admin-change-bar").evaluate((el) => ({
    text: (el.shadowRoot.querySelector("[role=status]")?.textContent ?? "").replace(/\s+/g, " ").trim(),
    problem: el.shadowRoot.querySelector(".ls-bar-problem")?.textContent?.trim() ?? "",
  }));
  // en: "2 changes · 1 problem"; ar: "2 تغييرات · مشكلة واحدة": two changes and a problem part after the "·".
  if (!bar.text.startsWith("2 ") || bar.problem === "" || !bar.text.includes("·"))
    errors.push(`${name}: the change bar must show two changes and one problem: "${bar.text}"`);
  await page.goBack(); // back to the list: the Grid's row now carries its Problem pill
  await page.waitForTimeout(250);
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

  // admin-pr3a-v1: the frames start at the `.label` divs "1." … "6."; a frame is what follows its label up to the next
  // label, without the grey `.note` lines (the crops compare a page, not the designer's remarks). Rendered at 1100 px.
  const pr3a = await browser.newPage({ viewport: { width: 1100, height: 900 } });
  watch(pr3a, "mockup-admin-pr3a");
  await pr3a.goto(`${base}/mockup-admin-pr3a.html`);
  await pr3a.waitForTimeout(300);
  await cropFrames(pr3a, out, "admin-pr3a-v1", ["sources", "tiers", "loads", "item", "empty", "phone"].map((n) => `mockup-pr3a-${n}.png`));
  await pr3a.close();

  // admin-pr3b1-v2: frames "1." … "8." by the same rule, numbered by their label (frame 8 sits before frame 7 in the
  // file). Files mockup-pr3b1-1.png … -8.png.
  const pr3b1 = await browser.newPage({ viewport: { width: 1100, height: 900 } });
  watch(pr3b1, "mockup-admin-pr3b1");
  await pr3b1.goto(`${base}/mockup-admin-pr3b1.html`);
  await pr3b1.waitForTimeout(300);
  await cropFrames(pr3b1, out, "admin-pr3b1-v2", [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `mockup-pr3b1-${n}.png`), true);
  await pr3b1.close();

  // admin-pr3b2-v1: frames "1." … "5." are numbered; the two labels after them ("Also in 3b-2…", the designer's
  // questions) are not frames. Files mockup-pr3b2-1.png … -5.png.
  const pr3b2 = await browser.newPage({ viewport: { width: 1100, height: 900 } });
  watch(pr3b2, "mockup-admin-pr3b2");
  await pr3b2.goto(`${base}/mockup-admin-pr3b2.html`);
  await pr3b2.waitForTimeout(300);
  await cropFrames(pr3b2, out, "admin-pr3b2-v1", [1, 2, 3, 4, 5].map((n) => `mockup-pr3b2-${n}.png`), true, true);
  await pr3b2.close();
}

/**
 * Crop the labelled frames of a mockup page, one file per name. With `byNumber` the names are in frame-number order
 * and the frames may sit in any order in the file; otherwise they must come in the file's order. Throws when a label
 * is not "<n>. …", a frame is empty, or the count differs. With `numberedOnly` the frames after the last numbered one
 * are ignored (labels that are remarks, not frames), but the first `files.length` must be numbered.
 */
async function cropFrames(page, out, source, files, byNumber = false, numberedOnly = false) {
  let frames = await page.evaluate(() =>
    [...document.querySelectorAll(".label")].map((label) => {
      const boxes = [];
      for (let el = label.nextElementSibling; el !== null && !el.matches(".label"); el = el.nextElementSibling) {
        if (el.matches(".note")) continue;
        // The element and every descendant: content that overflows its container (a card taller than its column, a
        // phone frame's bezel) is outside the element's own box.
        for (const node of [el, ...el.querySelectorAll("*")]) {
          const r = node.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) boxes.push({ x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height });
        }
      }
      return { text: label.textContent.trim(), boxes };
    })
  );
  if (numberedOnly) frames = frames.slice(0, files.length);
  if (frames.length !== files.length) throw new Error(`${source} has ${frames.length} frames, expected ${files.length}`);
  for (const [i, frame] of frames.entries()) {
    const number = Number(/^(\d+)\./.exec(frame.text)?.[1]);
    const index = byNumber ? number - 1 : i;
    if (!Number.isInteger(number) || number !== index + 1 || frame.boxes.length === 0 || files[index] === undefined)
      throw new Error(`${source} frame ${i + 1} is not "${index + 1}. …" with content: "${frame.text}"`);
    // A few pixels of margin so a border or bezel on the outer edge is not shaved; the labels are 22 px away.
    const PAD = 6;
    const x = Math.max(0, Math.min(...frame.boxes.map((b) => b.x)) - PAD);
    const y = Math.max(0, Math.min(...frame.boxes.map((b) => b.y)) - PAD);
    const right = Math.max(...frame.boxes.map((b) => b.x + b.width)) + PAD;
    const bottom = Math.max(...frame.boxes.map((b) => b.y + b.height)) + PAD;
    await page.screenshot({ path: join(out, files[index]), fullPage: true, clip: { x, y, width: right - x, height: bottom - y } });
  }
}
