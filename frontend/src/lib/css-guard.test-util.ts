/** A guard for the "logical properties only" rule: lists every physical declaration found in a piece of CSS. */

const PHYSICAL_SIDE = [
  // Any property named for a physical side: margin-left, scroll-padding-right, border-left-color, border-top-left-radius…
  /(^|-)(left|right)(-|$)/,
  /^(float|width|height)$/,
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

/** Whether a border-radius value rounds the two start corners and the two end corners alike (so RTL cannot change it). */
function radiusIsSymmetric(value: string): boolean {
  return value.split("/").every((half) => {
    const parts = tokens(half);
    if (parts.length < 1 || parts.length > 4) return false;
    // Expand to the four corners in the CSS order: top-left, top-right, bottom-right, bottom-left.
    const [a, b = a, c = a, d = b] = parts;
    return a === b && c === d;
  });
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
    else if (property === "border-radius") {
      if (!radiusIsSymmetric(value)) found.push(`${property}: ${value}`);
    } else if (FOUR_SIDED.has(property)) {
      const parts = tokens(value);
      if (parts.length === 4 && parts[1] !== parts[3]) found.push(`${property}: ${value}`);
    }
  }
  return found;
}
