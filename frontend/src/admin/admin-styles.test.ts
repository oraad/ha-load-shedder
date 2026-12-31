import { describe, expect, it } from "vitest";
import { physicalDeclarations } from "../lib/css-guard.test-util";
import { adminStyles } from "./admin-styles";

const css = adminStyles.map((s) => s.cssText).join("\n");

/** The declarations of the first rule whose selector is exactly `selector`. */
function rule(selector: string): string {
  const match = new RegExp(`(?:^|\\})\\s*${selector}\\s*\\{([^}]*)\\}`).exec(css);
  return match?.[1] ?? "";
}

describe("admin styles", () => {
  it("make a link a 48 px target in both directions", () => {
    const a = rule("a");
    expect(a).toMatch(/min-block-size:\s*48px/);
    expect(a).toMatch(/min-inline-size:\s*48px/);
    expect(a).toMatch(/display:\s*inline-flex/);
    expect(a).toMatch(/align-items:\s*center/);
  });

  it("make a select a 48 px target", () => {
    expect(rule("select")).toMatch(/min-block-size:\s*48px/);
  });

  it("use logical properties only", () => {
    expect(physicalDeclarations(css)).toEqual([]);
  });
});
