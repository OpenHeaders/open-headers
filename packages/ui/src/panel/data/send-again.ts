/**
 * "Send again" for one listed request, as the panel reads it from its own
 * record with no round trip: whether the request can be made again by its
 * page, the host's act that makes it, and — where it cannot — why.
 *
 * The request is judged as the host judges it. Who made it is read from the
 * panel's own pages where they can place it: a request of the page shown
 * is offered, and one of a page the tab has left says so. The pages do not
 * list every navigation — none is listed while neither the browser's
 * developer tools nor the debugger is on the tab — so a request they cannot
 * place is still offered where it names its document, and the host, which
 * reads the tab live, settles whose it is at the press. One that names what
 * made it in the debugger's words — the loader of the page or of a frame
 * inside it, or a dedicated worker — is of a page left where it started
 * before the latest page listed, and is tied to what made it only while the
 * debugger is on the tab: the host reaches the frame or the worker through
 * it, and settles at the press whether either is still there. One a frame
 * inside the page made names that frame's own document, where no debugger
 * captured it: the frame makes it again, and it too is of a page left where
 * it started before the latest page listed. One that names nothing was made
 * by nothing the record ties to the page.
 *
 * A body the record left with the debugger is there only while the debugger
 * that watched the request stays on the tab: once it has gone, the body was
 * not kept, and Debug mode turned on again does not bring it back.
 *
 * The browser's DevTools hand a request's record over when the request
 * ends. While they keep the tab, a request that has not ended holds no body
 * yet, and says that it has not ended: nothing says its body was not kept.
 *
 * A request that may change something — anything but a GET or a HEAD — is
 * offered with a question: it is sent only with the person's yes, asked for
 * that one request, or given once for all by the question's tick
 * (`send-again-asking.ts`).
 *
 * Why a request cannot be sent is one sentence, read from the reason and
 * from how Debug mode stands on the tab now — never kept on the row — and
 * where Debug mode is the way, it comes with the control that brings it.
 * Where the page's own `fetch` failed, the sentence ends with how the request
 * that `fetch` made says it failed (`sent-request.ts`).
 */

import { getCapability, hasCapability } from '@openheaders/core/capabilities';
import type { Page } from '@openheaders/core/page-stream';
import {
  isTerminalPhase,
  judgeSendAgain,
  type RequestLifecycle,
  requestHeadersWrittenBy,
  type SendAgainAnswer,
} from '@openheaders/core/request-lifecycle';
import type { MessageKey } from '@openheaders/i18n';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { type ReactNode, useCallback, useMemo, useState } from 'react';
import type { InspectorRowWithFires } from './inspector-row-projection';
import { latestPageBinding, type SupersessionAnchor, supersessionAnchorFromPages } from './request-state';
import { type ListedRequests, ownSendOf, refusedSendWhenListed, useListedRequests } from './sent-request';
import { type TabDebugStanding, type TabKeeping, useTabDebugStanding } from './tab-debug-standing';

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

/** The request names what made it in the debugger's words alone: a loader, or a dedicated worker. */
function namedByDebugger(lifecycle: RequestLifecycle): boolean {
  if (lifecycle.documentId !== undefined || lifecycle.frameDocumentId !== undefined) return false;
  return lifecycle.loaderId !== undefined || lifecycle.workerTargetId !== undefined;
}

/**
 * The request started before the latest listed page did: a page the pages
 * never listed made it, and the tab has left that page since. A request of
 * the page shown, or of a frame inside it, cannot start before its page.
 */
function startedBeforeLatestPage(lifecycle: RequestLifecycle, anchor: SupersessionAnchor): boolean {
  return anchor.latestNavStartedAtMs > 0 && lifecycle.startedAtMs < anchor.latestNavStartedAtMs;
}

/**
 * Whether the debugger on the tab now watched the request, and so still holds
 * a body the record left with it: it was asked onto the tab before the request
 * started. One that came on later holds nothing of it.
 */
export function watchedByDebuggerNow(
  lifecycle: RequestLifecycle,
  keeping: TabKeeping,
  debuggerSinceMs: number | undefined,
): boolean {
  return keeping === 'debug-mode' && debuggerSinceMs !== undefined && lifecycle.startedAtMs >= debuggerSinceMs;
}

/** Whether a body the row does not hold is still to come, with the record the browser's DevTools hand over. */
function bodyComesAtTheEnd(lifecycle: RequestLifecycle, keeping: TabKeeping | null): boolean {
  return keeping === 'devtools' && !isTerminalPhase(lifecycle.phase);
}

/** A refusal no later press can change: whose request it is does not change. */
const SETTLED: ReadonlySet<SendAgainRefusalReason> = new Set([
  'page-gone',
  'worker-gone',
  'not-the-page',
  'unknown-request',
]);

/**
 * The offer for a row. `keeping` is what keeps the tab's requests now;
 * `null` on a surface that cannot say, where the host settles it at the press.
 * `debuggerSinceMs` is since when the debugger on the tab now has been there.
 */
export function readSendAgain(
  row: InspectorRowWithFires,
  anchor: SupersessionAnchor,
  keeping: TabKeeping | null,
  debuggerSinceMs?: number,
): SendAgainOffer {
  const lifecycle = row.lifecycle;
  const requestId = lifecycle.requestId;
  const verdict = judgeSendAgain(lifecycle, requestHeadersWrittenBy(row.fires.map((fire) => fire.ruleSnapshot)));
  if (verdict.kind === 'refuse') {
    const toCome = verdict.reason === 'body-never-held' && bodyComesAtTheEnd(lifecycle, keeping);
    return { requestId, cannot: toCome ? 'in-flight' : verdict.reason };
  }
  const binding = latestPageBinding(lifecycle, anchor);
  if (binding === 'superseded') return { requestId, cannot: 'page-gone' };
  if (namedByDebugger(lifecycle)) {
    if (binding === 'unbound' && startedBeforeLatestPage(lifecycle, anchor)) return { requestId, cannot: 'page-gone' };
    const bodyGone =
      verdict.heldBodyBytes !== undefined &&
      keeping !== null &&
      !watchedByDebuggerNow(lifecycle, keeping, debuggerSinceMs);
    if (bodyGone) return { requestId, cannot: 'body-not-kept' };
    if (keeping !== null && keeping !== 'debug-mode') return { requestId, cannot: 'debugger-off' };
  } else if (binding === 'unbound' && lifecycle.documentId === undefined) {
    if (lifecycle.frameDocumentId === undefined) return { requestId, cannot: 'not-the-page' };
    if (startedBeforeLatestPage(lifecycle, anchor)) return { requestId, cannot: 'page-gone' };
  }
  return verdict.safeMethod ? { requestId } : { requestId, ask: { method: verdict.request.method } };
}

/** Whether this host can have a request made again at all. */
export function hostSendsAgain(): boolean {
  return hasCapability('sendRequestAgain');
}

/** The offer for a row on this host; `null` on a host that sends nothing again. */
export function useSendAgainOffer(row: InspectorRowWithFires, pages: readonly Page[]): SendAgainOffer | null {
  const standing = useTabDebugStanding();
  const keeping = standing?.keeping ?? null;
  const debuggerSinceMs = standing?.debuggerSinceMs;
  return useMemo(
    () => (hostSendsAgain() ? readSendAgain(row, supersessionAnchorFromPages(pages), keeping, debuggerSinceMs) : null),
    [row, pages, keeping, debuggerSinceMs],
  );
}

/**
 * A request "Send again" was never the way for — not the page's own code, or
 * one whose record holds no request: a line about it leads on without it.
 */
const NEVER_ITS_WAY: ReadonlySet<SendAgainRefusalReason> = new Set(['not-page-code', 'not-kept']);

/** Whether a line about the request speaks of "Send again" at all: its button, or why there is none. */
export function saidInLine(offer: SendAgainOffer): boolean {
  return offer.cannot === undefined || !NEVER_ITS_WAY.has(offer.cannot);
}

/** The refusals for want of the request's body: kept by nothing, or no longer. */
const FOR_WANT_OF_THE_BODY: ReadonlySet<SendAgainRefusalReason> = new Set(['body-never-held', 'body-not-kept']);

/**
 * Whether the offer says something a notice that the request was not kept
 * has not said: its button, or a reason other than the want of its body.
 */
export function addsToUnkeptNotice(offer: SendAgainOffer): boolean {
  return offer.cannot === undefined || !FOR_WANT_OF_THE_BODY.has(offer.cannot);
}

/**
 * `confirmed` is the person's yes for a request that may change something —
 * to its own question, or standing since the question's tick; a request
 * that asks none is sent without it.
 */
export function sendRequestAgain(requestId: string, confirmed: boolean): Promise<SendAgainAnswer> {
  const send = getCapability('sendRequestAgain');
  if (!send) return Promise.resolve({ ok: false, reason: 'unavailable' });
  return send(requestId, confirmed).catch((): SendAgainAnswer => ({ ok: false, reason: 'unavailable' }));
}

/** Why a request cannot be sent again: one sentence and, where there is one, the way to change that. */
export interface SendAgainWhy {
  readonly sentence: string;
  readonly control?: ReactNode;
}

const SENTENCE: Partial<Record<SendAgainRefusalReason, MessageKey>> = {
  'page-gone': 'panel.inspector.sendAgain.pageGone',
  'worker-gone': 'panel.inspector.sendAgain.workerGone',
  'body-not-kept': 'panel.inspector.sendAgain.bodyNotKept',
  'page-refused': 'panel.inspector.sendAgain.pageRefused',
  'in-flight': 'panel.inspector.sendAgain.inFlight',
  'not-page-code': 'panel.inspector.sendAgain.notPageCode',
  'not-the-page': 'panel.inspector.sendAgain.notThePage',
  'edit-not-sendable': 'panel.inspector.sendAgain.editNotSendable',
};

/** A body the capture never held, by what keeps bodies on the tab now. */
const NEVER_HELD: Record<TabKeeping, MessageKey> = {
  nothing: 'panel.inspector.sendAgain.needsDebugMode',
  paused: 'shared.chrome.debug.pausedOnTab',
  'debug-mode': 'panel.inspector.sendAgain.madeBeforeDebugMode',
  devtools: 'panel.inspector.sendAgain.madeBeforeDevtools',
};

/**
 * `refusedWith` is how the request a failed send made says it failed, where
 * it made one: what the page refused then ends with it.
 */
export function sendAgainWhy(
  t: Translate,
  reason: SendAgainRefusalReason,
  standing: TabDebugStanding | null,
  refusedWith?: string | null,
): SendAgainWhy {
  if (reason === 'page-refused' && refusedWith) {
    return { sentence: t('panel.inspector.sendAgain.pageRefusedWhy', { reason: refusedWith }) };
  }
  if (reason === 'body-never-held') {
    if (!standing) return { sentence: t('panel.inspector.sendAgain.bodyNotKept') };
    const bringsItBack = standing.keeping === 'nothing' || standing.keeping === 'paused';
    return { sentence: t(NEVER_HELD[standing.keeping]), control: bringsItBack ? standing.control : undefined };
  }
  if (reason === 'debugger-off') {
    if (standing?.keeping === 'paused')
      return { sentence: t('shared.chrome.debug.pausedOnTab'), control: standing.control };
    return { sentence: t('panel.inspector.sendAgain.madeUnderDebugMode'), control: standing?.control };
  }
  return { sentence: t(SENTENCE[reason] ?? 'panel.inspector.sendAgain.notSent') };
}

/** A press that sent nothing. */
export interface SendAgainRefused {
  readonly reason: SendAgainRefusalReason;
  /** How the request the page's failed `fetch` made says it failed; `null` where it made none. */
  readonly refusedWith: string | null;
}

/**
 * One press of a listed request's "Send again": `null` once the request was
 * sent, else why not. Where the page's own `fetch` failed, the answer waits
 * for the row of the request it made, which says how. `listed` is the list
 * that row lands in; `null` where the surface provides none.
 */
export async function pressSendAgain(
  requestId: string,
  confirmed: boolean,
  listed: ListedRequests | null,
): Promise<SendAgainRefused | null> {
  const press = listed ? ownSendOf(listed.rows(), requestId, Date.now()) : null;
  const answer = await sendRequestAgain(requestId, confirmed);
  if (answer.ok) return null;
  const made = answer.reason === 'page-refused' ? await refusedSendWhenListed(listed, press) : null;
  return { reason: answer.reason, refusedWith: made?.words ?? null };
}

export interface SendAgainPress {
  /** The request is on its way and has not ended. */
  readonly sending: boolean;
  /** Why the last press sent nothing; `null` before a press and after one that sent. */
  readonly refusal: SendAgainRefusalReason | null;
  /** How the request that press made says it failed; `null` where it made none. */
  readonly refusedWith: string | null;
  /** That refusal stands for the request: no later press can send it. */
  readonly settled: boolean;
  readonly send: (confirmed: boolean) => void;
}

/** One request's "Send again" press: it waits while its request is in flight. */
export function useSendAgainPress(requestId: string): SendAgainPress {
  const listed = useListedRequests();
  const [sending, setSending] = useState(false);
  const [refused, setRefused] = useState<SendAgainRefused | null>(null);
  const send = useCallback(
    (confirmed: boolean) => {
      setSending(true);
      setRefused(null);
      void pressSendAgain(requestId, confirmed, listed).then((answer) => {
        setSending(false);
        setRefused(answer);
      });
    },
    [requestId, listed],
  );
  const refusal = refused?.reason ?? null;
  return {
    sending,
    refusal,
    refusedWith: refused?.refusedWith ?? null,
    settled: refusal !== null && SETTLED.has(refusal),
    send,
  };
}
