// The range-error wording on the real instance: a breaker size of 0 on the Grid and a maximum output of 0 on the battery
// each read the limits under the box, in the language and the unit the box shows. Nothing is saved: the edits are
// discarded. Runs once per language (`lang` is `en` or `ar`), after the 3b-1 flows created the battery.
import { openByName } from "./sources-scenario.mjs";

const ADMIN = "load-shedder-admin-panel";
const SETTINGS = `${ADMIN} ls-admin-settings`;

// `{min} … {max}` in the language's own digits, as the box shows a number.
const WORDS = {
  en: { between: /^Enter a value from (\S+) to (\S+)\s(\S+)\.$/ },
  ar: { between: /^أدخل قيمة من (\S+) إلى (\S+)\s(\S+)\.$/ },
};
const DIGITS = { en: (s) => s, ar: (s) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/٫/g, ".") };

async function discard(page, sleep) {
  await page.locator(`${ADMIN} ls-admin-change-bar`).getByRole("button", { name: /^(Discard|تجاهل|إلغاء)/ }).first().click();
  await page.locator(`${ADMIN} ls-admin-confirm button.ls-primary`).first().click();
  await sleep(1000);
}

async function tryField(page, { field, value, unit, min, max, lang, label, check, snap, sleep }) {
  const box = page.locator(`${SETTINGS} ls-admin-item-editor [data-field="${field}"] input`).first();
  await box.waitFor({ timeout: 30000 });
  await box.fill(value);
  await box.blur();
  const note = page.locator(`${SETTINGS} ls-admin-item-editor [data-field="${field}"] .ls-error, ${SETTINGS} ls-admin-item-editor [data-field="${field}"] [role=alert]`);
  let text = "";
  for (let i = 0; i < 40 && text === ""; i++) {
    await sleep(500);
    text = (await note.first().innerText().catch(() => "")).replace(/^\s*⚠\s*/, "").trim();
  }
  const m = WORDS[lang].between.exec(text);
  const got = m === null ? null : [DIGITS[lang](m[1]), DIGITS[lang](m[2]), m[3]];
  check(
    `range errors [${lang}]: ${label} names its limits (${min} to ${max} ${unit})`,
    got !== null && Number(got[0]) === min && Number(got[1]) === max && got[2] === unit,
    `text=${JSON.stringify(text)}`
  );
  await snap(page, `range-errors-${lang}-${label.replace(/\W+/g, "-")}`);
  await discard(page, sleep);
  check(
    `range errors [${lang}]: ${label}: Discard leaves no change bar`,
    (await page.locator(`${ADMIN} ls-admin-change-bar`).count()) === 0
  );
}

export async function rangeErrorsFlow({ page, lang, check, snap, sleep }) {
  await openByName(page, "Grid", sleep);
  await tryField(page, { field: "cap.max_current_a", value: "0", unit: "A", min: 0.1, max: 10000, lang, label: "Grid breaker size", check, snap, sleep });
  await page.locator(`${ADMIN} ls-admin-item-header .back`).first().click();
  await openByName(page, "Battery", sleep);
  await tryField(page, { field: "battery.inverter_limit_w", value: "0", unit: "kW", min: 0.001, max: 10000, lang, label: "Battery maximum output", check, snap, sleep });
}
