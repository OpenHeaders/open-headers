/**
 * CDP per-tab controls registration seam.
 *
 * `pinCdpTab` / `unpinCdpTab` / `resumeCdpTab` are born inside
 * `startLifecyclePipeline()` — they close over the single
 * {@link CdpAttachController} reconciler. The Debug mode surfaces write
 * through the `setCdpTabPin` and `resumeCdpTab` RPCs, whose handlers live
 * in the message-handler map and can't reach that closure. This module
 * bridges them: `background.ts` registers the controls once the pipeline
 * handles exist (sibling to the master-switch / scope-mode effector
 * wiring), and the handlers drive them through {@link setCdpTabPin} and
 * {@link resumeCdpTab}.
 *
 * The controller is the only path that drives a tab into CDP, so each
 * write stays a thin pass-through — no attach logic here, just the
 * derivation's inputs.
 */

interface CdpTabControls {
  pin: (tabId: number) => void;
  unpin: (tabId: number) => void;
  resume: (tabId: number) => void;
}

let controls: CdpTabControls | null = null;

/** Register the pipeline's per-tab controls. Idempotent — a re-register
 *  (SW re-init) replaces the prior set. */
export function registerCdpTabControls(next: CdpTabControls): void {
  controls = next;
}

/**
 * Pin or unpin a tab into the CDP scope. No-op before the controls are
 * registered (on hosts without CDP they never are) so a stray RPC can't
 * throw.
 */
export function setCdpTabPin(tabId: number, pinned: boolean): void {
  if (!controls) return;
  if (pinned) controls.pin(tabId);
  else controls.unpin(tabId);
}

/**
 * Take back the user's Cancel for a tab the browser's debugging bar
 * paused. No-op before the controls are registered.
 */
export function resumeCdpTab(tabId: number): void {
  controls?.resume(tabId);
}

/** Test-only — drop the registration so tests start from a clean seam. */
export function __resetCdpTabControlsForTests(): void {
  controls = null;
}
