// The C2a Sources scenario: add a generator from suggestions that shares the grid's input, set the group to ATS, one Save.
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

/** Pick the first option that matches `text` from the entity picker labelled `label`. */
async function pick(page, label, text, sleep) {
  const box = page.locator(`${SETTINGS} ls-admin-source-add`).getByRole("combobox", { name: label, exact: true });
  await box.fill(text);
  await sleep(300);
  await page.locator(`${SETTINGS} ls-admin-source-add [role=option]`, { hasText: text }).first().click();
  await sleep(300);
}

/**
 * Screenshots and overflow checks of the Sources section: an open row, then the add panel's check view.
 * Leaves the Sources section without a pending change.
 */
export async function sourceShots({ page, tag, width, snap, check, overflow, sleep }) {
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
  await page.locator(`${SETTINGS} input[name=kind][value=generator]`).check();
  await page.locator(`${SETTINGS} ls-admin-source-add ls-admin-roles`).first().waitFor({ timeout: 30000 });
  await sleep(800);
  const panel = page.locator(`${SETTINGS} ls-admin-source-add`);
  await snap({ screenshot: (options) => panel.screenshot(options) }, `${tag}-source-add`);
  if (width === 360) {
    const o = await overflow(page, ADMIN);
    check(
      `[${tag}] add panel check view: no horizontal overflow`,
      !o.docOverflow && o.wide.length === 0,
      o.wide.slice(0, 5).join(" | ")
    );
  }
  await page.locator(`${SETTINGS} ls-admin-source-add [data-action=cancel]`).click();
}

/** The functional flow, en only. Changes the site. */
export async function sourcesFlow({ page, check, snap, sleep, callWS, reloadCount, entryId }) {
  await sleep(5000);
  await openSettings(page, sleep);
  const reloadsBefore = reloadCount();
  const sources = page.locator(`${SETTINGS} [data-section=sources]`);
  const add = page.locator(`${SETTINGS} ls-admin-source-add`);
  await page.locator(`${SETTINGS} [data-action=add-source]`).click();
  await page.locator(`${SETTINGS} input[name=kind][value=generator]`).check();
  await add.locator("ls-admin-roles").first().waitFor({ timeout: 30000 });
  const name = await add.locator("[data-field=name] input").inputValue();
  check("sources: the generator suggestion fills a name and a sensor", name === "Generator 2", `name=${name}`);
  await add.locator("select[data-field=shared_with]").selectOption({ label: "Grid" });
  await sleep(1500);
  const wait = add.getByRole("combobox", { name: "Sensor that shows the shared input is live", exact: true });
  await wait.waitFor({ timeout: 30000 });
  check("sources: sharing with the grid asks for the input sensor", true);
  await snap(page, "sources-input-question");
  await pick(page, "Sensor that shows the shared input is live", "Inverter input present", sleep);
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
    .locator(`${SETTINGS} ls-admin-item-editor`)
    .getByLabel("Mode", { exact: true })
    .first()
    .selectOption({ label: "Automatic transfer switch" });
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
