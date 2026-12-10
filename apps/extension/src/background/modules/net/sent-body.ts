/**
 * Sent body registration seam.
 *
 * The reader is born inside `startLifecyclePipeline()` — it reads the
 * pipeline's own record of a tab's requests and asks its debugger. A panel
 * asks through the `readSentBody` RPC, whose handler lives in the
 * message-handler map and can't reach that closure; `background.ts` registers
 * the reader once the pipeline handles exist.
 */

import type { SentBodyAnswer } from '@openheaders/core/request-lifecycle';
import { backgroundReady } from '../../bootstrap/background-ready';
import type { ReadSentBody } from '../../sent-body/read-sent-body';

let reader: ReadSentBody | null = null;

/** Register the pipeline's reader. A re-register replaces the prior one. */
export function registerReadSentBody(next: ReadSentBody): void {
  reader = next;
}

/** Read the body a listed request was sent with, once the background has started. */
export async function readSentBody(tabId: number, requestId: string): Promise<SentBodyAnswer> {
  await backgroundReady;
  return reader ? reader(tabId, requestId) : { ok: false, reason: 'unavailable' };
}

/** Test-only — drop the registration so tests start from a clean seam. */
export function __resetReadSentBodyForTests(): void {
  reader = null;
}
