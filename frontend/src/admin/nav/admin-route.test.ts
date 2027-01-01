import { describe, expect, it } from "vitest";
import { readRoute, routeSearch } from "./admin-route";

describe("admin route", () => {
  it("reads a known section and item", () => {
    expect(readRoute("?config_entry=e1&section=loads&item=l1")).toEqual({ section: "loads", item: "l1" });
    expect(readRoute("")).toEqual({ section: undefined, item: undefined });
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
});
