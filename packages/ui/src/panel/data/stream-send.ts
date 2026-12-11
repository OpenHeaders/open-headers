/**
 * "Send message" for one listed socket, as the panel reads it from its own
 * record with no round trip: whether a message written by hand can be passed
 * on it, the host's act that passes one on, and — where it cannot — why.
 *
 * The row is judged as the host judges it. A socket that is none of the
 * page's, or has closed, stays so whatever Debug mode does; for every other
 * the debugger has to be on the tab, and that is said first. Which of the
 * page's objects the row is, and whether it still stands open, the host
 * settles at the press.
 *
 * The section's fold is remembered for every socket: folded until it is
 * first opened.
 */

import { getCapability, hasCapability } from '@openheaders/core/capabilities';
import {
  judgeStreamSend,
  type RequestLifecycle,
  type StreamSendAnswer,
  type StreamSendMessage,
} from '@openheaders/core/request-lifecycle';
import type { MessageKey } from '@openheaders/i18n';
import { createStoredPreference } from '@openheaders/ui/shared/hooks/useStoredPreference';
import type { TabKeeping } from './tab-debug-standing';

export type StreamSendRefusalReason = Extract<StreamSendAnswer, { ok: false }>['reason'];

/** Whether this host passes a message on a page's socket at all. */
export function hostSendsStreamMessages(): boolean {
  return hasCapability('sendStreamMessage');
}

/**
 * Why nothing can be passed on a row's socket now; `null` where it can.
 * `keeping` is what keeps the tab's requests now; `null` on a surface that
 * cannot say, where the host settles it at the press.
 */
export function readStreamSend(
  lifecycle: RequestLifecycle,
  keeping: TabKeeping | null,
): StreamSendRefusalReason | null {
  const judged = judgeStreamSend(lifecycle);
  if (judged === 'not-a-socket' || judged === 'closed') return judged;
  if (keeping !== null && keeping !== 'debug-mode') return 'debugger-off';
  return judged;
}

/** `confirmed` is the person's yes for a message to the server; one handed to the page goes without it. */
export function sendStreamMessage(
  requestId: string,
  message: StreamSendMessage,
  confirmed: boolean,
): Promise<StreamSendAnswer> {
  const send = getCapability('sendStreamMessage');
  if (!send) return Promise.resolve({ ok: false, reason: 'unavailable' });
  return send(requestId, message, confirmed).catch((): StreamSendAnswer => ({ ok: false, reason: 'unavailable' }));
}

const SENTENCE: Partial<Record<StreamSendRefusalReason, MessageKey>> = {
  closed: 'panel.inspector.messages.send.closed',
  connecting: 'panel.inspector.messages.send.connecting',
  'not-watched': 'panel.inspector.messages.send.notWatched',
  'socket-not-found': 'panel.inspector.messages.send.socketNotFound',
  'several-sockets': 'panel.inspector.messages.send.severalSockets',
  'page-refused': 'panel.inspector.messages.send.pageRefused',
};

/** The sentence that says why a message was not, or cannot be, passed on. */
export function streamSendSentence(reason: StreamSendRefusalReason): MessageKey {
  return SENTENCE[reason] ?? 'panel.inspector.messages.send.notSent';
}

/** How a message is read while it is written: a choice of the editor's, the text goes out as typed. */
export type ComposerFormat = 'text' | 'json' | 'xml' | 'html';

/** What is being written for a socket: kept by the view, so a fold of the section does not lose it. */
export interface MessageDraft {
  readonly text: string;
  readonly to: StreamSendMessage['to'];
  readonly format: ComposerFormat;
}

export const EMPTY_MESSAGE_DRAFT: MessageDraft = { text: '', to: 'server', format: 'text' };

export type ComposerFold = 'folded' | 'open';

export const useComposerFold = createStoredPreference<ComposerFold>(
  'oh.panel.messages.composer',
  ['folded', 'open'],
  'folded',
);
