import { html, render } from "lit";
import { describe, expect, it } from "vitest";

describe("toolchain", () => {
  it("renders a lit template in happy-dom", () => {
    const host = document.createElement("div");
    render(html`<p>${"hello"}</p>`, host);
    expect(host.querySelector("p")?.textContent).toBe("hello");
  });
});
