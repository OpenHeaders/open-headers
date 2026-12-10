/**
 * "Edit and Send again" as the panel asks its host for it: the request a
 * listed one would be sent again as, read for the editor that changes it by
 * hand, and that request sent once more by the page that made the first.
 *
 * The host judges both. A row that cannot be sent again is not read, and a
 * changed request the page's own code could not send is not sent: either
 * answers with the reason "Send again" gives.
 */

import { getCapability, hasCapability } from '@openheaders/core/capabilities';
import type {
  EditedRequest,
  RequestLifecycle,
  RequestToEditAnswer,
  SendAgainAnswer,
} from '@openheaders/core/request-lifecycle';
import type { InspectorRowWithFires } from './inspector-row-projection';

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
): Promise<SendAgainAnswer> {
  const send = getCapability('sendEditedRequest');
  if (!send) return Promise.resolve({ ok: false, reason: 'unavailable' });
  return send(requestId, request, confirmed).catch((): SendAgainAnswer => ({ ok: false, reason: 'unavailable' }));
}

/** A send as the list can find it: what went out, and from when. */
export interface SentRequest {
  readonly method: string;
  readonly url: string;
  readonly sinceMs: number;
}

/**
 * The listed request a send made: the first one with that method and
 * address started since the press. `null` while the list holds none.
 */
export function requestSentSince(rows: readonly InspectorRowWithFires[], sent: SentRequest): string | null {
  let address: string;
  try {
    const parsed = new URL(sent.url);
    parsed.hash = '';
    address = parsed.href;
  } catch {
    return null;
  }
  let first: RequestLifecycle | null = null;
  for (const { lifecycle } of rows) {
    if (lifecycle.startedAtMs < sent.sinceMs || lifecycle.method.toUpperCase() !== sent.method) continue;
    if ((lifecycle.redirectHops[0]?.sourceUrl ?? lifecycle.url) !== address) continue;
    if (first === null || lifecycle.startedAtMs < first.startedAtMs) first = lifecycle;
  }
  return first?.requestId ?? null;
}
