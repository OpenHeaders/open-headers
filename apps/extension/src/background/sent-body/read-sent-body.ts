/**
 * The body a listed request was sent with, read for a page that shows it.
 *
 * The ask names a row and nothing else. Only a body the row's own record
 * left with its debugger is asked for, and only one no larger than a
 * response's content is shown at: a larger one is refused by the length the
 * wire declared, before the debugger is asked, and by the length of what the
 * debugger hands back.
 */

import {
  declaredSentBodyBytes,
  type InspectorOverrideBody,
  type RequestLifecycle,
  type SentBodyAnswer,
  sentBodyStanding,
} from '@openheaders/core/request-lifecycle';
import { MAX_CDP_RESPONSE_BODY_CHARS } from '@openheaders/oracle/correlator-cdp';

export interface ReadSentBodyDeps {
  lifecycleOf(tabId: number, requestId: string): RequestLifecycle | undefined;
  /** The body a request was sent with, from the debugger that watched it; none where it hands none back. */
  heldBody(tabId: number, requestId: string): Promise<InspectorOverrideBody | null>;
}

export type ReadSentBody = (tabId: number, requestId: string) => Promise<SentBodyAnswer>;

export function createReadSentBody(deps: ReadSentBodyDeps): ReadSentBody {
  return async (tabId, requestId) => {
    const lifecycle = deps.lifecycleOf(tabId, requestId);
    if (!lifecycle) return { ok: false, reason: 'unknown-request' };
    const entry = lifecycle.har[lifecycle.redirectHopCount];
    if (!entry || sentBodyStanding(entry) !== 'with-debugger') return { ok: false, reason: 'not-kept' };
    const bytes = declaredSentBodyBytes(entry);
    const tooLarge: SentBodyAnswer = { ok: false, reason: 'too-large', ...(bytes !== undefined ? { bytes } : {}) };
    if (bytes !== undefined && bytes > MAX_CDP_RESPONSE_BODY_CHARS) return tooLarge;
    const body = await deps.heldBody(tabId, requestId);
    if (body === null) return { ok: false, reason: 'not-kept' };
    return body.content.length > MAX_CDP_RESPONSE_BODY_CHARS ? tooLarge : { ok: true, body };
  };
}
