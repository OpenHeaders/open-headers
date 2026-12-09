/**
 * Send again registration seam.
 *
 * The sender is born inside `startLifecyclePipeline()` — it reads the
 * pipeline's own record of a tab's requests. A panel asks through the
 * `sendRequestAgain` RPC, whose handler lives in the message-handler map and
 * can't reach that closure; `background.ts` registers the sender once the
 * pipeline handles exist.
 */

import type { SendAgainAnswer } from '@openheaders/core/request-lifecycle';
import { backgroundReady } from '../../bootstrap/background-ready';
import type { SendAgain } from '../../send-again/send-again';

let sender: SendAgain | null = null;

/** Register the pipeline's sender. A re-register replaces the prior one. */
export function registerSendAgain(next: SendAgain): void {
  sender = next;
}

/** Have a listed request made again by its page, once the background has started. */
export async function sendRequestAgain(tabId: number, requestId: string, confirmed: boolean): Promise<SendAgainAnswer> {
  await backgroundReady;
  return sender ? sender(tabId, requestId, confirmed) : { ok: false, reason: 'unavailable' };
}

/** Test-only — drop the registration so tests start from a clean seam. */
export function __resetSendAgainForTests(): void {
  sender = null;
}
