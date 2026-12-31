/** Events the household components raise; they only describe intent, the host decides what to call. */

export interface SelectOptionDetail {
  entityId: string;
  option: string;
}
export interface SwitchToggleDetail {
  entityId: string;
  on: boolean;
}
export interface GeneratorRequestDetail {
  deviceId: string;
  kind: "start" | "stop";
}

export function fire<T>(from: HTMLElement, name: string, detail: T): void {
  from.dispatchEvent(new CustomEvent<T>(name, { detail, bubbles: true, composed: true }));
}

/** Define a custom element once (safe under HMR and repeated test imports). */
export function define(tag: string, ctor: CustomElementConstructor): void {
  if (!customElements.get(tag)) customElements.define(tag, ctor);
}
