/**
 * "Send again" for one listed request, as the panel reads it from its own
 * record with no round trip: whether the request can be made again by its
 * page, and the host's act that makes it.
 *
 * The request is judged as the host judges it. Who made it is read from the
 * panel's own pages where they can place it: a request of the page shown
 * is offered, and one of a page the tab has left says so. The pages do not
 * list every navigation — none is listed while neither the browser's
 * developer tools nor the debugger is on the tab — so a request they cannot
 * place is still offered where it names its document, and the host, which
 * reads the tab live, settles whose it is at the press. One that names no
 * document — a worker's — is not offered.
 *
 * A request that may change something — anything but a GET or a HEAD — is
 * offered with a question: it is sent only with the person's yes, asked for
 * that one request. Where the record does not hold its body whole, it says
 * so and is not offered.
 */

import { getCapability, hasCapability } from '@openheaders/core/capabilities';
import type { Page } from '@openheaders/core/page-stream';
import {
  judgeSendAgain,
  type RequestLifecycle,
  requestHeadersWrittenBy,
  type SendAgainAnswer,
} from '@openheaders/core/request-lifecycle';
import type { MessageKey } from '@openheaders/i18n';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { useCallback, useMemo, useState } from 'react';
import type { InspectorRowWithFires } from './inspector-row-projection';
import { latestPageBinding, type SupersessionAnchor, supersessionAnchorFromPages } from './request-state';

export type SendAgainRefusalReason = Extract<SendAgainAnswer, { ok: false }>['reason'];

/** What is asked before a request that may change something is sent again. */
export interface SendAgainQuestion {
  readonly method: string;
}

export interface SendAgainOffer {
  readonly requestId: string;
  /** Why the request cannot be sent again, said in the button's place; absent where it can. */
  readonly cannot?: SendAgainRefusalReason;
  /** The request may change something: it is sent only after this is asked and answered with a yes. */
  readonly ask?: SendAgainQuestion;
}

/** The request names the document that made it: the host can hold it against the one the tab shows. */
function namesItsDocument(lifecycle: RequestLifecycle): boolean {
  return lifecycle.loaderId !== undefined || lifecycle.documentId !== undefined;
}

/** A refusal no later press can change: whose request it is does not change. */
const SETTLED: ReadonlySet<SendAgainRefusalReason> = new Set(['page-gone', 'not-the-page', 'unknown-request']);

/** The offer for a row; `null` where "Send again" is not this row's way. */
export function readSendAgain(row: InspectorRowWithFires, anchor: SupersessionAnchor): SendAgainOffer | null {
  const lifecycle = row.lifecycle;
  const requestId = lifecycle.requestId;
  const verdict = judgeSendAgain(lifecycle, requestHeadersWrittenBy(row.fires.map((fire) => fire.ruleSnapshot)));
  if (verdict.kind === 'refuse') {
    return verdict.reason === 'body-not-kept' ? { requestId, cannot: 'body-not-kept' } : null;
  }
  const offer: SendAgainOffer = verdict.safeMethod
    ? { requestId }
    : { requestId, ask: { method: verdict.request.method } };
  switch (latestPageBinding(lifecycle, anchor)) {
    case 'current':
      return offer;
    case 'superseded':
      return { requestId, cannot: 'page-gone' };
    case 'unbound':
      return namesItsDocument(lifecycle) ? offer : null;
  }
}

/** Whether this host can have a request made again at all. */
export function hostSendsAgain(): boolean {
  return hasCapability('sendRequestAgain');
}

/** The offer for a row on this host; `null` on a host that sends nothing again. */
export function useSendAgainOffer(row: InspectorRowWithFires, pages: readonly Page[]): SendAgainOffer | null {
  return useMemo(
    () => (hostSendsAgain() ? readSendAgain(row, supersessionAnchorFromPages(pages)) : null),
    [row, pages],
  );
}

/** `confirmed` is the person's yes to the request's own question; a request that asks none is sent without it. */
export function sendRequestAgain(requestId: string, confirmed: boolean): Promise<SendAgainAnswer> {
  const send = getCapability('sendRequestAgain');
  if (!send) return Promise.resolve({ ok: false, reason: 'unavailable' });
  return send(requestId, confirmed).catch((): SendAgainAnswer => ({ ok: false, reason: 'unavailable' }));
}

const CANNOT_MESSAGE: Partial<Record<SendAgainRefusalReason, MessageKey>> = {
  'page-gone': 'panel.inspector.sendAgain.pageGone',
  'body-not-kept': 'panel.inspector.sendAgain.bodyNotKept',
  'page-refused': 'panel.inspector.sendAgain.pageRefused',
};

export function cannotSendAgainMessage(t: Translate, reason: SendAgainRefusalReason): string {
  return t(CANNOT_MESSAGE[reason] ?? 'panel.inspector.sendAgain.notSent');
}

export interface SendAgainPress {
  /** The request is on its way and has not ended. */
  readonly sending: boolean;
  /** Why the last press sent nothing; `null` before a press and after one that sent. */
  readonly refusal: SendAgainRefusalReason | null;
  /** That refusal stands for the request: no later press can send it. */
  readonly settled: boolean;
  readonly send: (confirmed: boolean) => void;
}

/** One request's "Send again" press: it waits while its request is in flight. */
export function useSendAgainPress(requestId: string): SendAgainPress {
  const [sending, setSending] = useState(false);
  const [refusal, setRefusal] = useState<SendAgainRefusalReason | null>(null);
  const send = useCallback(
    (confirmed: boolean) => {
      setSending(true);
      setRefusal(null);
      void sendRequestAgain(requestId, confirmed).then((answer) => {
        setSending(false);
        setRefusal(answer.ok ? null : answer.reason);
      });
    },
    [requestId],
  );
  return { sending, refusal, settled: refusal !== null && SETTLED.has(refusal), send };
}
