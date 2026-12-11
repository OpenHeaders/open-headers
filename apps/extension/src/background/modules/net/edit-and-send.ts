/**
 * Edit and send registration seam.
 *
 * The two acts are born inside `startLifecyclePipeline()` — they read the
 * pipeline's own record of a tab's requests. A panel asks through the
 * `readRequestToEdit` and `sendEditedRequest` RPCs, whose handlers live in
 * the message-handler map and can't reach that closure; `background.ts`
 * registers the acts once the pipeline handles exist.
 */

import type { EditedRequest, RequestToEditAnswer, SendEditedAnswer } from '@openheaders/core/request-lifecycle';
import { backgroundReady } from '../../bootstrap/background-ready';
import type { EditAndSend } from '../../send-again/edit-and-send';

let acts: EditAndSend | null = null;

/** Register the pipeline's acts. A re-register replaces the prior ones. */
export function registerEditAndSend(next: EditAndSend): void {
  acts = next;
}

/** Read the request a listed one would be sent again as, once the background has started. */
export async function readRequestToEdit(tabId: number, requestId: string): Promise<RequestToEditAnswer> {
  await backgroundReady;
  return acts ? acts.read(tabId, requestId) : { ok: false, reason: 'unavailable' };
}

/** Have the page that made a listed request send one changed by hand, once the background has started. */
export async function sendEditedRequest(
  tabId: number,
  requestId: string,
  edited: EditedRequest,
  confirmed: boolean,
): Promise<SendEditedAnswer> {
  await backgroundReady;
  return acts ? acts.send(tabId, requestId, edited, confirmed) : { ok: false, reason: 'unavailable' };
}

/** Test-only — drop the registration so tests start from a clean seam. */
export function __resetEditAndSendForTests(): void {
  acts = null;
}
