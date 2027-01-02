// The active supply's limit on the real instance: the Overview's Power now card measures the load against the size of
// the limit that applies ("of the grid's …") with a mark line, and the household panel's Load shedding card draws the
// same bar with a mark. Read-only. A battery without a limit (frame A6) needs the house to run on the battery, which
// the scratch setup's input numbers do not reach, so it is covered by the mock harness and the unit tests instead.
const ADMIN = "load-shedder-admin-panel";

// Finds `selector` through open shadow roots and reads its text, its meter and its legend.
const deep = (page, selector) =>
  page.evaluate(
    ({ selector }) => {
      const find = (root, sel) => {
        const hit = root.querySelector(sel);
        if (hit) return hit;
        for (const e of root.querySelectorAll("*")) {
          if (e.shadowRoot) {
            const inner = find(e.shadowRoot, sel);
            if (inner) return inner;
          }
        }
        return null;
      };
      const host = find(document, selector);
      if (!host) return null;
      const meter = find(host.shadowRoot ?? host, "ls-meter");
      const sr = host.shadowRoot ?? host;
      const mark = meter?.shadowRoot?.querySelector(".track > .mark") ?? null;
      return {
        text: sr.textContent.replace(/\s+/g, " ").trim(),
        meter: meter !== null,
        value: meter?.value ?? null,
        markAt: meter?.markAt ?? null,
        label: meter?.label ?? null,
        markDrawn: mark !== null,
        legend: sr.querySelector(".legend")?.textContent.trim() ?? null,
      };
    },
    { selector }
  );

export async function powerNowFlow({ page, check, snap, sleep, entryId, base }) {
  await page.goto(`${base}/load-shedder-admin?config_entry=${entryId}&section=overview`);
  await page.locator(`${ADMIN} ls-admin-overview`).waitFor({ timeout: 30000 });
  let card = null;
  for (let i = 0; i < 30; i++) {
    card = await deep(page, "ls-admin-power-card");
    if (card?.meter) break;
    await sleep(1000);
  }
  await snap(page, "power-now-overview");
  check("power now: the Overview's card draws a meter", card?.meter === true, JSON.stringify(card));
  check(
    "power now: the card reads \"of the grid's/generator's/inverter's …\"",
    /of the (grid|generator|inverter)'s \S+/.test(card?.label ?? ""),
    `label=${card?.label}`
  );
  check(
    "power now: the legend names where switching off starts, or that the limit is passed",
    /Switches devices off from \S+|Over the limit · switches devices off from \S+/.test(card?.legend ?? ""),
    `legend=${card?.legend}`
  );
  check("power now: the meter carries a mark", typeof card?.markAt === "number" && card.markAt > 0 && card.markAt < 100, `markAt=${card?.markAt}`);

  check("power now: the meter draws its mark", card?.markDrawn === true, `markDrawn=${card?.markDrawn}`);

  await page.goto(`${base}/load-shedder`);
  let hh = null;
  for (let i = 0; i < 30; i++) {
    hh = await deep(page, "ls-shedding-card");
    if (hh?.meter) break;
    await sleep(1000);
  }
  await snap(page, "power-now-household");
  check("power now: the household panel draws the bar", hh?.meter === true, JSON.stringify(hh));
  check("power now: the household bar reads \"% of the limit\"", /^\d+ % of the limit$/.test(hh?.label ?? ""), `label=${hh?.label}`);
  check("power now: the household bar carries the same mark", typeof hh?.markAt === "number" && hh.markAt === card?.markAt, `hh=${hh?.markAt} admin=${card?.markAt}`);
  check("power now: the household meter draws its mark", hh?.markDrawn === true, `markDrawn=${hh?.markDrawn}`);
  // The same percentage in both panels (the server decides; neither panel converts it).
  const adminPct = card?.value;
  check("power now: both panels show the same percentage", adminPct === hh?.value, `admin=${adminPct} household=${hh?.value}`);
}
