/**
 * The body a request was sent with, for a row whose record does not hold it.
 *
 * A record keeps a body only where its request event carried it. One the
 * debugger left out — a long text, a Blob, a form with a file — is read from
 * that debugger when it is shown, for as long as the debugger that watched
 * the request stays on the tab; once it has gone the body is no longer kept,
 * and Debug mode turned on again does not bring it back. A request captured
 * with no debugger kept no body at all.
 *
 * A request with no answer yet has no entry in the record: its row says
 * where its body is. While the browser's DevTools keep the tab, a request
 * that has not ended holds no body yet — its record comes at its end — and
 * nothing says its body was not kept.
 *
 * All of it is for a host that reads such a body, on a surface that knows
 * how Debug mode stands on its tab; elsewhere a request body is shown only
 * where the record holds it.
 */

import { getCapability, hasCapability } from '@openheaders/core/capabilities';
import {
  isTerminalPhase,
  type RequestLifecycle,
  type SentBodyAnswer,
  sentBodyStanding,
  unansweredBodyStanding,
} from '@openheaders/core/request-lifecycle';
import type { InspectorHarEntry } from '@openheaders/core/types';
import { useEffect, useState } from 'react';
import { watchedByDebuggerNow } from './send-again';
import type { TabDebugStanding } from './tab-debug-standing';

/**
 * How the body of a row whose record does not hold it is come by:
 *
 *   - `ask`        — the debugger that watched the request is on the tab: it is asked;
 *   - `gone`       — the body stayed with a debugger that has left the tab;
 *   - `never-kept` — the capture that built the row keeps no body.
 */
export type SentBodyWay = 'ask' | 'gone' | 'never-kept';

/** The way to a row's sent body; `null` where the record holds it, knows of none, or the host reads none. */
export function readSentBodyWay(
  lifecycle: RequestLifecycle,
  entry: InspectorHarEntry | null,
  standing: TabDebugStanding | null,
): SentBodyWay | null {
  if (standing === null || !hasCapability('readSentBody')) return null;
  const where = entry ? sentBodyStanding(entry) : unansweredBodyStanding(lifecycle);
  if (where === 'never-kept') {
    return standing.keeping === 'devtools' && !isTerminalPhase(lifecycle.phase) ? null : 'never-kept';
  }
  if (where !== 'with-debugger') return null;
  return watchedByDebuggerNow(lifecycle, standing.keeping, standing.debuggerSinceMs) ? 'ask' : 'gone';
}

function readSentBody(requestId: string): Promise<SentBodyAnswer> {
  const read = getCapability('readSentBody');
  if (!read) return Promise.resolve({ ok: false, reason: 'unavailable' });
  return read(requestId).catch((): SentBodyAnswer => ({ ok: false, reason: 'unavailable' }));
}

/** What the host answered for one request's body, asked while `ask` holds; `null` until it has answered. */
export function useSentBodyAnswer(requestId: string, ask: boolean): SentBodyAnswer | null {
  const [read, setRead] = useState<{ requestId: string; answer: SentBodyAnswer } | null>(null);
  useEffect(() => {
    if (!ask) return;
    let current = true;
    void readSentBody(requestId).then((answer) => {
      if (current) setRead({ requestId, answer });
    });
    return () => {
      current = false;
    };
  }, [requestId, ask]);
  return ask && read?.requestId === requestId ? read.answer : null;
}
