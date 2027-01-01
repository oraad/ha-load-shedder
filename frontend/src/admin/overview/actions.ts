/** The admin service actions an Overview card can ask for; the panel runs them on the entity. */
export interface AdminActionDetail {
  action: "clear_lockout" | "clear_failed_start" | "generator_start" | "generator_stop";
  entityId: string;
  /** The control that was used, so focus can return to it. */
  trigger?: EventTarget | null;
}
