/**
 * Inspect window registration seam.
 *
 * The window's opener is born inside `startLifecyclePipeline()` — it feeds
 * the attach reconciler and the watch sessions. The popup asks for the
 * window through the `openInspectorWindow` RPC, whose handler lives in the
 * message-handler map and can't reach that closure; `background.ts`
 * registers the opener once the pipeline handles exist.
 *
 * A press can reach the background while it is still starting — the popup
 * is what woke it. The ask waits for the start rather than being lost, so
 * the window opens once the pipeline that serves its panel is there.
 */

import { backgroundReady } from '../../bootstrap/background-ready';
import type { InspectorWindowOpenResult } from '../../correlator-host';

type InspectorWindowOpen = (tabId: number) => Promise<InspectorWindowOpenResult>;

let open: InspectorWindowOpen | null = null;

/** Register the pipeline's opener. A re-register replaces the prior one. */
export function registerInspectorWindowOpen(next: InspectorWindowOpen): void {
  open = next;
}

/** Open the Inspect window on a tab, once the background has started. */
export async function openInspectorWindow(tabId: number): Promise<InspectorWindowOpenResult> {
  await backgroundReady;
  return open ? open(tabId) : { ok: false, reason: 'unavailable' };
}

/** Test-only — drop the registration so tests start from a clean seam. */
export function __resetInspectorWindowOpenForTests(): void {
  open = null;
}
