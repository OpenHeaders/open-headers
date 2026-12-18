/**
 * Wire-layer telemetry for the executor: joins a fetch to the webRequest
 * chain the extension-traffic channel captures for it, surfacing the
 * facts `fetch()` withholds — raw `Set-Cookie` response headers and the
 * remote IP.
 *
 * Correlation model mirrors the resource-timing capture: a window opens
 * immediately before the fetch and settles after the body read. Within
 * the window, a candidate chain is one whose FIRST event matches the
 * submitted method + URL; more than one candidate means the attribution
 * would be a guess, so the whole capture is dropped — ambiguity renders
 * as honest absence, never a wrong join. Redirect hops share one
 * `requestId`, so the chain aggregates Set-Cookie across hops and takes
 * the remote IP from the terminal `onCompleted`. Everything degrades to
 * `undefined` — no wire fact is ever fabricated.
 *
 * `Set-Cookie` is among the headers the browser gives a listener only on
 * request, at a cost to every page while they are taken. A capture holds
 * them for its own window alone, through the seam its source registers.
 */

import type { CredentialsMode, ExecutedWireCapture } from '@openheaders/core/types';
import type { WebRequestEvent } from '@openheaders/oracle/correlator-heuristic';

export type ExtensionTrafficSubscribe = (listener: (event: WebRequestEvent) => void) => () => void;

/** The headers a listener is given only on request, as a capture takes them for one send. */
export interface WireHeaderOptIn {
  /** Take them; the result gives them back. */
  hold(): () => void;
  /** Settles once a hold is in force. */
  whenReady(): Promise<void>;
}

let subscribeExtensionTraffic: ExtensionTrafficSubscribe | null = null;
let headerOptIn: WireHeaderOptIn | null = null;

/** Wired once at SW boot by the lifecycle pipeline; unregistered hosts
 *  (tests, exotic platforms) simply produce snapshots without `wire`.
 *  A source that keeps no header back registers without `headers`. */
export function registerExtensionTrafficSource(subscribe: ExtensionTrafficSubscribe, headers?: WireHeaderOptIn): void {
  subscribeExtensionTraffic = subscribe;
  headerOptIn = headers ?? null;
}

/** Chain-start events marginally older than the window mark (clock skew
 *  between the webRequest dispatcher's stamps and `Date.now()`) still
 *  belong to this fetch. */
const JOIN_EPSILON_MS = 100;

/** Grace slice for webRequest event delivery — the terminal event has
 *  fired on the wall clock by the time the body read completes, but
 *  listener dispatch is a separate task. */
const DELIVERY_GRACE_MS = 50;

/** Total delivery budget. Near-instant failures (loopback connection
 *  refused settles in ~2ms) leave dispatch trailing the fetch promise
 *  by several tasks on a loaded machine — one 50ms slice measurably
 *  misses the error event there, and with it the recovered net code.
 *  Only failure/absent-chain paths pay this wait, and only while the
 *  chain is still missing its terminal event. */
const DELIVERY_BUDGET_MS = 400;

export interface WireJoinMatch {
  method: string;
  /** Accepted spellings of the submitted URL (raw + parser-normalized —
   *  webRequest reports the normalized form). */
  submittedUrls: readonly string[];
  /** `Date.now()` mark taken just before the fetch. */
  windowStartMs: number;
}

/** Pick the one chain whose start matches the fetch; 0 or >1 candidates
 *  ⇒ `undefined`. */
export function pickWireChain(
  chains: ReadonlyMap<string, readonly WebRequestEvent[]>,
  match: WireJoinMatch,
): readonly WebRequestEvent[] | undefined {
  let found: readonly WebRequestEvent[] | undefined;
  for (const events of chains.values()) {
    const first = events[0];
    if (first === undefined) continue;
    if (first.method !== match.method) continue;
    if (!match.submittedUrls.includes(first.url)) continue;
    if (first.timeStamp < match.windowStartMs - JOIN_EPSILON_MS) continue;
    if (found !== undefined) return undefined;
    found = events;
  }
  return found;
}

/** Fold one captured chain into the snapshot's wire field: Set-Cookie
 *  lines across all hops in arrival order, remote IP from the terminal
 *  `onCompleted`. */
export function aggregateWireCapture(
  chain: readonly WebRequestEvent[],
  credentialsMode: CredentialsMode,
): ExecutedWireCapture {
  const setCookieHeaders: string[] = [];
  let ip: string | undefined;
  for (const event of chain) {
    if (event.method_kind === 'onHeadersReceived' || event.method_kind === 'onBeforeRedirect') {
      for (const header of event.responseHeaders ?? []) {
        if (header.name.toLowerCase() === 'set-cookie' && header.value !== undefined) {
          setCookieHeaders.push(header.value);
        }
      }
    }
    if (event.method_kind === 'onCompleted' && event.ip !== undefined) ip = event.ip;
  }
  return {
    ...(ip !== undefined ? { ip } : {}),
    ...(setCookieHeaders.length > 0 ? { setCookieHeaders } : {}),
    credentialsMode,
  };
}

function hasTerminal(chain: readonly WebRequestEvent[]): boolean {
  return chain.some((event) => event.method_kind === 'onCompleted' || event.method_kind === 'onErrorOccurred');
}

function submittedUrlSpellings(url: string): string[] {
  try {
    const normalized = new URL(url).href;
    return normalized === url ? [url] : [url, normalized];
  } catch {
    return [url];
  }
}

export interface WireCaptureOptions {
  method: string;
  /** The URL handed to `fetch()`. */
  url: string;
  credentialsMode: CredentialsMode;
}

export interface WireCapture {
  /**
   * Settles once the capture is given every header of the send; the
   * fetch waits for it. The browser gives them to a request that starts
   * after it has taken the ask, not to one already on its way.
   */
  readonly ready: Promise<void>;
  /** Resolve the capture for this fetch. Unsubscribes from the channel. */
  settle(): Promise<ExecutedWireCapture | undefined>;
  /**
   * Error-path settle: the Chromium net-stack code from the chain's
   * terminal `onErrorOccurred` (e.g. `'net::ERR_NAME_NOT_RESOLVED'`).
   * `fetch()` opaques every network failure into "Failed to fetch",
   * but the webRequest layer sees the real error — this is the only
   * place extension code can recover it. Unsubscribes from the channel.
   */
  settleNetError(): Promise<string | undefined>;
  /** Abandon the capture (error path). */
  cancel(): void;
}

const INERT_CAPTURE: WireCapture = {
  ready: Promise.resolve(),
  settle: () => Promise.resolve(undefined),
  settleNetError: () => Promise.resolve(undefined),
  cancel: () => {},
};

export function startWireCapture(options: WireCaptureOptions): WireCapture {
  if (subscribeExtensionTraffic === null) return INERT_CAPTURE;

  const chains = new Map<string, WebRequestEvent[]>();
  let unsubscribe: (() => void) | null = null;
  try {
    unsubscribe = subscribeExtensionTraffic((event) => {
      const chain = chains.get(event.requestId);
      if (chain !== undefined) chain.push(event);
      else chains.set(event.requestId, [event]);
    });
  } catch {
    return INERT_CAPTURE;
  }
  const releaseHeaderOptIn = headerOptIn?.hold();
  // A capture never fails its send: without the headers it reports what it was given.
  const ready = headerOptIn?.whenReady().catch(() => {}) ?? Promise.resolve();
  const windowStartMs = Date.now();

  const match: WireJoinMatch = {
    method: options.method,
    submittedUrls: submittedUrlSpellings(options.url),
    windowStartMs,
  };
  const cancel = (): void => {
    unsubscribe?.();
    unsubscribe = null;
    releaseHeaderOptIn?.();
  };

  // Event delivery is a separate task from the fetch's own promise
  // chain: yield one macrotask, then allow one short grace wait if
  // the matched chain is still missing its terminal event.
  const settleChain = async (): Promise<readonly WebRequestEvent[] | undefined> => {
    if (unsubscribe === null) return undefined;
    await new Promise((resolve) => setTimeout(resolve, 0));
    let chain = pickWireChain(chains, match);
    const deadline = Date.now() + DELIVERY_BUDGET_MS;
    while ((chain === undefined || !hasTerminal(chain)) && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, DELIVERY_GRACE_MS));
      chain = pickWireChain(chains, match);
    }
    cancel();
    return chain;
  };

  return {
    ready,
    async settle() {
      const chain = await settleChain();
      if (chain === undefined) return undefined;
      return aggregateWireCapture(chain, options.credentialsMode);
    },
    async settleNetError() {
      const chain = await settleChain();
      if (chain === undefined) return undefined;
      for (const event of chain) {
        if (event.method_kind === 'onErrorOccurred') return event.error;
      }
      return undefined;
    },
    cancel,
  };
}
