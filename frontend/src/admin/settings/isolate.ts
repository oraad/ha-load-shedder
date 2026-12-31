/** First strong isolate and pop directional isolate: keep a user-chosen name from reordering the text around it. */
export const FSI = "⁨";
export const PDI = "⁩";

/** `name` wrapped in an isolate, for plain-text and attribute strings. */
export const isolate = (name: string): string => `${FSI}${name}${PDI}`;

/** The names, each isolated, joined with a comma. */
export const isolateAll = (names: string[]): string => names.map(isolate).join(", ");
