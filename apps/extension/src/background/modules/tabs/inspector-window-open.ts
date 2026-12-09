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
 *
 * The window's own page asks for following (`setInspectorWindowFollow`),
 * and says whether it holds an unsaved edit (`setInspectorWindowUnsaved`),
 * the same way. Who may ask is the pipeline's window's rule: this seam hands
 * it the tab the ask came from.
 */

import { backgroundReady } from '../../bootstrap/background-ready';
import type { InspectorWindowOpenResult } from '../../correlator-host';

type InspectorWindowOpen = (tabId: number) => Promise<InspectorWindowOpenResult>;
type InspectorWindowFollow = (askingTabId: number | undefined, follow: boolean) => Promise<boolean>;
type InspectorWindowUnsaved = (askingTabId: number | undefined, unsaved: boolean) => Promise<boolean>;

let open: InspectorWindowOpen | null = null;
let setFollow: InspectorWindowFollow | null = null;
let setUnsaved: InspectorWindowUnsaved | null = null;

/** Register the pipeline's opener. A re-register replaces the prior one. */
export function registerInspectorWindowOpen(next: InspectorWindowOpen): void {
  open = next;
}

/** Open the Inspect window on a tab, once the background has started. */
export async function openInspectorWindow(tabId: number): Promise<InspectorWindowOpenResult> {
  await backgroundReady;
  return open ? open(tabId) : { ok: false, reason: 'unavailable' };
}

/** Register the pipeline's follow switch. A re-register replaces the prior one. */
export function registerInspectorWindowFollow(next: InspectorWindowFollow): void {
  setFollow = next;
}

/** Turn the Inspect window's following on or off, for the tab that asks, once the background has started. */
export async function setInspectorWindowFollow(askingTabId: number | undefined, follow: boolean): Promise<boolean> {
  await backgroundReady;
  return setFollow ? setFollow(askingTabId, follow) : false;
}

/** Register the pipeline's taker of the page's word of an unsaved edit. A re-register replaces the prior one. */
export function registerInspectorWindowUnsaved(next: InspectorWindowUnsaved): void {
  setUnsaved = next;
}

/** Say whether the Inspect window's page holds an unsaved edit, for the tab that says so, once started. */
export async function setInspectorWindowUnsaved(askingTabId: number | undefined, unsaved: boolean): Promise<boolean> {
  await backgroundReady;
  return setUnsaved ? setUnsaved(askingTabId, unsaved) : false;
}

/** Test-only — drop the registrations so tests start from a clean seam. */
export function __resetInspectorWindowOpenForTests(): void {
  open = null;
  setFollow = null;
  setUnsaved = null;
}
