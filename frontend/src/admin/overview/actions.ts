/** The admin service actions an Overview card can ask for; the panel runs them on the entity. */
export interface AdminActionDetail {
  action: "clear_lockout" | "clear_failed_start" | "generator_start" | "generator_stop";
  entityId: string;
  /** The control that was used; focus stays on it while it exists. */
  trigger?: HTMLElement | null;
  /** Where focus goes when the trigger is gone after the action (the row's own control). Called after the update. */
  fallback?: () => HTMLElement | null | undefined;
}
