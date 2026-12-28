/**
 * A mock's calls in words (the mocks plan, the Log tab): what answered a
 * call, when it came, and its body as a viewer reads it; and the Log's
 * rows in their order, with what happened to the mock — it started, was
 * updated, stopped — set among the calls. The place answers facts — a
 * row names its route and its answer by id — and the mock as saved gives
 * them their names. Pure: the tab and its suite derive from here.
 */

import type { MockCallRowWire, MockLogEventWire } from '@openheaders/core/bridge';
import { isFixedAnswer, isKnownRoute, type MockCallPair } from '@openheaders/core/mock';
import type { Mock, MockRoute } from '@openheaders/core/types';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { LanguageId } from '../../languages/registry';
import { encodeBodyBytes, fromBase64 } from '../request-editor/response/response-encoding';
import { detectBodyLanguage } from '../request-editor/response/response-format';

export interface MockCallAnswerWords {
  text: string;
  /** Nothing of the mock answered the call: no route took it, it was refused, or no answer's "when" held. */
  missed: boolean;
  /** The route the call landed on, where the mock still holds it. */
  route: MockRoute | null;
}

/**
 * What answered a call. A call with no route was refused — its Host or
 * its Origin (403), or it came without the key the mock asks (401) —
 * taken by no route (404), or answered by the mock itself: a browser's
 * preflight, a body past the cap. A route or an answer removed since
 * reads so.
 */
export function describeCallAnswer(row: MockCallRowWire, mock: Mock, t: Translate): MockCallAnswerWords {
  if (row.routeUid === null) {
    if (row.status === 404) return { text: t('workbench.editors.mock.log.noRoute'), missed: true, route: null };
    if (row.status === 403 || row.status === 401) {
      return { text: t('workbench.editors.mock.log.refused'), missed: true, route: null };
    }
    return { text: t('workbench.editors.mock.log.ownAnswer'), missed: false, route: null };
  }
  const route = mock.routes.find((held) => held.uid === row.routeUid);
  if (route === undefined || !isKnownRoute(route)) {
    return { text: t('workbench.editors.mock.log.gone'), missed: false, route: route ?? null };
  }
  if (route.kind === 'list') return { text: t('workbench.editors.mock.log.list'), missed: false, route };
  if (row.answerUid === null) return { text: t('workbench.editors.mock.log.noAnswer'), missed: true, route };
  const answer = route.answers.find((held) => held.uid === row.answerUid);
  if (answer === undefined) return { text: t('workbench.editors.mock.log.gone'), missed: false, route };
  if (!isFixedAnswer(answer)) {
    return { text: t('workbench.editors.mock.answer.unknown', { kind: answer.kind }), missed: false, route };
  }
  return {
    text: answer.name === '' ? t('workbench.editors.mock.answer.unnamed') : answer.name,
    missed: false,
    route,
  };
}

/** A row of the Log: a call, or what happened to the mock among the calls. */
export type MockLogRow =
  | { kind: 'call'; call: MockCallRowWire }
  | { kind: 'event'; key: string; event: MockLogEventWire };

/**
 * The Log's rows, the newest first: the calls, with each row that is no
 * call set after the call whose number it names.
 */
export function mockLogRows(calls: readonly MockCallRowWire[], events: readonly MockLogEventWire[]): MockLogRow[] {
  const rows: MockLogRow[] = [];
  let next = 0;
  let nth = 0;
  const placeBefore = (seq: number): void => {
    for (; next < events.length && events[next].afterSeq < seq; next += 1) {
      const event = events[next];
      nth = next > 0 && events[next - 1].afterSeq === event.afterSeq ? nth + 1 : 0;
      rows.push({ kind: 'event', key: `${event.afterSeq}.${nth}`, event });
    }
  };
  for (const call of calls) {
    placeBefore(call.seq);
    rows.push({ kind: 'call', call });
  }
  placeBefore(Number.POSITIVE_INFINITY);
  return rows.reverse();
}

/**
 * What happened to the mock, as its row says it. A Start names the port
 * the mock answers on — but at the workspace's server a mock answers at
 * a path of the server's address, and the port is no door a caller
 * writes: the row says the word alone.
 */
export function describeLogEvent(event: MockLogEventWire, t: Translate, atServer: boolean): string {
  switch (event.kind) {
    case 'started':
      return atServer
        ? t('workbench.editors.mock.log.event.startedAtServer')
        : t('workbench.editors.mock.log.event.started', { port: event.port });
    case 'updated':
      return t('workbench.editors.mock.log.event.updated');
    case 'stopped':
      return t('workbench.editors.mock.log.event.stopped');
  }
}

/** When a call came, on the clock, to the second. */
export function formatCallTime(at: number, locale: string): string {
  return new Date(at).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export interface MockCallBody {
  /** The body as text — the stored base64 for bytes that are not text. */
  text: string;
  /** The grammar its half's Content-Type names. */
  format: LanguageId;
  binary: boolean;
  bytes: () => Uint8Array;
}

/** One half's body as the message viewer reads it. */
export function mockCallBody(
  text: string,
  encoding: 'base64' | undefined,
  headers: readonly MockCallPair[],
): MockCallBody {
  if (encoding === 'base64') return { text, format: 'text', binary: true, bytes: () => fromBase64(text) };
  return { text, format: detectBodyLanguage(headers), binary: false, bytes: () => encodeBodyBytes(text) };
}
