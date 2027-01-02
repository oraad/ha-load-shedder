// The 3b-2 scenarios: every load and tier page in every matrix cell (loadTierPages), and the flows on the load page's
// "Right now" card, a tier page and Site options (pr3b2Flow).
const ADMIN = "load-shedder-admin-panel";
const SETTINGS = `${ADMIN} ls-admin-settings`;

async function openSection(page, section, sleep) {
  const nav = page.locator(`${ADMIN} ls-admin-nav button[data-section="${section}"]`);
  if (!(await nav.isVisible())) {
    await page.locator(`${ADMIN} button.ls-back`).click();
    await nav.waitFor({ timeout: 10000 });
  }
  await nav.click();
  const ready = section === "options" ? `${SETTINGS} [data-section=options]` : `${SETTINGS} [data-section=${section}] [data-row]`;
  await page.locator(ready).first().waitFor({ timeout: 30000 });
  await sleep(800);
}

/**
 * Every load page and every tier page: its own address, `dir`, no overflow at 360 px, 48 px targets, Back to the section.
 * Starts and ends on the Loads / Tiers sections; leaves nothing staged.
 */
export async function loadTierPages({ page, tag, lang, width, check, overflow, inspect, checkTargets, sleep }) {
  for (const section of ["loads", "tiers"]) {
    await openSection(page, section, sleep);
    const rows = page.locator(`${SETTINGS} [data-section=${section}] [data-row]`);
    const ids = await rows.evaluateAll((els) => els.map((el) => el.getAttribute("data-row")));
    check(`[${tag}] ${section} pages: the section lists at least two rows`, ids.length >= 2, `rows=${ids.join(",")}`);
    for (const id of ids) {
      await page.locator(`${SETTINGS} [data-section=${section}] [data-row="${id}"] button.ls-lrow-main`).first().click();
      await page.locator(`${ADMIN} ls-admin-item-header[data-item="${id}"]`).waitFor({ timeout: 30000 });
      await sleep(900);
      const what = `${section === "loads" ? "load" : "tier"} page ${id}`;
      const where = await page.evaluate(() => Object.fromEntries(new URLSearchParams(location.search)));
      check(`[${tag}] ${what}: the address names the section and the item`, where.section === section && where.item === id);
      const info = await inspect(page, ADMIN);
      check(`[${tag}] ${what}: dir matches the language`, info.dir === (lang === "ar" ? "rtl" : "ltr"), `dir=${info.dir}`);
      if (width === 360) {
        const o = await overflow(page, ADMIN);
        check(
          `[${tag}] ${what}: no horizontal overflow`,
          !o.docOverflow && o.wide.length === 0,
          o.wide.slice(0, 5).join(" | ")
        );
      }
      if (width !== 768) checkTargets(tag, what, info);
      await page.locator(`${ADMIN} ls-admin-item-header .back`).first().click();
      await page.locator(`${SETTINGS} [data-section=${section}] [data-row]`).first().waitFor({ timeout: 30000 });
    }
  }
  // Site options: one page, the same checks.
  await openSection(page, "options", sleep);
  const info = await inspect(page, ADMIN);
  check(`[${tag}] site options page: dir matches the language`, info.dir === (lang === "ar" ? "rtl" : "ltr"), `dir=${info.dir}`);
  if (width === 360) {
    const o = await overflow(page, ADMIN);
    check(
      `[${tag}] site options page: no horizontal overflow`,
      !o.docOverflow && o.wide.length === 0,
      o.wide.slice(0, 5).join(" | ")
    );
  }
  if (width !== 768) checkTargets(tag, "site options page", info);
}

const stateOf = (page, id) =>
  page.evaluate((i) => document.querySelector("home-assistant").hass.states[i]?.state ?? "", id);

async function waitState(page, id, want, sleep) {
  let got = "";
  for (let i = 0; i < 40; i++) {
    got = await stateOf(page, id);
    if (want(got)) return got;
    await sleep(500);
  }
  return got;
}

async function saveChanges(page, check, label, sleep) {
  const bar = page.locator(`${ADMIN} ls-admin-change-bar`);
  const save = bar.getByRole("button", { name: "Save", exact: true });
  let enabled = false;
  for (let i = 0; i < 60 && !enabled; i++) {
    enabled = (await save.count()) > 0 && (await save.isEnabled());
    if (!enabled) await sleep(500);
  }
  check(`${label}: the change bar offers Save`, enabled, await bar.innerText().catch(() => "no bar"));
  await save.click();
  let gone = false;
  for (let i = 0; i < 60 && !gone; i++) {
    gone = (await page.locator(`${ADMIN} ls-admin-change-bar`).count()) === 0;
    if (!gone) await sleep(500);
  }
  check(`${label}: after Save the change bar is gone within 30 s`, gone);
  await sleep(3000);
}

async function reopen(page, section, sleep) {
  await page.reload();
  await page.locator(`${ADMIN} ls-admin-nav button[data-section], ${ADMIN} button.ls-back`).first().waitFor({ timeout: 60000 });
  await sleep(1500);
  await openSection(page, section, sleep);
}

async function openRowByName(page, section, name, sleep) {
  await openSection(page, section, sleep);
  const row = page.locator(`${SETTINGS} [data-section=${section}] [data-row]`, { hasText: name }).first();
  const id = await row.getAttribute("data-row");
  await row.locator("button.ls-lrow-main").click();
  await page.locator(`${ADMIN} ls-admin-item-header[data-item="${id}"]`).waitFor({ timeout: 30000 });
  await sleep(1200);
  return id;
}

/**
 * The 3b-2 flows, en only, 1280 px, after the 3b-1 flows. Changes the site (two Saves):
 *  1. the load page's "Keep it" segments: "On for 1 h" changes the override select, Automatic sets it back;
 *  2. a tier page: "+ Add load" opens a new load in that tier (discarded), "Runs on" toggles and Save stores, a reload keeps it;
 *  3. Site options: a new "Keep on for" duration is saved and stays after a reload.
 */
export async function pr3b2Flow({ page, check, snap, sleep, callWS, entryId }) {
  // 1. Keep it on the Garden pump's page.
  const select = "select.garden_pump_override";
  await openRowByName(page, "loads", "Garden pump", sleep);
  const now = page.locator(`${SETTINGS} ls-admin-load-now`);
  check("3b-2: the load page has a Right now card", (await now.count()) === 1);
  const seg = now.locator("ls-segmented");
  const on1h = seg.getByRole("radio", { name: "On for 1 h", exact: true });
  await on1h.click();
  const kept = await waitState(page, select, (s) => s.startsWith("keep_on_"), sleep);
  check("3b-2: 'On for 1 h' sets the override select to a keep_on option", kept.startsWith("keep_on_"), `state=${kept}`);
  await sleep(800);
  check(
    "3b-2: the 'On for 1 h' segment is highlighted once the select changed",
    (await on1h.getAttribute("aria-checked")) === "true"
  );
  await snap(page, "pr3b2-load-kept");
  check(
    "3b-2: choosing a segment is not a change of the working copy (no change bar)",
    (await page.locator(`${ADMIN} ls-admin-change-bar`).count()) === 0
  );
  await seg.getByRole("radio", { name: "Automatic", exact: true }).click();
  const auto = await waitState(page, select, (s) => s === "automatic", sleep);
  check("3b-2: Automatic sets the override select back to automatic", auto === "automatic", `state=${auto}`);

  // 2. A tier page.
  const before = await callWS({ type: "load_shedder/admin/config/get", entry_id: entryId });
  const [tierId, tier] = Object.entries(before.tiers).find(([, t]) => t.name === "Comfort");
  const loadsBefore = Object.keys(before.loads ?? {}).length;
  await openRowByName(page, "tiers", "Comfort", sleep);
  await page.locator(`${SETTINGS} ls-admin-tier-devices [data-action=add-load]`).click();
  const header = page.locator(`${ADMIN} ls-admin-item-header[data-item]`);
  await header.first().waitFor({ timeout: 15000 });
  await sleep(1000);
  const newId = await header.first().getAttribute("data-item");
  const where = await page.evaluate(() => Object.fromEntries(new URLSearchParams(location.search)));
  check("3b-2: '+ Add load' on a tier page opens a load page", where.section === "loads" && where.item === newId, `section=${where.section}`);
  const tierText = await page
    .locator(`${SETTINGS} ls-admin-item-editor [data-field=tier_id]`)
    .first()
    .evaluate((el) => {
      const deep = (n) =>
        (n.shadowRoot ? [...n.shadowRoot.childNodes] : []).concat([...n.childNodes]).map((c) => (c.nodeType === 3 ? c.textContent : c.nodeType === 1 ? deep(c) : "")).join(" ");
      return deep(el);
    });
  check("3b-2: the new load is in that tier", tierText.includes("Comfort"), tierText.replace(/\s+/g, " "));
  await snap(page, "pr3b2-new-load-in-tier");
  await page.locator(`${ADMIN} ls-admin-change-bar`).getByRole("button", { name: "Discard", exact: true }).click();
  await page.locator(`${ADMIN} ls-admin-confirm button.ls-primary`).first().click();
  await sleep(1000);
  check("3b-2: Discard removes the staged load", (await page.locator(`${ADMIN} ls-admin-change-bar`).count()) === 0);

  await openRowByName(page, "tiers", "Comfort", sleep);
  const toggles = page.locator(`${SETTINGS} ls-admin-item-editor [data-field=allowed_sources] button[data-toggle]`);
  await toggles.first().waitFor({ timeout: 15000 });
  const states = await toggles.evaluateAll((els) => els.map((el) => [el.getAttribute("data-toggle"), el.getAttribute("aria-pressed")]));
  // Turn one on that is off; if every chip is on, turn one off (at least one stays on).
  const target = states.find(([, p]) => p === "false") ?? states[0];
  await page.locator(`${SETTINGS} ls-admin-item-editor [data-field=allowed_sources] button[data-toggle="${target[0]}"]`).click();
  await sleep(500);
  await snap(page, "pr3b2-tier-runs-on");
  await saveChanges(page, check, "3b-2 tier Runs on", sleep);
  const after = await callWS({ type: "load_shedder/admin/config/get", entry_id: entryId });
  const was = new Set(tier.allowed_sources ?? []);
  const is = new Set(after.tiers[tierId].allowed_sources ?? []);
  check(
    "3b-2: config/get shows the changed 'Runs on'",
    is.has(target[0]) !== was.has(target[0]),
    `was=${[...was]} is=${[...is]} toggled=${target[0]}`
  );
  check("3b-2: the tier page added no load", Object.keys(after.loads ?? {}).length === loadsBefore);
  await reopen(page, "tiers", sleep);
  await openRowByName(page, "tiers", "Comfort", sleep);
  const pressed = await page
    .locator(`${SETTINGS} ls-admin-item-editor [data-field=allowed_sources] button[data-toggle="${target[0]}"]`)
    .getAttribute("aria-pressed");
  check("3b-2: after a reload the 'Runs on' choice stays", (pressed === "true") === is.has(target[0]), `pressed=${pressed}`);

  // 3. Site options: a new "Keep on for" duration (minutes).
  await openSection(page, "options", sleep);
  const field = page.locator(`${SETTINGS} ls-admin-item-editor [data-field=override_durations_min]`).first();
  await field.locator("[data-add]").click();
  const box = field.locator("[data-add-box]");
  await box.waitFor({ timeout: 10000 });
  await box.fill("45");
  await box.press("Enter");
  await sleep(500);
  check("3b-2: the new duration shows as a chip ('45 min')", (await field.locator('[data-chip="45"]').count()) === 1);
  await snap(page, "pr3b2-options-duration");
  await saveChanges(page, check, "3b-2 Site options", sleep);
  const opts = await callWS({ type: "load_shedder/admin/config/get", entry_id: entryId });
  check(
    "3b-2: config/get shows the new duration in minutes",
    (opts.options?.override_durations_min ?? []).includes(45),
    JSON.stringify(opts.options?.override_durations_min)
  );
  await reopen(page, "options", sleep);
  check(
    "3b-2: after a reload the duration chip stays",
    (await page.locator(`${SETTINGS} ls-admin-item-editor [data-field=override_durations_min] [data-chip="45"]`).count()) === 1
  );
  await snap(page, "pr3b2-options-saved");
}
