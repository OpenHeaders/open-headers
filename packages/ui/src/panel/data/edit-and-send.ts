/**
 * "Edit and Send again" as the panel asks its host for it: the request a
 * listed one would be sent again as, read for the editor that changes it by
 * hand, and that request sent once more by the page that made the first.
 *
 * The host judges both. A row that cannot be sent again is not read, and a
 * changed request the page's own code could not send is not sent: either
 * answers with the reason "Send again" gives.
 *
 * The host fills in the references of the changed request, as a Send fills
 * them. What it sent says the address it went to, under which the list holds
 * the request it made; references that keep it from being sent answer with
 * the line a Send says it in.
 */

import { getCapability, hasCapability } from '@openheaders/core/capabilities';
import type { EditedRequest, RequestToEditAnswer, SendEditedAnswer } from '@openheaders/core/request-lifecycle';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { InspectorRowWithFires } from './inspector-row-projection';
import { type SendAgainWhy, sendAgainWhy } from './send-again';
import { lifecycleSentSince, type SentRequest } from './sent-request';
import type { TabDebugStanding } from './tab-debug-standing';

/** Whether this host can hand a request over for an edit and have it sent. */
export function hostEditsAndSends(): boolean {
  return hasCapability('readRequestToEdit') && hasCapability('sendEditedRequest');
}

export function readRequestToEdit(requestId: string): Promise<RequestToEditAnswer> {
  const read = getCapability('readRequestToEdit');
  if (!read) return Promise.resolve({ ok: false, reason: 'unavailable' });
  return read(requestId).catch((): RequestToEditAnswer => ({ ok: false, reason: 'unavailable' }));
}

/**
 * `confirmed` is the person's yes for a changed request that may change
 * something — anything but a GET or a HEAD, read from the method as changed.
 */
export function sendEditedRequest(
  requestId: string,
  request: EditedRequest,
  confirmed: boolean,
): Promise<SendEditedAnswer> {
  const send = getCapability('sendEditedRequest');
  if (!send) return Promise.resolve({ ok: false, reason: 'unavailable' });
  return send(requestId, request, confirmed).catch((): SendEditedAnswer => ({ ok: false, reason: 'unavailable' }));
}

export type SendEditedRefusal = Extract<SendEditedAnswer, { ok: false }>;

/**
 * Why a changed request was not sent: the Send's own line for its references,
 * else as "Send again" says it. `refusedWith` is how the request a failed
 * send made says it failed, where it made one.
 */
export function sendEditedWhy(
  t: Translate,
  refusal: SendEditedRefusal,
  standing: TabDebugStanding | null,
  refusedWith?: string | null,
): SendAgainWhy {
  if (refusal.reason === 'references-refused') return { sentence: refusal.message };
  return sendAgainWhy(t, refusal.reason, standing, refusedWith);
}

/** The id of the listed request a send made; `null` while the list holds none. */
export function requestSentSince(rows: readonly InspectorRowWithFires[], sent: SentRequest): string | null {
  return lifecycleSentSince(rows, sent)?.requestId ?? null;
}
