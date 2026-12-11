/**
 * Send message registration seam.
 *
 * The sender is born inside `startLifecyclePipeline()` — it reads the
 * pipeline's own record of a tab's sockets and reaches the page through its
 * debugger. A panel asks through the `sendStreamMessage` RPC, whose handler
 * lives in the message-handler map and can't reach that closure;
 * `background.ts` registers the sender once the pipeline handles exist.
 */

import type { StreamSendAnswer, StreamSendMessage } from '@openheaders/core/request-lifecycle';
import { backgroundReady } from '../../bootstrap/background-ready';
import type { StreamSend } from '../../stream-send/stream-send';

let sender: StreamSend | null = null;

/** Register the pipeline's sender. A re-register replaces the prior one. */
export function registerStreamSend(next: StreamSend): void {
  sender = next;
}

/** Pass a message on a listed socket, once the background has started. */
export async function sendStreamMessage(
  tabId: number,
  requestId: string,
  message: StreamSendMessage,
  confirmed: boolean,
): Promise<StreamSendAnswer> {
  await backgroundReady;
  return sender ? sender(tabId, requestId, message, confirmed) : { ok: false, reason: 'unavailable' };
}

/** Test-only — drop the registration so tests start from a clean seam. */
export function __resetStreamSendForTests(): void {
  sender = null;
}
