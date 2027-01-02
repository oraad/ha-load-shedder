// The Sources scenarios: add a generator from suggestions that shares the grid's input, set the group to ATS, one Save
// (sourcesFlow); every source and input group page (sourcePages); the 3b-1 flows (pr3b1Flow): generator control,
// a battery's maximum output with "Use it", and the input group's "+ Add source" select.
const ADMIN = "load-shedder-admin-panel";
const SETTINGS = `${ADMIN} ls-admin-settings`;

/** Open the Sources section through the navigation (a phone goes back to the list first) and wait for its rows. */
export async function openSettings(page, sleep) {
  const nav = page.locator(`${ADMIN} ls-admin-nav button[data-section="sources"]`);
  if (!(await nav.isVisible())) {
    await page.locator(`${ADMIN} button.ls-back`).click();
    await nav.waitFor({ timeout: 10000 });
  }
  await nav.click();
  await page.locator(`${SETTINGS} [data-section=sources] [data-row]`).first().waitFor({ timeout: 30000 });
  await sleep(1000);
}

/** Choose the generator tile on the New power source page and wait until the roles are worked out. */
async function chooseKind(page, kind, sleep) {
  await page.locator(`${SETTINGS} ls-admin-source-add button[data-kind=${kind}]`).click();
  const name = page.locator(`${SETTINGS} ls-admin-source-add [data-field=name] input`);
  await name.waitFor({ timeout: 30000 });
  for (let i = 0; i < 60; i++) {
    const busy = (await page.locator(`${SETTINGS} ls-admin-source-add [role=status]`).count()) > 0;
    if (!busy && (await name.inputValue()) !== "") break;
    await sleep(500);
  }
  await sleep(500);
}

/** Pick the first option that matches `text` in a search box that is open (a single-sensor field or the add search). */
async function pickOption(page, root, text, sleep) {
  const box = root.getByRole("combobox").first();
  await box.fill(text);
  await sleep(300);
  await root.locator("[role=option]", { hasText: text }).first().click();
  await sleep(300);
}

/** Single-sensor field: activate its box (named by its label), then pick. */
async function pickSingle(page, root, label, text, sleep) {
  const picker = root.locator("ls-admin-entity-picker", { hasText: label }).first();
  await picker.getByRole("button", { name: new RegExp(label) }).first().click();
  await sleep(200);
  await pickOption(page, picker, text, sleep);
}

/**
 * Screenshots and overflow checks of the Sources section: an open row, then the add panel's check view.
 * Leaves the Sources section without a pending change.
 */
export async function sourceShots({ page, tag, lang, width, snap, check, overflow, inspect, checkTargets, sleep }) {
  const sources = page.locator(`${SETTINGS} [data-section=sources]`);
  const firstId = await sources.locator("[data-row]").first().getAttribute("data-row");
  await sources.locator("[data-row]").first().locator("button.ls-lrow-main").click();
  await page.locator(`${ADMIN} ls-admin-item-header[data-item="${firstId}"]`).waitFor({ timeout: 30000 });
  await sleep(1200);
  await snap(page, `${tag}-source-row`);
  if (width === 360) {
    const o = await overflow(page, ADMIN);
    check(
      `[${tag}] source row open: no horizontal overflow`,
      !o.docOverflow && o.wide.length === 0,
      o.wide.slice(0, 5).join(" | ")
    );
  }
  await page.locator(`${ADMIN} ls-admin-item-header .back`).first().click();
  await sources.locator("[data-row]").first().waitFor({ timeout: 30000 });
  await page.locator(`${SETTINGS} [data-action=add-source]`).click();
  await chooseKind(page, "generator", sleep);
  const panel = page.locator(`${SETTINGS} ls-admin-source-add`);
  await snap({ screenshot: (options) => panel.screenshot(options) }, `${tag}-source-add`);
  if (width === 360) {
    const o = await overflow(page, ADMIN);
    check(
      `[${tag}] add page: no horizontal overflow`,
      !o.docOverflow && o.wide.length === 0,
      o.wide.slice(0, 5).join(" | ")
    );
  }
  if (width !== 768) {
    const info = await inspect(page, ADMIN);
    check(`[${tag}] add page: dir matches the language`, info.dir === (lang === "ar" ? "rtl" : "ltr"), `dir=${info.dir}`);
    checkTargets(tag, "add page", info);
  }
  await page.locator(`${SETTINGS} ls-admin-source-add [data-action=cancel]`).click();
  await sources.locator("[data-row]").first().waitFor({ timeout: 30000 });
}

/**
 * Every source and input group page: its own address, `dir`, no overflow at 360 px, 48 px targets, Back to the section.
 * Starts and ends on the Sources section.
 */
export async function sourcePages({ page, tag, lang, width, check, overflow, inspect, checkTargets, sleep }) {
  const sourceRows = page.locator(`${SETTINGS} [data-section=sources] [data-row]`);
  const ids = await sourceRows.evaluateAll((els) => els.map((el) => el.getAttribute("data-row")));
  check(`[${tag}] source pages: the Sources section lists its sources`, ids.length >= 2, `rows=${ids.join(",")}`);
  const pageChecks = async (id, what) => {
    const info = await inspect(page, ADMIN);
    check(`[${tag}] ${what} ${id}: dir matches the language`, info.dir === (lang === "ar" ? "rtl" : "ltr"), `dir=${info.dir}`);
    if (width === 360) {
      const o = await overflow(page, ADMIN);
      check(
        `[${tag}] ${what} ${id}: no horizontal overflow`,
        !o.docOverflow && o.wide.length === 0,
        o.wide.slice(0, 5).join(" | ")
      );
    }
    if (width !== 768) checkTargets(tag, `${what} ${id}`, info);
  };
  for (const id of ids) {
    await page.locator(`${SETTINGS} [data-row="${id}"] button.ls-lrow-main`).first().click();
    await page.locator(`${ADMIN} ls-admin-item-header[data-item="${id}"]`).waitFor({ timeout: 30000 });
    await sleep(900);
    await pageChecks(id, "source page");
    await page.locator(`${ADMIN} ls-admin-item-header .back`).first().click();
    await page.locator(`${SETTINGS} [data-section=sources] [data-row]`).first().waitFor({ timeout: 30000 });
  }
  // The input group page: the scratch site has no group yet at this point, so stage an empty one with "+ Add input group"
  // (it opens on its page), check it, go Back and discard it again.
  await page.locator(`${SETTINGS} [data-action=add-group]`).click();
  const header = page.locator(`${ADMIN} ls-admin-item-header[data-item]`);
  await header.waitFor({ timeout: 30000 });
  const groupId = await header.first().getAttribute("data-item");
  await sleep(900);
  await pageChecks(groupId, "input group page");
  await page.locator(`${ADMIN} ls-admin-item-header .back`).first().click();
  const groupRows = page.locator(`${SETTINGS} [data-section=input_groups] [data-row]`);
  await groupRows.first().waitFor({ timeout: 30000 });
  check(`[${tag}] input group pages: the Sources section lists an input group`, (await groupRows.count()) >= 1);
  const discardWord = lang === "ar" ? "تجاهل" : "Discard";
  await page.locator(`${ADMIN} ls-admin-change-bar`).getByRole("button", { name: discardWord, exact: true }).click();
  await page.locator(`${ADMIN} ls-admin-confirm button.ls-primary`).first().click();
  await sleep(800);
  check(
    `[${tag}] input group pages: Discard removes the staged group`,
    (await groupRows.count()) === 0 && (await page.locator(`${ADMIN} ls-admin-change-bar`).count()) === 0
  );
}

/** The functional flow, en only. Changes the site. */
export async function sourcesFlow({ page, check, snap, sleep, callWS, reloadCount, entryId }) {
  await sleep(5000);
  await openSettings(page, sleep);
  const reloadsBefore = reloadCount();
  const sources = page.locator(`${SETTINGS} [data-section=sources]`);
  const add = page.locator(`${SETTINGS} ls-admin-source-add`);
  await page.locator(`${SETTINGS} [data-action=add-source]`).click();
  await chooseKind(page, "generator", sleep);
  const name = await add.locator("[data-field=name] input").inputValue();
  check("sources: the generator suggestion fills a name and a sensor", name === "Generator 2", `name=${name}`);
  await add.locator("select[data-field=shared_with]").selectOption({ label: "Grid" });
  await sleep(1500);
  const wait = add.getByRole("button", { name: /Sensor that shows the shared input is live/ }).first();
  await wait.waitFor({ timeout: 30000 });
  check("sources: sharing with the grid asks for the input sensor", true);
  await snap(page, "sources-input-question");
  await pickSingle(page, add, "Sensor that shows the shared input is live", "Inverter input present", sleep);
  const addButton = add.locator("[data-action=add-to-changes]");
  for (let i = 0; i < 40 && !(await addButton.isEnabled()); i++) await sleep(500);
  check("sources: Add to changes enables once the question is answered", await addButton.isEnabled());
  await snap(page, "sources-check-view");
  await addButton.click();
  await sleep(1500);
  // Staging a source opens its item page (R3); Back to the Sources page for the input group row.
  await page.locator(`${ADMIN} ls-admin-item-header`).waitFor({ timeout: 15000 });
  await page.locator(`${ADMIN} ls-admin-item-header .back`).first().click();
  await page.locator(`${SETTINGS} [data-section=input_groups] [data-row]`).first().waitFor({ timeout: 15000 });
  const groups = page.locator(`${SETTINGS} [data-section=input_groups]`);
  const groupRows = groups.locator("[data-row]");
  check(
    "sources: a new input group row appears with the staged source",
    (await groupRows.count()) === 1,
    `rows=${await groupRows.count()}`
  );
  await groupRows.first().locator("button.ls-lrow-main").click();
  await page.locator(`${ADMIN} ls-admin-item-header`).waitFor({ timeout: 15000 });
  await sleep(1000);
  await page
    .locator(`${SETTINGS} ls-admin-item-editor ls-segmented`)
    .getByRole("radio", { name: "Automatic switch" })
    .first()
    .click();
  await sleep(800);
  await page
    .locator(`${SETTINGS} ls-admin-item-editor`)
    .getByLabel("Preferred source", { exact: true })
    .first()
    .selectOption({ label: "Grid" });
  await sleep(800);
  await snap(page, "sources-group-ats");
  const bar = page.locator(`${ADMIN} ls-admin-change-bar`);
  const save = bar.getByRole("button", { name: "Save", exact: true });
  let enabled = false;
  for (let i = 0; i < 60 && !enabled; i++) {
    enabled = (await save.count()) > 0 && (await save.isEnabled());
    if (!enabled) await sleep(500);
  }
  check("sources: the change bar offers Save", enabled, await bar.innerText().catch(() => "no bar"));
  await save.click();
  let gone = false;
  for (let i = 0; i < 60 && !gone; i++) {
    gone = (await page.locator(`${ADMIN} ls-admin-change-bar`).count()) === 0;
    if (!gone) await sleep(500);
  }
  check("sources: after Save the change bar is gone within 30 s", gone);
  await sleep(3000);
  const saved = await callWS({ type: "load_shedder/admin/config/get", entry_id: entryId });
  const gen = Object.entries(saved.sources).find(([, s]) => s.name === "Generator 2");
  const grid = Object.entries(saved.sources).find(([, s]) => s.kind === "grid");
  check(
    "sources: config/get shows the new generator",
    gen !== undefined && gen[1].kind === "generator",
    JSON.stringify(gen)
  );
  const group = Object.values(saved.input_groups).find((g) => g.members?.includes(gen?.[0]));
  check(
    "sources: the group holds both members",
    group !== undefined && group.members.length === 2 && group.members.includes(grid?.[0]),
    JSON.stringify(group)
  );
  check(
    "sources: the group mode is ats with the grid preferred",
    group?.mode === "ats" && group?.preferred === grid?.[0],
    `mode=${group?.mode} preferred=${group?.preferred}`
  );
  const after = reloadCount();
  check(
    "sources: one Save reloads the site exactly once",
    after - reloadsBefore === 1,
    `before=${reloadsBefore} after=${after}`
  );
  await snap(page, "sources-saved");
}

/** Press the change bar's Save and wait until the bar is gone (the site has reloaded); returns whether it went. */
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

/** Open a source's own page from the Sources section by the name in its row. */
export async function openByName(page, name, sleep) {
  await openSettings(page, sleep);
  const row = page.locator(`${SETTINGS} [data-section=sources] [data-row]`, { hasText: name }).first();
  const id = await row.getAttribute("data-row");
  await row.locator("button.ls-lrow-main").click();
  await page.locator(`${ADMIN} ls-admin-item-header[data-item="${id}"]`).waitFor({ timeout: 30000 });
  await sleep(1500);
  return id;
}

/**
 * The 3b-1 flows, en only, after the Sources flow. Changes the site (two Saves):
 * the input group's "+ Add source" select; generator control on with a start switch (saved, reloaded, still there); a new
 * battery whose maximum output is set with "Use it".
 */
export async function pr3b1Flow({ page, check, snap, sleep, callWS, entryId }) {
  const gate = `${SETTINGS} ls-admin-item-editor ls-switch[data-gate=generator] button`;
  // The input group: "+ Add source" offers the generator that is not a member yet; its select stays open on focus.
  await openSettings(page, sleep);
  const groupRow = page.locator(`${SETTINGS} [data-section=input_groups] [data-row]`).first();
  const groupId = await groupRow.getAttribute("data-row");
  await groupRow.locator("button.ls-lrow-main").click();
  await page.locator(`${ADMIN} ls-admin-item-header[data-item="${groupId}"]`).waitFor({ timeout: 30000 });
  await sleep(1200);
  const addButton = page.locator(`${SETTINGS} ls-admin-item-editor [data-add]`).first();
  check("3b-1: the input group offers '+ Add source' while another source could join", (await addButton.count()) > 0);
  if ((await addButton.count()) > 0) {
    await addButton.click();
    const choice = page.locator(`${SETTINGS} ls-admin-item-editor select[data-add-choice]`).first();
    await choice.waitFor({ timeout: 10000 });
    // Opening the native dropdown focuses the select and keeps it focused; only leaving it may close the row.
    await choice.click();
    await sleep(700);
    check("3b-1: the '+ Add source' select stays while its dropdown opens", await choice.isVisible());
    const value = await choice.locator("option").nth(1).getAttribute("value");
    await choice.selectOption(value);
    await sleep(800);
    const chips = await page.locator(`${SETTINGS} ls-admin-item-editor ls-admin-field [data-chip], ${SETTINGS} ls-admin-item-editor ls-admin-field .ls-chip`).count();
    check("3b-1: choosing a source adds it to the group as a member chip", chips >= 3, `chips=${chips}`);
    await snap(page, "pr3b1-group-add-source");
    const discard = page.locator(`${ADMIN} ls-admin-change-bar`).getByRole("button", { name: "Discard", exact: true });
    await discard.click();
    await page.locator(`${ADMIN} ls-admin-confirm button.ls-primary`).first().click();
    await sleep(1000);
    check(
      "3b-1: Discard clears the staged group change",
      (await page.locator(`${ADMIN} ls-admin-change-bar`).count()) === 0
    );
  }

  // Generator control on a generator that is only watched: on, a start switch, Save, reload, the switch stays.
  await openByName(page, "Generator 2", sleep);
  const before = await callWS({ type: "load_shedder/admin/config/get", entry_id: entryId });
  const gen2 = Object.entries(before.sources).find(([, s]) => s.name === "Generator 2");
  check("3b-1: the new generator starts with control off", gen2?.[1].generator?.output_entity == null, JSON.stringify(gen2?.[1].generator));
  const control = page.locator(gate).first();
  check("3b-1: generator control reads off", (await control.getAttribute("aria-checked")) === "false");
  await control.click();
  await sleep(600);
  check(
    "3b-1: turning control on writes nothing until a start switch is chosen",
    (await page.locator(`${ADMIN} ls-admin-change-bar`).count()) === 0
  );
  await pickSingle(page, page.locator(`${SETTINGS} ls-admin-item-editor`), "Start switch", "Generator 2 output", sleep);
  await snap(page, "pr3b1-generator-control");
  await saveChanges(page, check, "3b-1 generator control", sleep);
  const saved = await callWS({ type: "load_shedder/admin/config/get", entry_id: entryId });
  const gen2Saved = Object.values(saved.sources).find((s) => s.name === "Generator 2");
  check(
    "3b-1: config/get shows the start switch",
    gen2Saved?.generator?.output_entity === "input_boolean.gen2_out",
    JSON.stringify(gen2Saved?.generator)
  );
  await page.reload();
  await page.locator(`${ADMIN} ls-admin-nav button[data-section], ${ADMIN} button.ls-back`).first().waitFor({ timeout: 60000 });
  await sleep(1500);
  await openByName(page, "Generator 2", sleep);
  check(
    "3b-1: after a reload generator control is still on",
    (await page.locator(gate).first().getAttribute("aria-checked")) === "true"
  );
  check(
    "3b-1: after a reload the start switch is still shown",
    (await page.locator(`${SETTINGS} ls-admin-item-editor ls-admin-entity-picker`, { hasText: "Generator 2 output" }).count()) > 0
  );

  // A new battery, its maximum output with "Use it".
  await page.locator(`${ADMIN} ls-admin-item-header .back`).first().click();
  await page.locator(`${SETTINGS} [data-section=sources] [data-row]`).first().waitFor({ timeout: 30000 });
  await page.locator(`${SETTINGS} [data-action=add-source]`).click();
  await chooseKind(page, "battery", sleep);
  const add = page.locator(`${SETTINGS} ls-admin-source-add`);
  for (const sensor of ["Battery state of charge", "Battery power"]) {
    await add.locator("ls-admin-entity-picker [data-add]").first().click();
    await sleep(300);
    await pickOption(page, add.locator("ls-admin-entity-picker").first(), sensor, sleep);
  }
  // Choosing sensors makes the roles stale: work them out, then the button (an `ls-button`) enables.
  await add.locator("[data-action=work-out]").click();
  await sleep(500);
  const addToChanges = add.locator("[data-action=add-to-changes]");
  const addInner = addToChanges.locator("button");
  for (let i = 0; i < 60 && !(await addInner.isEnabled()); i++) await sleep(500);
  check("3b-1: the battery can be added once its roles are worked out", await addInner.isEnabled());
  await addToChanges.click();
  await page.locator(`${ADMIN} ls-admin-item-header`).waitFor({ timeout: 15000 });
  const suggestion = page.locator(`${SETTINGS} ls-admin-item-editor [data-suggestion=max_output]`).first();
  await suggestion.waitFor({ timeout: 30000 });
  await snap(page, "pr3b1-battery-suggestion");
  await suggestion.locator("ls-button").click();
  await sleep(800);
  const shown = await page.locator(`${SETTINGS} ls-admin-item-editor [data-field="battery.inverter_limit_w"] input`).first().inputValue();
  check("3b-1: 'Use it' fills the maximum output with the sensor's value in kW", shown === "12", `shown=${shown}`);
  check(
    "3b-1: the suggestion line goes once the field is filled",
    (await page.locator(`${SETTINGS} ls-admin-item-editor [data-suggestion=max_output]`).count()) === 0
  );
  await saveChanges(page, check, "3b-1 battery", sleep);
  const done = await callWS({ type: "load_shedder/admin/config/get", entry_id: entryId });
  const battery = Object.values(done.sources).find((s) => s.kind === "battery");
  check(
    "3b-1: config/get shows the battery's maximum output in watts",
    battery?.battery?.inverter_limit_w === 12000,
    JSON.stringify(battery?.battery)
  );
  await snap(page, "pr3b1-battery-saved");
}
