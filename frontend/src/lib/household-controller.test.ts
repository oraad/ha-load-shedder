import { describe, expect, it, vi } from "vitest";
import type { SwitchToggleDetail } from "../components/events";
import type { HomeAssistant } from "../types/hass";
import { HouseholdController } from "./household-controller";

function setup(callService: (...args: unknown[]) => Promise<unknown>) {
  const host = Object.assign(document.createElement("div"), {
    addController: vi.fn(),
    requestUpdate: vi.fn(),
  });
  const hass = { callService } as unknown as HomeAssistant;
  const controller = new HouseholdController(host as never, () => hass);
  return { controller, host };
}
const toggle = (on: boolean) =>
  new CustomEvent<SwitchToggleDetail>("ls-switch-toggle", { detail: { entityId: "switch.comfort", on } });

describe("HouseholdController.onSwitch", () => {
  it("turns a switch off through switch.turn_off", async () => {
    const callService = vi.fn(async () => undefined);
    const { controller, host } = setup(callService);
    controller.onSwitch(toggle(false));
    await Promise.resolve();
    await Promise.resolve();
    expect(callService).toHaveBeenCalledWith("switch", "turn_off", {}, { entity_id: "switch.comfort" }, false);
    expect(controller.error).toBeUndefined();
    expect(host.requestUpdate).toHaveBeenCalled();
  });
  it("turns a switch on through switch.turn_on", async () => {
    const callService = vi.fn(async () => undefined);
    const { controller } = setup(callService);
    controller.onSwitch(toggle(true));
    await Promise.resolve();
    expect(callService).toHaveBeenCalledWith("switch", "turn_on", {}, { entity_id: "switch.comfort" }, false);
  });
  it("keeps the message of a rejected call", async () => {
    const { controller } = setup(async () => Promise.reject({ code: "x", message: "no way" }));
    controller.onSwitch(toggle(false));
    await new Promise((r) => setTimeout(r, 0));
    expect(controller.error).toBe("no way");
  });
});
