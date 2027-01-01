/** The text a user reads from an element: its shadow tree and the shadow trees of the elements inside it. */
export function deepText(root: Element | ShadowRoot): string {
  const parts: string[] = [];
  const walk = (node: Node): void => {
    if (node.nodeType === Node.TEXT_NODE) parts.push(node.textContent ?? "");
    const shadow = (node as Element).shadowRoot;
    if (shadow) for (const child of shadow.childNodes) walk(child);
    for (const child of node.childNodes) walk(child);
  };
  for (const child of "shadowRoot" in root && root.shadowRoot ? root.shadowRoot.childNodes : root.childNodes) {
    walk(child);
  }
  return parts.join(" ").replace(/\s+/g, " ");
}
