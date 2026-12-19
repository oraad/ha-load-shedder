import { render } from "lit";
import { afterEach, describe, expect, it } from "vitest";
import { haCardAvailable, renderIcon } from "./ha-elements";
import { sharedStyles } from "./styles";

const STATES = ["on", "shed", "restoring", "override", "locked_out", "unmanaged", "undetermined", "unavailable"];
const css = sharedStyles.cssText;

function host(icon: string): HTMLElement {
  const el = document.createElement("div");
  render(renderIcon(icon), el);
  return el;
}

describe("renderIcon", () => {
  afterEach(() => {
    // happy-dom cannot undefine; tests that define ha-icon run last in this block.
  });
  it("falls back to a glyph when ha-icon is not defined", () => {
    const el = host("mdi:power-plug");
    expect(el.querySelector("ha-icon")).toBeNull();
    const span = el.querySelector("span.ls-icon");
    expect(span?.getAttribute("aria-hidden")).toBe("true");
    expect(span?.textContent?.trim()).not.toBe("");
  });
  it("has a glyph for every icon the components use", () => {
    for (const name of [
      "power-plug",
      "power-plug-off",
      "battery",
      "transmission-tower",
      "flash",
      "solar-power",
      "generator-stationary",
      "clock-outline",
      "lock",
      "help-circle",
      "alert-circle-outline",
      "information-outline",
      "pause",
      "play",
      "check-circle",
      "close-circle",
    ]) {
      expect(host(`mdi:${name}`).textContent?.trim(), name).not.toBe("");
      expect(host(`mdi:${name}`).textContent?.trim(), name).not.toBe("•");
    }
  });
  it("uses a bullet for an unknown icon, never empty", () => {
    expect(host("mdi:no-such-thing").textContent?.trim()).toBe("•");
    expect(host("").textContent?.trim()).toBe("•");
  });
  it("uses ha-icon when it is defined", () => {
    customElements.define("ha-icon", class extends HTMLElement {});
    const el = host("mdi:flash");
    const icon = el.querySelector("ha-icon");
    expect(icon?.getAttribute("icon")).toBe("mdi:flash");
    expect(icon?.getAttribute("aria-hidden")).toBe("true");
    expect(el.querySelector("span.ls-icon")).toBeNull();
  });
  it("maps an empty icon name to mdi:help-circle when ha-icon is defined", () => {
    expect(host("").querySelector("ha-icon")?.getAttribute("icon")).toBe("mdi:help-circle");
    expect(host("   ").querySelector("ha-icon")?.getAttribute("icon")).toBe("mdi:help-circle");
  });
});

describe("haCardAvailable", () => {
  it("follows the ha-card custom element", () => {
    expect(haCardAvailable()).toBe(false);
    customElements.define("ha-card", class extends HTMLElement {});
    expect(haCardAvailable()).toBe(true);
  });
});

describe("sharedStyles", () => {
  it("uses logical properties only", () => {
    const withoutVars = css.replace(/--[\w-]+/g, "");
    expect(withoutVars).not.toMatch(/(?<![\w-])(left|right)\s*:/);
    expect(withoutVars).not.toMatch(/margin-(left|right)/);
    expect(withoutVars).not.toMatch(/padding-(left|right)/);
    expect(withoutVars).not.toMatch(/border-(left|right)/);
    expect(withoutVars).not.toMatch(/text-align\s*:\s*(left|right)/);
    expect(withoutVars).not.toMatch(/float\s*:/);
    expect(withoutVars).not.toMatch(/(?<![\w-])(width|height)\s*:/);
  });
  it("sets 48 px touch targets", () => {
    expect(css).toContain("min-block-size: 48px");
    expect(css).toContain("min-inline-size: 48px");
  });
  it("goes to one column in a container under 420 px", () => {
    expect(css).toContain("container-type: inline-size");
    expect(css).toMatch(/@container[^{]*max-width:\s*419\.98px|@container[^{]*max-width:\s*420px/);
  });
  it("wraps long text", () => {
    expect(css).toContain("overflow-wrap: anywhere");
    expect(css).toContain("min-inline-size: 0");
    expect(css).toContain("flex-wrap: wrap");
  });
  it("styles focus, pressed buttons and banners", () => {
    expect(css).toContain(":focus-visible");
    expect(css).toContain('[aria-pressed="true"]');
    expect(css).toContain("--divider-color");
    expect(css).toContain(".ls-banner");
  });
  it.each(STATES)("has a state class pairing colour and icon for %s", (state) => {
    expect(css).toContain(`.ls-state-${state}`);
    expect(css).toMatch(new RegExp(`\\.ls-state-${state}[^{]*\\{[^}]*--ls-state-color`));
  });
  it("maps --ls custom properties to HA theme variables with fallbacks", () => {
    for (const v of ["--primary-text-color", "--secondary-text-color", "--divider-color", "--primary-color"]) {
      expect(css).toMatch(new RegExp(`--ls-[\\w-]+:\\s*var\\(${v},`));
    }
  });
});
