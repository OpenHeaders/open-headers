/**
 * The request a send made, as the list holds it — and, where the page could
 * not send it, how that request's own row says it failed.
 *
 * A send is found by what went out: the first listed request with that method
 * and address started since the press. Nothing of its outcome is in the match,
 * so a send that failed on the way is found as one that was answered is.
 *
 * Why the page could not send a request is never taken from the page: the host
 * says only that the page's own `fetch` failed. Where that `fetch` made a
 * request, the row of that request says how it failed, in the Status column's
 * words. A send that made no request, and a row that did not fail, give none.
 *
 * The failed request's row lands with the host's answer or shortly after it:
 * who says the refusal waits for the row, and no longer than
 * {@link REFUSED_ROW_WAIT_MS}.
 */

import type { RequestLifecycle } from '@openheaders/core/request-lifecycle';
import { createContext, useContext, useEffect, useMemo, useRef } from 'react';
import type { InspectorRowWithFires } from './inspector-row-projection';
import { isRequestFailed, statusCellText } from './request-state';

/** A send as the list can find it: what went out, and from when. */
export interface SentRequest {
  readonly method: string;
  readonly url: string;
  readonly sinceMs: number;
}

/**
 * The listed request a send made: the first one with that method and address
 * started since the press. `null` while the list holds none.
 */
export function lifecycleSentSince(rows: readonly InspectorRowWithFires[], sent: SentRequest): RequestLifecycle | null {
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
  return first;
}

/** A listed request's own "Send again", pressed at `sinceMs`, as the list can find the request it makes. */
export function ownSendOf(
  rows: readonly InspectorRowWithFires[],
  requestId: string,
  sinceMs: number,
): SentRequest | null {
  for (const { lifecycle } of rows) {
    if (lifecycle.requestId !== requestId) continue;
    return {
      method: lifecycle.method.toUpperCase(),
      url: lifecycle.redirectHops[0]?.sourceUrl ?? lifecycle.url,
      sinceMs,
    };
  }
  return null;
}

/** The request a send made before the page's own `fetch` failed. */
export interface RefusedSend {
  readonly requestId: string;
  /** How its row says it failed, in the Status column's words; `null` where the row names nothing. */
  readonly words: string | null;
}

/** What the Status column leads a failure with: the sentence that names the reason has said it. */
const FAILED = '(failed)';

/** The failed request of a send the page refused; `null` while the list holds none, or holds one that did not fail. */
export function refusedSendOf(rows: readonly InspectorRowWithFires[], sent: SentRequest): RefusedSend | null {
  const lifecycle = lifecycleSentSince(rows, sent);
  if (!lifecycle || !isRequestFailed(lifecycle)) return null;
  const said = statusCellText(lifecycle);
  const words = said.startsWith(FAILED) ? said.slice(FAILED.length).trim() : said;
  return { requestId: lifecycle.requestId, words: words === '' ? null : words };
}

/** The list's requests as a part away from the list reads them: as they stand, and at each change. */
export interface ListedRequests {
  rows(): readonly InspectorRowWithFires[];
  /** Calls `onChange` after each change of the rows, until the function handed back is called. */
  subscribe(onChange: () => void): () => void;
}

export const ListedRequestsContext = createContext<ListedRequests | null>(null);

/** `null` on a surface that provides no list: a refusal is then said with no reason. */
export function useListedRequests(): ListedRequests | null {
  return useContext(ListedRequestsContext);
}

/**
 * What the surface that holds the list provides: one object for its whole
 * life, so a part that reads it is not drawn again as requests come in.
 */
export function useListedRequestsSource(rows: readonly InspectorRowWithFires[]): ListedRequests {
  const held = useRef(rows);
  const listeners = useRef(new Set<() => void>());
  useEffect(() => {
    held.current = rows;
    for (const onChange of [...listeners.current]) onChange();
  }, [rows]);
  return useMemo(
    () => ({
      rows: () => held.current,
      subscribe: (onChange) => {
        listeners.current.add(onChange);
        return () => {
          listeners.current.delete(onChange);
        };
      },
    }),
    [],
  );
}

/**
 * How long the row of a failed request is waited for after the host's answer.
 * Measured, the row is in the list at the answer or up to 300 ms after it.
 */
export const REFUSED_ROW_WAIT_MS = 600;

/**
 * The failed request of a send the page refused, as soon as the list holds
 * it; `null` where it holds none by the end of the wait.
 */
export function refusedSendWhenListed(
  listed: ListedRequests | null,
  sent: SentRequest | null,
  waitMs: number = REFUSED_ROW_WAIT_MS,
): Promise<RefusedSend | null> {
  if (!listed || !sent) return Promise.resolve(null);
  const there = refusedSendOf(listed.rows(), sent);
  if (there) return Promise.resolve(there);
  return new Promise((resolve) => {
    let stop = (): void => {};
    const timer = setTimeout(() => {
      stop();
      resolve(null);
    }, waitMs);
    stop = listed.subscribe(() => {
      const made = refusedSendOf(listed.rows(), sent);
      if (!made) return;
      clearTimeout(timer);
      stop();
      resolve(made);
    });
  });
}
