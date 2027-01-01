/** The admin panel's place in the page address: `?config_entry=…&section=…&item=…`. */

export type AdminSection = "overview" | "sources" | "tiers" | "loads" | "activity" | "options";

export interface AdminRoute {
  section: AdminSection | undefined;
  item: string | undefined;
}

export const ADMIN_SECTIONS: readonly AdminSection[] = ["overview", "sources", "tiers", "loads", "activity", "options"];

/** The translation key of each section's title. */
export const SECTION_TITLE_KEYS: Record<AdminSection, string> = {
  overview: "admin.nav.overview",
  sources: "admin.settings.section.sources",
  tiers: "admin.settings.section.tiers",
  loads: "admin.settings.section.loads",
  activity: "admin.nav.activity",
  options: "admin.settings.section.options",
};

/** The sections whose page is the site's configuration editor. */
export function isEditorSection(section: AdminSection | undefined): boolean {
  return section === "sources" || section === "tiers" || section === "loads" || section === "options";
}

/** The route a query string names; an unknown or empty section is `undefined`. */
export function readRoute(search: string): AdminRoute {
  const params = new URLSearchParams(search);
  const section = params.get("section");
  const item = params.get("item");
  return {
    section: ADMIN_SECTIONS.find((s) => s === section),
    item: item === null || item === "" ? undefined : item,
  };
}

/** The query string (with its `?`, or empty) for a route; other parameters, `config_entry` included, stay. */
export function routeSearch(search: string, route: AdminRoute): string {
  const params = new URLSearchParams(search);
  for (const [key, value] of [
    ["section", route.section],
    ["item", route.item],
  ] as const) {
    if (value === undefined || value === "") params.delete(key);
    else params.set(key, value);
  }
  const text = params.toString();
  return text === "" ? "" : `?${text}`;
}
