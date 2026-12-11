/**
 * A message written by hand for one listed socket of the page: sent on it to
 * its server, or handed to the page as if the server had sent it. An event
 * stream of the page is handed an event the same way; nothing goes to its
 * server, which a stream only hears. A socket's message is text, or bytes;
 * an event's data is text.
 *
 * The socket or the stream is the page's own object, reached by the debugger
 * that watched it open. So the row has to be one that debugger saw open and
 * has not seen close; which of the page's objects it is, and whether that one
 * is still open, the host settles at the press.
 */

import { binaryEncodingError } from '../utils/binary-encoding';
import { isTerminalPhase } from './invariants';
import type { RequestLifecycle } from './types';

/** An event's type, `message` where empty, and its id, none where empty. */
export interface StreamSendEvent {
  readonly type: string;
  readonly id: string;
}

export interface StreamSendMessage {
  /** `server`: the page's socket sends it. `page`: the page is handed it, as if the server had sent it. */
  readonly to: 'server' | 'page';
  /** The message as text; under `encoding`, the bytes of a binary message spelled in base64. */
  readonly text: string;
  /** `base64`: the message is the bytes `text` spells, padded and with no space. An event has none. */
  readonly encoding?: 'base64';
  /** What an event stream's event carries beside its data; absent on a socket's message. */
  readonly event?: StreamSendEvent;
}

export type StreamSendKind = 'socket' | 'event-stream';

export type StreamSendRefusal =
  /** Not a socket nor an event stream of the page, a frame inside it or a dedicated worker of it. */
  | 'not-a-socket'
  /** Its handshake, or its request, has not been answered yet. */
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

/**
 * Which of the page's two kinds of object a row is: a socket, or an event
 * stream the page opened as an `EventSource` — said only by the debugger's
 * capture, the plain one lists such a stream as any request. `null` for every
 * other row, and for a service worker's: no world of the page holds its object.
 */
export function streamSendKind(lifecycle: RequestLifecycle): StreamSendKind | null {
  if (lifecycle.issuedByWorker !== undefined) return null;
  if (lifecycle.resourceType === 'websocket') return 'socket';
  return lifecycle.resourceType === 'eventsource' ? 'event-stream' : null;
}

/** Why nothing can be passed on a row's socket or stream; `null` where it stands open under the debugger that saw it open. */
export function judgeStreamSend(lifecycle: RequestLifecycle): StreamSendRefusal | null {
  if (streamSendKind(lifecycle) === null) return 'not-a-socket';
  if (isTerminalPhase(lifecycle.phase)) return 'closed';
  if (lifecycle.unwatchedAtMs !== undefined) return 'not-watched';
  if (lifecycle.phase !== 'headers-received') return 'connecting';
  return lifecycle.har[0]?._ohEntrySource === 'cdp' ? null : 'not-watched';
}

/**
 * The address the page's object answers to: the one it was opened at. A
 * stream that was sent on to another address still names its first.
 */
export function streamSendAddress(lifecycle: RequestLifecycle): string {
  return lifecycle.redirectHops[0]?.sourceUrl ?? lifecycle.url;
}

/** An event's type or id as a stream's own line could carry it: one line, and no NUL. */
function oneLine(value: unknown): value is string {
  return typeof value === 'string' && !/[\r\n\0]/.test(value);
}

/** A message as an asker handed it over, read as a stranger's word; `null` where it is none. */
export function readStreamSendMessage(value: unknown): StreamSendMessage | null {
  if (typeof value !== 'object' || value === null) return null;
  const { to, text, encoding, event } = value as { to?: unknown; text?: unknown; encoding?: unknown; event?: unknown };
  if ((to !== 'server' && to !== 'page') || typeof text !== 'string') return null;
  if (encoding !== undefined) {
    // Bytes are a socket's: an event's data is text.
    if (encoding !== 'base64' || event !== undefined) return null;
    if (/\s/.test(text) || binaryEncodingError(text, 'base64') !== null) return null;
    return { to, text, encoding };
  }
  if (event === undefined) return { to, text };
  if (typeof event !== 'object' || event === null) return null;
  const { type, id } = event as { type?: unknown; id?: unknown };
  if (!oneLine(type) || !oneLine(id)) return null;
  return { to, text, event: { type, id } };
}
