// The Import settings page and the Configure link on the real instance (en, 1280, owner). The round trip replaces the
// site's configuration with its own export (nothing added or removed), then with a file that changes one load's rated
// power; a file without one load shows the removal warning and is cancelled; unsaved changes disable the menu item.
// Runs after the flows that edit the site. It ends by importing the original export again, so the site is left as found.
const ADMIN = "load-shedder-admin-panel";
const IMPORT = `${ADMIN} ls-admin-import`;

const jsonFile = (name, document) => ({
  name,
  mimeType: "application/json",
  buffer: Buffer.from(JSON.stringify(document)),
});


/** The text of the Import page, through every open shadow root (an alert's text is inside its own). */
const pageText = (page) =>
  page.locator(IMPORT).evaluate((host) => {
    const walk = (node) => {
      let text = "";
      for (const child of node.childNodes) {
        if (child.nodeType === 3) text += child.textContent + " ";
        else if (child.nodeType === 1) text += walk(child) + (child.shadowRoot ? walk(child.shadowRoot) : "");
      }
      return text;
    };
    return walk(host.shadowRoot).replace(/\s+/g, " ").trim();
  });

/** Give the page a file: a view without the file input (a preview, a refusal) goes back through "Choose another file". */
async function chooseFile(page, file) {
  const input = page.locator(`${IMPORT} input[type=file]`);
  if ((await input.count()) === 0) await page.locator(IMPORT).getByRole("button", { name: "Choose another file" }).first().click();
  await input.waitFor({ state: "attached", timeout: 10000 });
  await input.setInputFiles(file);
}

async function openMenu(page, sleep) {
  await page.locator(`${ADMIN} ls-admin-menu button[aria-haspopup="menu"]`).first().click();
  await sleep(300);
}

/** The ⋮ menu's Import entry: its text and whether it is disabled (aria-disabled or disabled). */
async function importEntry(page) {
  const entry = page.locator(`${ADMIN} ls-admin-menu [role="menuitem"]`).nth(1);
  return {
    text: (await entry.innerText()).replace(/\s+/g, " ").trim(),
    disabled: (await entry.getAttribute("aria-disabled")) === "true" || (await entry.isDisabled()),
  };
}

export async function importFlow({ page, check, snap, sleep, callWS, entryId, base }) {
  // Configure: the admin panel's registration names the integration, the household panel's does not, and the link the
  // cog opens shows that site's Overview.
  const panels = await callWS({ type: "get_panels" });
  const admin = Object.values(panels).find((p) => p.url_path === "load-shedder-admin");
  const household = Object.values(panels).find((p) => p.url_path === "load-shedder");
  check("import: the admin panel is registered with config_panel_domain load_shedder", admin?.config_panel_domain === "load_shedder", JSON.stringify(admin?.config_panel_domain));
  check("import: the household panel has no config_panel_domain", household !== undefined && !household.config_panel_domain, JSON.stringify(household?.config_panel_domain));
  await page.goto(`${base}/load-shedder-admin?config_entry=${entryId}`);
  await page.locator(`${ADMIN} ls-admin-overview`).waitFor({ timeout: 60000 });
  const current = (await page.locator(`${ADMIN} [aria-current="page"]`).first().innerText()).trim();
  const title = (await page.locator(`${ADMIN} .ls-header-title`).first().innerText()).trim();
  check("import: the Configure link (?config_entry only) opens the Overview", current === "Overview", `current=${current}`);
  check("import: the top bar names the site", /Load Shedder/.test(title), `title=${title}`);
  await snap(page, "import-configure-link");

  // A dirty working copy disables the menu entry and says why; Discard enables it again.
  await page.goto(`${base}/load-shedder-admin?config_entry=${entryId}&section=tiers`);
  const row = page.locator(`${ADMIN} ls-admin-settings [data-section=tiers] [data-row] button.ls-lrow-main`).first();
  await row.waitFor({ timeout: 60000 });
  await row.click();
  const name = page.locator(`${ADMIN} ls-admin-settings ls-admin-item-editor input, ${ADMIN} ls-admin-item-editor input`).first();
  await name.waitFor({ timeout: 30000 });
  const before = await name.inputValue();
  await name.fill(`${before} x`);
  await name.blur();
  await page.locator(`${ADMIN} ls-admin-change-bar`).waitFor({ timeout: 10000 });
  await openMenu(page, sleep);
  const dirty = await importEntry(page);
  check("import: unsaved changes disable the Import menu entry", dirty.disabled, JSON.stringify(dirty));
  check("import: the disabled entry says why", /Save or discard your changes first/.test(dirty.text), dirty.text);
  await snap(page, "import-menu-dirty");
  await page.keyboard.press("Escape");
  await page.locator(`${ADMIN} ls-admin-change-bar`).getByRole("button", { name: /^Discard/ }).first().click();
  await page.locator(`${ADMIN} ls-admin-confirm button.ls-primary`).first().click();
  await page.locator(`${ADMIN} ls-admin-change-bar`).waitFor({ state: "detached", timeout: 10000 });

  // The round trip: the site's own export.
  const exported = await callWS({ type: "load_shedder/admin/export", entry_id: entryId });
  const loads = exported.subentries.filter((s) => s.subentry_type === "load");
  check("import: the export holds loads to work with", loads.length >= 2, `loads=${loads.length}`);
  await page.goto(`${base}/load-shedder-admin?config_entry=${entryId}`);
  await page.locator(`${ADMIN} ls-admin-overview`).waitFor({ timeout: 60000 });
  await openMenu(page, sleep);
  const clean = await importEntry(page);
  check("import: a clean working copy enables the Import menu entry", !clean.disabled, JSON.stringify(clean));
  await snap(page, "import-menu");
  await page.locator(`${ADMIN} ls-admin-menu [role="menuitem"]`).nth(1).click();
  await page.locator(IMPORT).waitFor({ timeout: 30000 });
  check("import: the address names the Import page", /[?&]page=import/.test(page.url()), page.url());
  await snap(page, "import-choose");

  // A file that is not a Load Shedder file is refused with the page's own words.
  await chooseFile(page, jsonFile("photo.json", { hello: "world" }));
  await page.locator(`${IMPORT} ls-alert`).first().waitFor({ timeout: 30000 });
  const refused = await pageText(page);
  check("import: a stranger's file reads 'This isn't a settings file from Load Shedder.'", refused.includes("This isn't a settings file from Load Shedder."), refused.slice(0, 200));
  check("import: no Replace button for a stranger's file", (await page.locator(`${IMPORT} ls-button[variant=danger-outlined]`).count()) === 0);

  // The same file back: nothing added or removed, Replace still offered.
  await chooseFile(page, jsonFile("same.json", exported));
  await page.locator(`${IMPORT} ls-button[variant=danger-outlined]`).waitFor({ timeout: 30000 });
  const same = await pageText(page);
  check("import: the same file adds nothing and removes nothing", !/\bAdded\b/.test(same) && !/\bRemoved\b/.test(same), same.slice(0, 300));
  check("import: the preview still says unchanged items are not listed", same.includes("Items unchanged by the file are not listed."), same.slice(-200));
  await snap(page, "import-same-file");

  // A file missing one load: the removal warning; Cancel changes nothing.
  const dropped = loads[loads.length - 1];
  const without = { ...exported, subentries: exported.subentries.filter((s) => s.subentry_id !== dropped.subentry_id) };
  await chooseFile(page, jsonFile("without.json", without));
  await page.locator(`${IMPORT} section.group, ${IMPORT} ls-alert`).first().waitFor({ timeout: 30000 });
  await sleep(500);
  const removal = await pageText(page);
  check("import: a file without one load lists it under Removed", /\bRemoved\b/.test(removal) && removal.includes(dropped.data.name), removal.slice(0, 300));
  check("import: the removal warning shows", removal.includes("Removing an item deletes its device and the history of its entities in Home Assistant."));
  await snap(page, "import-removal");
  const itemsBefore = (await callWS({ type: "load_shedder/admin/config/get", entry_id: entryId })).loads;
  await page.locator(`${IMPORT}`).getByRole("button", { name: "Cancel" }).first().click();
  await page.locator(`${ADMIN} ls-admin-overview`).waitFor({ timeout: 30000 });
  const itemsAfter = (await callWS({ type: "load_shedder/admin/config/get", entry_id: entryId })).loads;
  check("import: Cancel changes nothing", JSON.stringify(itemsBefore) === JSON.stringify(itemsAfter));

  // Replace with the same file, through the inline confirmation; "Settings imported" toast on the Overview.
  await page.goto(`${base}/load-shedder-admin?config_entry=${entryId}&page=import`);
  await page.locator(IMPORT).waitFor({ timeout: 30000 });
  await chooseFile(page, jsonFile("same.json", exported));
  await page.locator(`${IMPORT} ls-button[variant=danger-outlined]`).waitFor({ timeout: 30000 });
  await page.locator(`${IMPORT} ls-button[variant=danger-outlined]`).click();
  await page.locator(`${IMPORT} ls-button[variant=danger]`).waitFor({ timeout: 10000 });
  const focused = await page.evaluate(() => {
    let el = document.activeElement;
    while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
    return (el?.textContent ?? "").trim();
  });
  check("import: the confirmation puts focus on Cancel", focused === "Cancel", `focus=${focused}`);
  await snap(page, "import-confirm");
  await page.locator(`${IMPORT} ls-button[variant=danger]`).click();
  const toast = page.getByText("Settings imported").first();
  await toast.waitFor({ timeout: 60000 }).catch(() => {});
  check("import: 'Settings imported' shows after Replace", (await page.getByText("Settings imported").count()) > 0);
  await snap(page, "import-toast");
  await page.locator(`${ADMIN} ls-admin-overview`).waitFor({ timeout: 30000 });
  check("import: the panel is back on the Overview", !/[?&]page=import/.test(page.url()), page.url());

  // Stale working copy: a file that changes one load's rated power shows up in the panel after Replace.
  const changed = structuredClone(exported);
  const first = changed.subentries.find((s) => s.subentry_type === "load");
  const originalRated = first.data.rated_w;
  first.data = { ...first.data, rated_w: 777 };
  await page.goto(`${base}/load-shedder-admin?config_entry=${entryId}&page=import`);
  await page.locator(IMPORT).waitFor({ timeout: 30000 });
  await chooseFile(page, jsonFile("changed.json", changed));
  await page.locator(`${IMPORT} ls-button[variant=danger-outlined]`).waitFor({ timeout: 30000 });
  const preview = await pageText(page);
  check("import: a changed rated power lists the load under Changed", /\bChanged\b/.test(preview) && preview.includes(first.data.name), preview.slice(0, 300));
  await page.locator(`${IMPORT} ls-button[variant=danger-outlined]`).click();
  await page.locator(`${IMPORT} ls-button[variant=danger]`).click();
  await page.locator(`${ADMIN} ls-admin-overview`).waitFor({ timeout: 60000 });
  let saved;
  for (let i = 0; i < 30; i++) {
    saved = (await callWS({ type: "load_shedder/admin/config/get", entry_id: entryId })).loads?.[first.subentry_id];
    if (saved?.rated_w === 777) break;
    await sleep(1000);
  }
  check("import: the server now stores the imported rated power", saved?.rated_w === 777, `rated_w=${saved?.rated_w}`);
  await sleep(2000);
  await page.locator(`${ADMIN} ls-admin-nav button[data-section="loads"]`).first().click();
  const loadRow = page.locator(`${ADMIN} ls-admin-settings [data-section=loads] [data-row="${first.subentry_id}"] button.ls-lrow-main`).first();
  await loadRow.waitFor({ timeout: 30000 });
  await loadRow.click();
  await page.locator(`${ADMIN} ls-admin-item-header[data-item="${first.subentry_id}"]`).waitFor({ timeout: 30000 });
  await sleep(1000);
  const shown = await page.locator(`${ADMIN} ls-admin-item-editor`).getByLabel("Rated power", { exact: true }).first().inputValue().catch(() => "");
  check("import: the panel shows the imported rated power (no stale working copy)", /777/.test(shown) || shown.replace(",", ".") === "0.777", `shown=${shown}`);
  await snap(page, "import-loaded");

  // Put the site back: import the original export again and check the stored rated power is the original one.
  await page.goto(`${base}/load-shedder-admin?config_entry=${entryId}&page=import`);
  await page.locator(IMPORT).waitFor({ timeout: 30000 });
  await chooseFile(page, jsonFile("original.json", exported));
  await page.locator(`${IMPORT} ls-button[variant=danger-outlined]`).waitFor({ timeout: 30000 });
  await page.locator(`${IMPORT} ls-button[variant=danger-outlined]`).click();
  await page.locator(`${IMPORT} ls-button[variant=danger]`).click();
  await page.locator(`${ADMIN} ls-admin-overview`).waitFor({ timeout: 60000 });
  let back;
  for (let i = 0; i < 30; i++) {
    back = (await callWS({ type: "load_shedder/admin/config/get", entry_id: entryId })).loads?.[first.subentry_id];
    if (back?.rated_w === originalRated) break;
    await sleep(1000);
  }
  check("import: importing the original export again restores the rated power", back?.rated_w === originalRated, `rated_w=${back?.rated_w} expected=${originalRated}`);
}
