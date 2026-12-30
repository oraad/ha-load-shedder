import { render } from "lit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LoadShedderHouseholdCard } from "../card/load-shedder-household-card";
import { LoadShedderHouseholdPanel } from "../panel/load-shedder-household-panel";
import { physicalDeclarations } from "./css-guard.test-util";
import { haCardAvailable, navigate, renderIcon } from "./ha-elements";
import { sharedStyles } from "./styles";

const STATES = ["on", "shed", "restoring", "override", "locked_out", "unmanaged", "undetermined", "unavailable"];
const css = sharedStyles.cssText;
const ICONS = [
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
];
/** Symbols that show as plain text unless followed by the emoji presentation selector (U+FE0F). */
const TEXT_DEFAULT = /^[\u2139\u23F8\u25B6\u2600\u2699\u26A0\u2714\u2716]/u;

/** Make `customElements.get` report only the given names as defined; undone by restoreAllMocks. */
function defined(...names: string[]): void {
  const original = customElements.get.bind(customElements);
  vi.spyOn(customElements, "get").mockImplementation((name: string) =>
    names.includes(name) ? (class extends HTMLElement {} as CustomElementConstructor) : original(name)
  );
}

function host(icon: string): HTMLElement {
  const el = document.createElement("div");
  render(renderIcon(icon), el);
  return el;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("renderIcon", () => {
  it("falls back to a glyph when ha-icon is not defined", () => {
    const el = host("mdi:power-plug");
    expect(el.querySelector("ha-icon")).toBeNull();
    const span = el.querySelector("span.ls-icon");
    expect(span?.getAttribute("aria-hidden")).toBe("true");
    expect(span?.textContent?.trim()).not.toBe("");
  });
  it("has a glyph for every icon the components use", () => {
    for (const name of ICONS) {
      expect(host(`mdi:${name}`).textContent?.trim(), name).not.toBe("");
      expect(host(`mdi:${name}`).textContent?.trim(), name).not.toBe("•");
    }
  });
  it("gives every icon its own glyph", () => {
    const glyphs = ICONS.map((name) => host(`mdi:${name}`).textContent!.trim());
    expect(new Set(glyphs).size).toBe(ICONS.length);
  });
  it("adds the emoji presentation selector where a text symbol needs it", () => {
    for (const name of ICONS) {
      const glyph = host(`mdi:${name}`).textContent!.trim();
      if (TEXT_DEFAULT.test(glyph)) expect(glyph, name).toMatch(/\uFE0F$/u);
    }
  });
  it("uses no odd glyphs for the grid and for power off", () => {
    expect(host("mdi:transmission-tower").textContent).not.toContain("\u{1F5FC}");
    expect(host("mdi:power-plug-off").textContent).not.toContain("\u26D4");
  });
  it("uses a bullet for an unknown icon, never empty", () => {
    expect(host("mdi:no-such-thing").textContent?.trim()).toBe("•");
    expect(host("").textContent?.trim()).toBe("•");
  });
  it("uses ha-icon when it is defined", () => {
    defined("ha-icon");
    const el = host("mdi:flash");
    const icon = el.querySelector("ha-icon");
    expect(icon?.getAttribute("icon")).toBe("mdi:flash");
    expect(icon?.getAttribute("aria-hidden")).toBe("true");
    expect(el.querySelector("span.ls-icon")).toBeNull();
  });
  it("maps an empty icon name to mdi:help-circle when ha-icon is defined", () => {
    defined("ha-icon");
    expect(host("").querySelector("ha-icon")?.getAttribute("icon")).toBe("mdi:help-circle");
    expect(host("   ").querySelector("ha-icon")?.getAttribute("icon")).toBe("mdi:help-circle");
  });
});

describe("haCardAvailable", () => {
  it("follows the ha-card custom element", () => {
    expect(haCardAvailable()).toBe(false);
    defined("ha-card");
    expect(haCardAvailable()).toBe(true);
  });
  it("does not leak a definition into the next test", () => {
    expect(haCardAvailable()).toBe(false);
    expect(customElements.get("ha-icon")).toBeUndefined();
  });
});

describe("the logical-property guard", () => {
  it("accepts direction-neutral CSS", () => {
    expect(
      physicalDeclarations(
        "a { margin: 0 8px; padding: 1px 2px 3px 2px; padding-inline: 4px; border-start-start-radius: 4px; --x-left: 1px; text-align: start }"
      )
    ).toEqual([]);
  });
  it.each([
    "margin: 1px 2px 3px 4px",
    "padding: 0 var(--a, 1px 2px) 0 8px",
    "border-width: 1px 2px 3px 4px",
    "margin-left: 4px",
    "padding-right: 4px",
    "border-left: 1px solid red",
    "border-top-left-radius: 4px",
    "border-bottom-right-radius: 4px",
    "left: 0",
    "text-align: right",
    "float: left",
    "scroll-margin-left: 4px",
    "scroll-margin-right: 4px",
    "scroll-padding-left: 4px",
    "scroll-padding-right: 4px",
    "border-radius: 4px 0 0 4px",
    "border-radius: 0 8px",
    "border-radius: 1px 1px 2px 3px",
    "border-radius: 4px 4px 0 0 / 1px 2px",
    "border-left-color: red",
    "width: 10px",
  ])("flags %s", (declaration) => {
    expect(physicalDeclarations(`a { ${declaration} }`)).toEqual([declaration]);
  });
  it.each(["border-radius: 4px", "border-radius: 4px 4px", "border-radius: 4px 4px 0 0", "border-radius: var(--r)"])(
    "accepts the symmetric %s",
    (declaration) => {
      expect(physicalDeclarations(`a { ${declaration} }`)).toEqual([]);
    }
  );
  it("does not flag a custom property named like a physical one", () => {
    expect(physicalDeclarations("a { --margin-left: 1px; color: var(--left, red) }")).toEqual([]);
  });
});

describe("sharedStyles", () => {
  it("uses logical properties only", () => {
    expect(physicalDeclarations(css)).toEqual([]);
  });
  it.each([
    ["the card", LoadShedderHouseholdCard],
    ["the panel", LoadShedderHouseholdPanel],
  ])("uses logical properties only in %s styles", (_name, ctor) => {
    const styles = [ctor.styles].flat(Infinity) as Array<{ cssText: string }>;
    expect(physicalDeclarations(styles.map((entry) => entry.cssText).join("\n"))).toEqual([]);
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
  it("does not fade the requested primary button and tells pressed from primary", () => {
    const rule = (selector: string) =>
      css.match(new RegExp(`${selector.replace(/[[\]"]/g, "\\$&")}\\s*\\{([^}]*)\\}`))?.[1] ?? "";
    expect(rule('button[aria-disabled="true"]')).not.toContain("opacity");
    expect(rule('button[aria-disabled="true"]')).toContain("dashed");
    const pressed = rule('button[aria-pressed="true"]');
    expect(pressed).toContain("inset");
    expect(pressed).not.toMatch(/background:\s*var\(--ls-accent\)/);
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

describe("navigate", () => {
  it("pushes the path and fires location-changed on window", () => {
    const seen = vi.fn();
    window.addEventListener("location-changed", seen);
    navigate("/config/integrations/integration/load_shedder");
    window.removeEventListener("location-changed", seen);
    expect(window.location.pathname).toBe("/config/integrations/integration/load_shedder");
    expect(seen).toHaveBeenCalledTimes(1);
    expect((seen.mock.calls[0]![0] as CustomEvent).detail).toEqual({ replace: false });
    window.history.replaceState(null, "", "/");
  });
});
