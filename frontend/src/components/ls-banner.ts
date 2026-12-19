import { LitElement, html, nothing } from "lit";
import { renderIcon } from "../lib/ha-elements";
import { sharedStyles } from "../lib/styles";
import { define } from "./events";

/** A status message with an icon; the kind never relies on colour alone. */
export class LsBanner extends LitElement {
  static override properties = {
    kind: { type: String },
    text: { type: String },
  };
  static override styles = sharedStyles;

  declare kind: "info" | "warning";
  declare text: string;

  constructor() {
    super();
    this.kind = "info";
    this.text = "";
  }

  protected override render() {
    if (this.text === "") return nothing;
    const icon = this.kind === "warning" ? "mdi:alert-circle-outline" : "mdi:information-outline";
    return html`<div class="ls-banner" role="status">
      ${renderIcon(icon)}<span class="ls-grow">${this.text}</span>
    </div>`;
  }
}
define("ls-banner", LsBanner);
