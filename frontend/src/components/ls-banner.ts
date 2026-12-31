import { LitElement, css, html, nothing } from "lit";
import { define, fire } from "./events";
import "./ls-alert";

/** A status message; kept as a thin wrapper over `ls-alert` for the panels that still use it. */
export class LsBanner extends LitElement {
  static override properties = {
    kind: { type: String },
    text: { type: String },
    actionLabel: { type: String },
  };

  static override styles = css`
    :host {
      display: block;
    }
  `;

  declare kind: "info" | "warning";
  declare text: string;
  /** Label of the optional action button; it raises `ls-banner-action`. Empty: no button. */
  declare actionLabel: string;

  constructor() {
    super();
    this.kind = "info";
    this.text = "";
    this.actionLabel = "";
  }

  protected override render() {
    if (this.text === "") return nothing;
    return html`<ls-alert
      .tone=${this.kind === "warning" ? "warning" : "info"}
      .text=${this.text}
      .actionLabel=${this.actionLabel}
      @ls-alert-action=${(event: Event) => {
        event.stopPropagation();
        fire(this, "ls-banner-action", undefined);
      }}
    ></ls-alert>`;
  }
}
define("ls-banner", LsBanner);
