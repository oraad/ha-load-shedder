/** What the household card and panel share: service calls with error capture, site selection, a ticking clock. */

import type { ReactiveController, ReactiveControllerHost } from "lit";
import type { GeneratorRequestDetail, SelectOptionDetail, SwitchToggleDetail } from "../components/events";
import type { SiteView } from "./hass-model";
import type { HomeAssistant } from "../types/hass";

const TICK_MS = 30_000;

/** The message of a rejected call: Home Assistant rejects with a plain `{code, message}` object, not an Error. */
export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (typeof error === "object" && error !== null && "message" in error && typeof error.message === "string") {
    return error.message;
  }
  return "";
}

/**
 * Pick a site by device id. The device selector also offers loads and generators: follow them to their site.
 * Without a wanted id the first site is used.
 */
export function selectSite(
  sites: SiteView[],
  wanted: string | undefined,
  devices: HomeAssistant["devices"] | undefined
): SiteView | undefined {
  if (!wanted) return sites[0];
  const id = devices?.[wanted]?.via_device_id ?? wanted;
  return sites.find((s) => s.deviceId === wanted) ?? sites.find((s) => s.deviceId === id);
}

/** Owns the failed-action message and the `now` clock of a host, and turns component events into service calls. */
export class HouseholdController implements ReactiveController {
  /** The failed action: its message (empty when the rejection carried none), or undefined when all is well. */
  error: string | undefined = undefined;
  now: Date = new Date();

  private _timer: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly _host: ReactiveControllerHost & HTMLElement,
    private readonly _getHass: () => HomeAssistant | undefined
  ) {
    _host.addController(this);
  }

  hostConnected(): void {
    if (this._timer === undefined) {
      this._timer = setInterval(() => {
        this.now = new Date();
        this._host.requestUpdate();
      }, TICK_MS);
    }
  }

  hostDisconnected(): void {
    if (this._timer !== undefined) clearInterval(this._timer);
    this._timer = undefined;
  }

  onSelect(event: CustomEvent<SelectOptionDetail>): void {
    void this._call("select", "select_option", { option: event.detail.option }, { entity_id: event.detail.entityId });
  }

  onSwitch(event: CustomEvent<SwitchToggleDetail>): void {
    const { entityId, on } = event.detail;
    void this._call("switch", on ? "turn_on" : "turn_off", {}, { entity_id: entityId });
  }

  onGenerator(event: CustomEvent<GeneratorRequestDetail>): void {
    const { deviceId, kind } = event.detail;
    void this._call("load_shedder", `generator_${kind}`, {}, { device_id: deviceId });
  }

  private async _call(domain: string, service: string, data: Record<string, unknown>, target: object): Promise<void> {
    try {
      await this._getHass()?.callService(domain, service, data, target, false);
      this.error = undefined;
    } catch (error) {
      this.error = errorMessage(error);
    }
    this._host.requestUpdate();
  }
}
