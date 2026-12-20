/** A guard for the "logical properties only" rule: lists every physical declaration found in a piece of CSS. */

const PHYSICAL_SIDE = [
  /^(margin|padding)-(left|right)$/,
  /^border-(left|right)(-.+)?$/,
  /^(border-(top|bottom)-(left|right)-radius)$/,
  /^(left|right|float|width|height)$/,
];
const FOUR_SIDED = new Set(["margin", "padding", "border-width", "border-style", "border-color", "inset"]);

/** Split a CSS value on whitespace outside parentheses. */
function tokens(value: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let current = "";
  for (const char of value.trim()) {
    if (char === "(") depth += 1;
    if (char === ")") depth -= 1;
    if (/\s/.test(char) && depth === 0) {
      if (current !== "") out.push(current);
      current = "";
    } else current += char;
  }
  if (current !== "") out.push(current);
  return out;
}

/** The physical declarations in `css`, as `property: value` strings; empty when the CSS is direction-neutral. */
export function physicalDeclarations(css: string): string[] {
  const found: string[] = [];
  for (const match of css.matchAll(/(?<![\w-])([a-z-]+)\s*:\s*([^;{}]+)/g)) {
    const property = match[1]!;
    const value = match[2]!.trim();
    if (property.startsWith("--")) continue;
    if (PHYSICAL_SIDE.some((rule) => rule.test(property))) found.push(`${property}: ${value}`);
    else if (property === "text-align" && /^(left|right)$/.test(value)) found.push(`${property}: ${value}`);
    else if (FOUR_SIDED.has(property)) {
      const parts = tokens(value);
      if (parts.length === 4 && parts[1] !== parts[3]) found.push(`${property}: ${value}`);
    }
  }
  return found;
}
