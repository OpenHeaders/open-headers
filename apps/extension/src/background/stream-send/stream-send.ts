/**
 * Send message — a message written by hand, passed on one listed socket of
 * the page: sent on it to its server, or handed to the page as if the server
 * had sent it.
 *
 * The ask names a row and carries the message. The socket is taken from the
 * background's own record of that row — its address, and the debugger session
 * it was made on — and must be one the debugger on the tab saw open and has
 * not seen close. The page's object for it is found among that session's
 * main worlds (`page-socket.ts`). A message to the server goes only on the
 * asker's word that the person said yes.
 *
 * A message the page sends is listed as every frame of the socket is, by the
 * debugger that watches it. One handed to the page never crosses the wire and
 * nothing reports it, so it is listed here, as handed over by hand.
 *
 * An event stream of the page is handed an event the same way, with a type
 * and an id. Nothing goes to a stream's server: the page only hears it.
 *
 * A socket's message may be bytes, spelled in base64 by the asker: the
 * socket sends them as bytes, or the page is handed them as its socket has
 * binary messages. A stream is handed none: an event's data is text.
 */

import {
  judgeStreamSend,
  type RequestLifecycle,
  type StreamSendAnswer,
  type StreamSendEvent,
  type StreamSendMessage,
  streamSendAddress,
  streamSendKind,
} from '@openheaders/core/request-lifecycle';
import { cdpStoreSessionId } from '@openheaders/oracle/correlator-cdp';
import type { PageSockets } from './page-socket';

export interface StreamSendDeps {
  lifecycleOf(tabId: number, requestId: string): RequestLifecycle | undefined;
  /** A debugger is on the tab now. */
  debugged(tabId: number): boolean;
  sockets: Pick<PageSockets, 'act'>;
  /** List what the page was handed: a message of a row's socket, or — with `event` — an event of a row's stream. */
  listHanded(tabId: number, requestId: string, handed: HandedMessage): void;
}

export interface HandedMessage {
  readonly text: string;
  readonly encoding?: 'base64';
  readonly event?: StreamSendEvent;
}

export type StreamSend = (
  tabId: number,
  requestId: string,
  message: StreamSendMessage,
  confirmed: boolean,
) => Promise<StreamSendAnswer>;

const refused = (reason: Extract<StreamSendAnswer, { ok: false }>['reason']): StreamSendAnswer => ({
  ok: false,
  reason,
});

export function createStreamSend(deps: StreamSendDeps): StreamSend {
  return async (tabId, requestId, message, confirmed) => {
    const lifecycle = deps.lifecycleOf(tabId, requestId);
    if (!lifecycle) return refused('unknown-request');
    const cannot = judgeStreamSend(lifecycle);
    if (cannot !== null) return refused(cannot);
    if (!deps.debugged(tabId)) return refused('debugger-off');
    const sessionKey = cdpStoreSessionId(requestId);
    if (sessionKey === undefined) return refused('not-watched');
    // What the row is decides what it is handed: a stream an event, a socket a message with none.
    const event = streamSendKind(lifecycle) === 'event-stream' ? (message.event ?? { type: '', id: '' }) : undefined;
    if (event !== undefined && (message.to === 'server' || message.encoding !== undefined))
      return refused('unavailable');
    if (message.to === 'server' && !confirmed) return refused('needs-asking');
    const outcome = await deps.sockets.act(tabId, sessionKey, requestId, {
      url: streamSendAddress(lifecycle),
      to: message.to,
      text: message.text,
      ...(message.encoding !== undefined ? { encoding: message.encoding } : {}),
      ...(event !== undefined ? { event } : {}),
    });
    if (outcome !== 'done') return refused(outcome);
    if (message.to === 'page') {
      deps.listHanded(tabId, requestId, {
        text: message.text,
        ...(message.encoding !== undefined ? { encoding: message.encoding } : {}),
        ...(event !== undefined ? { event } : {}),
      });
    }
    return { ok: true };
  };
}
