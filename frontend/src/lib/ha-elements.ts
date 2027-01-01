/** Home Assistant element adapter: use HA's own elements when present, plain fallbacks otherwise. */

import { html, type TemplateResult } from "lit";

/** Symbols that show as plain text unless followed by U+FE0F get it, so every glyph looks the same everywhere. */
const GLYPHS: Record<string, string> = {
  "power-plug": "🔌",
  "power-plug-off": "⊘",
  "power-plug-off-outline": "⭘",
  battery: "🔋",
  "transmission-tower": "⌁",
  flash: "⚡️",
  "solar-power": "☀️",
  "generator-stationary": "⚙️",
  "clock-outline": "🕒",
  lock: "🔒",
  "help-circle": "❓",
  "alert-circle-outline": "⚠️",
  "information-outline": "ℹ️",
  pause: "⏸️",
  play: "▶️",
  "check-circle": "✔️",
  "close-circle": "✖️",
  "format-list-numbered": "☰",
  engine: "⚙️",
  "battery-alert": "🪫",
  history: "🕒",
  "filter-off-outline": "⊘",
  menu: "☰",
  "dots-vertical": "⋮",
  "arrow-left": "←",
  "chevron-right": "›",
};

const UNKNOWN_GLYPH = "•";

/** Decorative icon: `<ha-icon>` when Home Assistant defines it, else a glyph (never empty). */
export function renderIcon(icon: string): TemplateResult {
  if (customElements.get("ha-icon") !== undefined) {
    const name = icon.trim() === "" ? "mdi:help-circle" : icon;
    return html`<ha-icon class="ls-icon" icon=${name} aria-hidden="true"></ha-icon>`;
  }
  const glyph = GLYPHS[icon.replace(/^mdi:/, "")] ?? UNKNOWN_GLYPH;
  return html`<span class="ls-icon" aria-hidden="true">${glyph}</span>`;
}

/** True when Home Assistant's `ha-card` is defined; components fall back to a styled div. */
export function haCardAvailable(): boolean {
  return customElements.get("ha-card") !== undefined;
}

/** Go to another Home Assistant page without reloading: push the path and tell the router, as HA's own `navigate` does. */
export function navigate(path: string): void {
  window.history.pushState(null, "", path);
  window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
}
