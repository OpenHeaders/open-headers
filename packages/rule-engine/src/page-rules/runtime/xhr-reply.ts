/**
 * The reply of an XHR a rule mocks, rewrites or adds headers to. A page reads it
 * in whichever way it likes, in listeners added before the rule was met; so
 * nothing is put in front of those. The XHR's own properties say what the rule
 * made of the reply, worked out the first time one is read: its headers from when
 * they are there, its body once the reply is whole. Where its headers alone are
 * changed the rest stays the browser's, and is read as it comes in.
 */

import { absoluteUrl } from './gates';
import type { ReplyHead } from './request-actions';
import { parsedOrNull } from './scripts';

export interface XhrReply extends ReplyHead {
  readonly text: string;
}

/** What a rule makes of a reply; `undefined` leaves it as it is. */
export type ReplyChange = (real: XhrReply) => XhrReply | undefined;
export type HeadersChange = (real: Headers) => Headers | undefined;

export interface HeldReply {
  /** The last rule to ask is the first to meet the reply. */
  change(change: ReplyChange): void;
  /** The same for its headers alone, which meet it after every other change. */
  changeHeaders(change: HeadersChange): void;
  /** The request is not sent: this is its reply, as the rules above then change it. */
  mock(reply: XhrReply): void;
  /** The page gave the request up before it was sent: the browser, which knows of none, tells nothing. */
  giveUp(): void;
  /** Opens the XHR for another request, its own again. */
  release(reopen: () => void): void;
}

/** A whole reply, in each form a page may read it. */
interface Said extends XhrReply {
  readonly responseURL: string;
  response(): unknown;
  document(): Document | null;
}

type Shown = { [K in keyof XMLHttpRequest]?: () => XMLHttpRequest[K] };

const OPENED = 1;
const HEADERS_RECEIVED = 2;
const LOADING = 3;
const DONE = 4;

/** What a page sees of a mock, in order: a number is the next `readyState`. */
type MockLife = readonly (number | 'loadstart' | 'progress' | 'load' | 'loadend' | 'abort')[];
const ANSWER: MockLife = [HEADERS_RECEIVED, LOADING, 'progress', DONE, 'load', 'loadend'];
const ANSWER_AT_ONCE: MockLife = [DONE, 'load', 'loadend'];
const GIVEN_UP: MockLife = [DONE, 'abort', 'loadend'];

/** How long a mock takes to answer: its page has set its handlers by then. */
const MOCK_ANSWER_MS = 10;

function headersOf(raw: string): Headers {
  const headers = new Headers();
  for (const line of raw.split('\r\n')) {
    const colon = line.indexOf(':');
    if (colon > 0) headers.append(line.slice(0, colon), line.slice(colon + 1));
  }
  return headers;
}

/** A page gets a document of XML, and of HTML where it asked for one. */
function documentOf(text: string, contentType: string, type: XMLHttpRequestResponseType): Document | null {
  const mime = contentType.split(';')[0]!.trim().toLowerCase();
  const isHtml = mime === 'text/html';
  if (isHtml ? type !== 'document' : mime && !/[/+]xml$/.test(mime)) return null;
  try {
    const parsed = new DOMParser().parseFromString(text, isHtml ? mime : 'text/xml');
    return parsed.querySelector('parsererror') ? null : parsed;
  } catch {
    // The page's policy lets no text be parsed.
    return null;
  }
}

export function holdReply(xhr: XMLHttpRequest, url: string, async: boolean): HeldReply {
  /** The browser's own property, under the one shown over it. */
  const own = <K extends keyof XMLHttpRequest>(name: K): XMLHttpRequest[K] =>
    Reflect.get(XMLHttpRequest.prototype, name, xhr);

  let type: XMLHttpRequestResponseType = '';
  const isText = (): boolean => type === '' || type === 'text';
  let asBytes = false;

  const changes: ReplyChange[] = [];
  const headersChanges: HeadersChange[] = [];
  const changed = (real: Headers): Headers =>
    headersChanges.reduceRight((before, change) => change(before) ?? before, real);
  /** Of a reply only they are changed in. */
  let headers: Headers | undefined;
  let said: Said | undefined;
  let mocked: XhrReply | undefined;
  /** The mock's own `readyState`; absent where the request is sent. */
  let mockState: number | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let playing: object | undefined;

  const settle = (): Said | undefined => {
    const status = mocked?.status ?? own('status');
    // The request failed, or was given up: the browser's own say stands.
    if (!status) return undefined;
    const bytes: ArrayBuffer | null = !mocked && asBytes ? own('response') : null;
    const real = mocked ?? {
      status,
      statusText: own('statusText'),
      headers: headersOf(own('getAllResponseHeaders').call(xhr)),
      text: asBytes ? new TextDecoder().decode(bytes ?? undefined) : own('responseText'),
    };
    const made = changes.reduceRight<XhrReply>((before, change) => change(before) ?? before, real);
    const { text } = made;
    const reply = { ...made, headers: changed(made.headers) };
    const contentType = reply.headers.get('content-type') ?? '';
    const responseURL = mocked ? absoluteUrl(url).split('#')[0]! : own('responseURL');

    let parsed: Document | null | undefined;
    const document = (): Document | null => {
      parsed ??= documentOf(text, contentType, type);
      return parsed;
    };
    const inType = (): unknown => {
      if (type === 'json') return parsedOrNull(text);
      if (type === 'document') return document();
      const body = made === real && bytes ? bytes : new TextEncoder().encode(text).buffer;
      return type === 'blob' ? new Blob([body], { type: contentType }) : body;
    };
    let typed: unknown;
    const response = (): unknown => {
      if (isText()) return text;
      typed ??= inType();
      return typed;
    };
    return { ...reply, responseURL, response, document };
  };

  /** The reply, from when it is whole; a mock's also while it comes in. */
  const whole = (): Said | undefined => {
    if (mockState === undefined ? own('readyState') !== DONE : !mocked || mockState < HEADERS_RECEIVED)
      return undefined;
    said ??= settle();
    return said;
  };

  const headersNow = (): Headers | undefined => {
    if (isWhole) return whole()?.headers;
    if (own('readyState') < HEADERS_RECEIVED || !own('status')) return undefined;
    headers ??= changed(headersOf(own('getAllResponseHeaders').call(xhr)));
    return headers;
  };

  /** Whether it came to its end: a listener may give the request up, or open
   *  another. Once loaded its end is told all the same, as the browser does. */
  const play = (life: MockLife): boolean => {
    const turn = {};
    playing = turn;
    for (const step of life) {
      if (typeof step === 'number') mockState = step;
      const loaded = mocked && mockState! >= LOADING ? mocked.text.length : 0;
      xhr.dispatchEvent(typeof step === 'number' ? new Event('readystatechange') : new ProgressEvent(step, { loaded }));
      if (playing !== turn && step !== 'load') return false;
    }
    return true;
  };

  const abortMock = (): void => {
    const pending = mocked && mockState !== DONE;
    clearTimeout(timer);
    mocked = said = playing = undefined;
    if (!pending || play(GIVEN_UP)) mockState = 0;
  };

  const shownHeaders: Shown = {
    getResponseHeader: () => {
      const now = headersNow();
      return now ? (name) => now.get(name) : own('getResponseHeader');
    },
    getAllResponseHeaders: () => {
      const now = headersNow();
      if (!now) return own('getAllResponseHeaders');
      return () => [...now].map(([name, value]) => `${name}: ${value}\r\n`).join('');
    },
  };
  const shownWhole: Shown = {
    readyState: () => mockState ?? own('readyState'),
    status: () => whole()?.status ?? own('status'),
    statusText: () => whole()?.statusText ?? own('statusText'),
    responseURL: () => whole()?.responseURL ?? own('responseURL'),
    responseType: () => type,
    response: () => {
      const reply = whole();
      return reply ? reply.response() : isText() ? '' : null;
    },
    // Where the page asked for no text or no document, the browser's own throws.
    responseText: () => (isText() ? (whole()?.text ?? '') : own('responseText')),
    responseXML: () => (type === '' || type === 'document' ? (whole()?.document() ?? null) : own('responseXML')),
    abort: () => (mockState === undefined ? own('abort') : abortMock),
  };
  // What the page itself put on this XHR, now or later, stays the page's.
  const put: string[] = [];
  const show = (shown: Shown): void => {
    for (const [name, get] of Object.entries(shown)) {
      if (Object.hasOwn(xhr, name)) continue;
      const set = (value: never): void => {
        if (name === 'responseType') type = value;
        else Object.defineProperty(xhr, name, { configurable: true, writable: true, value });
      };
      Object.defineProperty(xhr, name, { configurable: true, get, set });
      put.push(name);
    }
  };
  show(shownHeaders);

  /** A rule has more than headers to change, so the reply is shown once it is whole. */
  let isWhole = false;
  const takeWhole = (): void => {
    if (isWhole) return;
    isWhole = true;
    type = xhr.responseType;
    // What is not text is taken as bytes: a rule reads them as text, and a reply
    // no rule changes is still given whole.
    asBytes = !isText();
    if (asBytes) xhr.responseType = 'arraybuffer';
    show(shownWhole);
  };

  /** A rule acts on every reply, also one its page never reads. */
  const atLoad = (): void => {
    headersNow();
  };
  xhr.addEventListener('load', atLoad);

  return {
    change(change) {
      takeWhole();
      changes.push(change);
    },
    changeHeaders(change) {
      headersChanges.push(change);
    },
    mock(reply) {
      takeWhole();
      mocked = reply;
      mockState = own('readyState');
      if (!async) play(ANSWER_AT_ONCE);
      else if (play(['loadstart'])) timer = setTimeout(play, MOCK_ANSWER_MS, ANSWER);
    },
    giveUp() {
      takeWhole();
      mockState = OPENED;
      if (play(['loadstart', ...GIVEN_UP])) mockState = 0;
    },
    release(reopen) {
      clearTimeout(timer);
      playing = undefined;
      xhr.removeEventListener('load', atLoad);
      for (const name of put) Reflect.deleteProperty(xhr, name);
      reopen();
      if (asBytes) xhr.responseType = type;
      // The browser never sent the mock: to it the XHR was open all along.
      if (mockState !== undefined && mockState !== OPENED) xhr.dispatchEvent(new Event('readystatechange'));
    },
  };
}
