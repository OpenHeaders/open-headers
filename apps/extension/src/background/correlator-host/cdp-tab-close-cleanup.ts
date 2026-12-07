/**
 * CDP tab-close cleanup — tells the attach controller a tab is gone, on
 * `tab-forgotten`.
 *
 * The controller's DevTools and active-tab inputs self-clear when a tab
 * closes: the DevTools port disconnects and the active-tab observer
 * re-resolves. What the USER decided about the tab has no such source —
 * its pin, and its answers to the browser's debugging bar. Without this
 * wire a pinned tab that is closed leaves its id in the pin set — it
 * lingers in the footer roster, and the next reconcile re-derives it into
 * the desired set, so the controller tries to attach a dead tab and
 * surfaces a spurious attach fault — and an answer would be kept for a tab
 * that no longer exists.
 *
 * Rides the cross-driver {@link TabLifecycleBus} — the same `tab-forgotten`
 * fanout the other drivers clear their per-tab state on — so the controller
 * stays effect-only over its injected inputs and names no chrome API.
 * `forgetTab` no-ops for a tab the controller holds nothing about, so
 * firing on every close is safe.
 */

import type { TabLifecycleBus } from '@openheaders/oracle/tab-lifecycle-bus';
import type { CdpAttachController } from './cdp-attach-controller';

export interface CdpTabCloseCleanupOptions {
  readonly bus: Pick<TabLifecycleBus, 'subscribe'>;
  readonly controller: Pick<CdpAttachController, 'forgetTab'>;
}

/** Install the cleanup. Returns the unsubscribe handle. */
export function installCdpTabCloseCleanup(options: CdpTabCloseCleanupOptions): () => void {
  const { bus, controller } = options;
  return bus.subscribe((event) => {
    if (event.kind !== 'tab-forgotten') return;
    controller.forgetTab(event.tabId);
  });
}
