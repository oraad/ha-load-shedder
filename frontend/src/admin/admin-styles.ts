import { css } from "lit";
import { sharedStyles } from "../lib/styles";

/** Shared styles plus the list and section rules the admin components have in common. */
export const adminStyles = [
  sharedStyles,
  css`
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    h3,
    h4 {
      margin-block: 8px 4px;
      margin-inline: 0;
    }
    .ls-section {
      margin-block-end: 16px;
    }
    .ls-item {
      border-block-end: 1px solid var(--ls-divider);
      padding-block: 4px;
    }
    .ls-item:last-child {
      border-block-end: none;
    }
    .ls-result-blocks {
      font-weight: 700;
    }
    a {
      display: inline-flex;
      align-items: center;
      box-sizing: border-box;
      min-block-size: 48px;
      min-inline-size: 48px;
      padding-inline: 8px;
    }
    select {
      box-sizing: border-box;
      min-block-size: 48px;
      padding-inline: 8px;
      font: inherit;
      color: var(--ls-text);
      background: var(--ls-surface);
      border: 1px solid var(--ls-divider);
      border-radius: var(--ls-radius);
    }
  `,
];
