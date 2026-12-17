/** The page's XHR, looking up the standing rules when a request is sent. */

import { absoluteUrl } from './gates';
import { bodyNow } from './held-args';
import type { Hold, Wait } from './hold';
import type { XhrBody, XhrRequest } from './request-actions';
import type { RequestRules } from './request-rules';
import { type HeldReply, holdReply } from './xhr-reply';

interface Opened {
  args: [method: string, url: string, ...rest: unknown[]];
  /** The headers set so far, by name in lower case; kept only where a rule reads them. */
  headers?: Map<string, { name: string; value: string }>;
  /** Held where a rule mocks or changes it. */
  reply?: HeldReply;
  /** Sent by the page and not by the browser yet; `over` once the page has given it up. */
  held?: 'waiting' | 'over';
}

/** The browser refuses these once a request is on its way; to it a held one is not. */
function refuseOnceSent(opened: Opened | undefined): void {
  if (opened?.held) throw new DOMException("The object's state must be OPENED.", 'InvalidStateError');
}

export function patchXhr(rules: RequestRules, awaited: Hold): void {
  const page = XMLHttpRequest.prototype;
  const { open, send, setRequestHeader, abort } = page;
  const openedAs = new WeakMap<XMLHttpRequest, Opened>();

  const isAsync = ({ args }: Opened): boolean => args.length < 3 || Boolean(args[2]);
  const replyOf = (xhr: XMLHttpRequest, opened: Opened): HeldReply => {
    opened.reply ??= holdReply(xhr, opened.args[1], isAsync(opened));
    return opened.reply;
  };
  const hold = (xhr: XMLHttpRequest, opened: Opened, wait: Wait, goOn: () => void): void => {
    opened.held = 'waiting';
    wait(() => {
      if (openedAs.get(xhr) !== opened || opened.held !== 'waiting') return;
      opened.held = undefined;
      goOn();
    });
  };

  page.open = function (this: XMLHttpRequest, method: string, url: string | URL, ...rest: unknown[]): void {
    const reopen = (): void => Reflect.apply(open, this, [method, url, ...rest]);
    const held = openedAs.get(this)?.reply;
    if (held) held.release(reopen);
    else reopen();
    openedAs.set(this, {
      args: [String(method), String(url), ...rest],
      ...(rules.mergesRequestHeaders() || awaited.isOn() ? { headers: new Map() } : {}),
    });
  };

  page.setRequestHeader = function (this: XMLHttpRequest, name: string, value: string): void {
    const opened = openedAs.get(this);
    refuseOnceSent(opened);
    setRequestHeader.call(this, name, value);
    const headers = opened?.headers;
    if (!headers) return;
    const key = String(name).toLowerCase();
    const before = headers.get(key);
    headers.set(key, { name, value: before ? `${before.value}, ${value}` : String(value) });
  };

  /** The browser only ever adds to a header already set: one given another
   *  value takes the opening anew, with every header as it now is. */
  const setHeader = (xhr: XMLHttpRequest, { args, headers }: Opened, name: string, value: string): void => {
    const key = name.toLowerCase();
    const isSet = headers?.has(key);
    headers?.set(key, { name, value });
    if (!headers || !isSet) {
      setRequestHeader.call(xhr, name, value);
      return;
    }
    Reflect.apply(open, xhr, args);
    for (const header of headers.values()) setRequestHeader.call(xhr, header.name, header.value);
  };

  const sendNow = (xhr: XMLHttpRequest, args: [XhrBody?]): void => {
    const opened = openedAs.get(xhr);
    const [method, url] = opened?.args ?? ['', ''];
    const actions = url ? rules.takenBy(url, method) : [];
    if (!opened || actions.length === 0) {
      Reflect.apply(send, xhr, args);
      return;
    }
    const request: XhrRequest = {
      url,
      method,
      async: isAsync(opened),
      header: (name) => opened.headers?.get(name.toLowerCase())?.value ?? '',
      setHeader: (name, value) => setHeader(xhr, opened, name, value),
      change: (change) => replyOf(xhr, opened).change(change),
      changeHeaders: (change) => replyOf(xhr, opened).changeHeaders(change),
      mock: (mocked) => replyOf(xhr, opened).mock(mocked),
      hold: (wait, goOn) => hold(xhr, opened, wait, goOn),
    };
    const from = (at: number, body: XhrBody): void => {
      const acting = actions[at];
      if (acting) acting.send(request, body, (next) => from(at - 1, next));
      else send.call(xhr, body);
    };
    from(actions.length - 1, args[0]);
  };

  const waitOf = (opened: Opened): Wait | undefined => {
    // The page waits inside `send` for a synchronous one: it cannot be held.
    if (!awaited.isOn() || !isAsync(opened)) return undefined;
    const [method, url] = opened.args;
    return awaited.waitFor('requests', absoluteUrl(url), method.toUpperCase());
  };

  page.send = function (this: XMLHttpRequest, ...args: [XhrBody?]): void {
    const opened = openedAs.get(this);
    refuseOnceSent(opened);
    const wait = opened && waitOf(opened);
    if (!opened || !wait) {
      sendNow(this, args);
      return;
    }
    const body = bodyNow(args[0]);
    hold(this, opened, wait, () => sendNow(this, [body]));
  };

  page.abort = function (this: XMLHttpRequest): void {
    const opened = openedAs.get(this);
    if (opened?.held !== 'waiting') {
      abort.call(this);
      return;
    }
    opened.held = 'over';
    replyOf(this, opened).giveUp();
  };
}
