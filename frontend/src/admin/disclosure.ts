import { css, html, type TemplateResult } from "lit";

/**
 * The ▸ / ▾ marker of a disclosure. A closed one points to the reading direction's end, so it is mirrored in RTL.
 * Every admin disclosure draws it through here and adds `disclosureStyles`.
 */
export function disclosureMarker(open: boolean): TemplateResult {
  return html`<span class="ls-marker" aria-hidden="true" ?data-closed=${!open}>${open ? "▾" : "▸"}</span>`;
}

export const disclosureStyles = css`
  .ls-marker {
    display: inline-block;
  }
  .ls-marker[data-closed]:dir(rtl) {
    transform: scaleX(-1);
  }
`;
