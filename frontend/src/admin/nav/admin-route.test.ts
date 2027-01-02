import { describe, expect, it } from "vitest";
import { siteConfig } from "../settings/config.test-util";
import { startDraft } from "../settings/working-copy";
import { readRoute, routeSearch, sectionOf } from "./admin-route";

describe("admin route", () => {
  it("reads a known section and item", () => {
    expect(readRoute("?config_entry=e1&section=loads&item=l1")).toEqual({ section: "loads", item: "l1" });
    expect(readRoute("")).toEqual({ section: undefined, item: undefined });
  });

  it("a Configure link (config_entry only) has no section, which the panel shows as the Overview", () => {
    expect(readRoute("?config_entry=abc")).toEqual({ section: undefined, item: undefined });
  });

  it("unknown section is undefined", () => {
    expect(readRoute("?section=bogus&item=x")).toEqual({ section: undefined, item: "x" });
    expect(readRoute("?section=")).toEqual({ section: undefined, item: undefined });
  });

  it("routeSearch keeps config_entry and drops empty params", () => {
    expect(routeSearch("?config_entry=e1&other=1&section=tiers", { section: "loads", item: undefined })).toBe(
      "?config_entry=e1&other=1&section=loads"
    );
    expect(routeSearch("?config_entry=e1&section=loads&item=l1", { section: undefined, item: undefined })).toBe(
      "?config_entry=e1"
    );
    expect(routeSearch("", { section: undefined, item: undefined })).toBe("");
    expect(routeSearch("?section=sources", { section: "sources", item: "" })).toBe("?section=sources");
  });

  it("add=source reads and writes", () => {
    expect(readRoute("?config_entry=e1&section=sources&add=source")).toEqual({
      section: "sources",
      item: undefined,
      add: "source",
    });
    expect(readRoute("?section=sources&add=bogus").add).toBeUndefined();
    expect(
      routeSearch("?config_entry=e1&section=sources", { section: "sources", item: undefined, add: "source" })
    ).toBe("?config_entry=e1&section=sources&add=source");
    expect(routeSearch("?config_entry=e1&section=sources&add=source", { section: "sources", item: "s1" })).toBe(
      "?config_entry=e1&section=sources&item=s1"
    );
  });

  it("sectionOf names the section of an item", () => {
    const draft = startDraft(siteConfig());
    expect(sectionOf(draft, "grid")).toBe("sources");
    expect(sectionOf(draft, "g1")).toBe("sources");
    expect(sectionOf(draft, "t1")).toBe("tiers");
    expect(sectionOf(draft, "l1")).toBe("loads");
    expect(sectionOf(draft, "options")).toBe("options");
    expect(sectionOf(draft, "nope")).toBeUndefined();
  });

  it("reads and writes the Import page", () => {
    expect(readRoute("?config_entry=e1&page=import")).toEqual({ section: undefined, item: undefined, page: "import" });
    expect(readRoute("?page=other").page).toBeUndefined();
    expect(routeSearch("?config_entry=e1", { section: undefined, item: undefined, page: "import" })).toBe(
      "?config_entry=e1&page=import"
    );
    expect(routeSearch("?config_entry=e1&page=import", { section: "overview", item: undefined })).toBe(
      "?config_entry=e1&section=overview"
    );
  });
});

