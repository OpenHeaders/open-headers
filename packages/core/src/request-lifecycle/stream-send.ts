/**
 * A message written by hand for one listed socket of the page: sent on it to
 * its server, or handed to the page as if the server had sent it.
 *
 * The socket is the page's own object, reached by the debugger that watched
 * it open. So the row has to be a socket that debugger saw open and has not
 * seen close; which of the page's objects it is, and whether that one is
 * still open, the host settles at the press.
 */

import { isTerminalPhase } from './invariants';
import type { RequestLifecycle } from './types';

export interface StreamSendMessage {
  /** `server`: the page's socket sends it. `page`: the page is handed it, as if the server had sent it. */
  readonly to: 'server' | 'page';
  readonly text: string;
}

export type StreamSendRefusal =
  /** Not a socket of the page, a frame inside it or a dedicated worker of it. */
  | 'not-a-socket'
  /** Its handshake has not been answered yet. */
  | 'connecting'
  | 'closed'
  /** The debugger on the tab now did not see it open: nothing ties the row to an object of the page. */
  | 'not-watched';

/** Why the host that holds the page did not pass on a message the row allowed. */
export type StreamSendHostRefusal =
  /** The host has no way to pass one on, or is not ready. */
  | 'unavailable'
  | 'unknown-request'
  | 'debugger-off'
  /** It goes to the server, and the ask did not carry the person's yes. */
  | 'needs-asking'
  /** No open socket stands at the row's address where the row was made. */
  | 'socket-not-found'
  /** More than one does: nothing says which of them is the row's. */
  | 'several-sockets'
  /** The page's own socket did not take it. */
  | 'page-refused';

export type StreamSendAnswer =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: StreamSendRefusal | StreamSendHostRefusal };

/** Why nothing can be passed on a row's socket; `null` where it stands open under the debugger that saw it open. */
export function judgeStreamSend(lifecycle: RequestLifecycle): StreamSendRefusal | null {
  if (lifecycle.resourceType !== 'websocket' || lifecycle.issuedByWorker !== undefined) return 'not-a-socket';
  if (isTerminalPhase(lifecycle.phase)) return 'closed';
  if (lifecycle.unwatchedAtMs !== undefined) return 'not-watched';
  if (lifecycle.phase !== 'headers-received') return 'connecting';
  return lifecycle.har[0]?._ohEntrySource === 'cdp' ? null : 'not-watched';
}

/** A message as an asker handed it over, read as a stranger's word; `null` where it is none. */
export function readStreamSendMessage(value: unknown): StreamSendMessage | null {
  if (typeof value !== 'object' || value === null) return null;
  const { to, text } = value as { to?: unknown; text?: unknown };
  if ((to !== 'server' && to !== 'page') || typeof text !== 'string') return null;
  return { to, text };
}
