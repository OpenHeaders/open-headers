/** The page's XHR, looking up the standing rules when a request is sent. */

import type { XhrBody, XhrRequest } from './request-actions';
import type { RequestRules } from './request-rules';
import { type HeldReply, holdReply } from './xhr-reply';

interface Opened {
  args: [method: string, url: string, ...rest: unknown[]];
  /** The headers set so far, by name in lower case; kept only where a rule reads them. */
  headers?: Map<string, { name: string; value: string }>;
  /** Held where a rule mocks or rewrites it. */
  reply?: HeldReply;
}

export function patchXhr(rules: RequestRules): void {
  const page = XMLHttpRequest.prototype;
  const { open, send, setRequestHeader } = page;
  const openedAs = new WeakMap<XMLHttpRequest, Opened>();

  page.open = function (this: XMLHttpRequest, method: string, url: string | URL, ...rest: unknown[]): void {
    const reopen = (): void => Reflect.apply(open, this, [method, url, ...rest]);
    const held = openedAs.get(this)?.reply;
    if (held) held.release(reopen);
    else reopen();
    openedAs.set(this, {
      args: [String(method), String(url), ...rest],
      ...(rules.mergesRequestHeaders() ? { headers: new Map() } : {}),
    });
  };

  page.setRequestHeader = function (this: XMLHttpRequest, name: string, value: string): void {
    setRequestHeader.call(this, name, value);
    const headers = openedAs.get(this)?.headers;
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

  page.send = function (this: XMLHttpRequest, ...args: [XhrBody?]): void {
    const opened = openedAs.get(this);
    const [method, url, ...rest] = opened?.args ?? ['', ''];
    const actions = url ? rules.takenBy(url, method) : [];
    if (!opened || actions.length === 0) {
      Reflect.apply(send, this, args);
      return;
    }
    const async = rest.length === 0 || Boolean(rest[0]);
    const reply = (): HeldReply => {
      opened.reply ??= holdReply(this, url, async);
      return opened.reply;
    };
    const request: XhrRequest = {
      url,
      method,
      async,
      header: (name) => opened.headers?.get(name.toLowerCase())?.value ?? '',
      setHeader: (name, value) => setHeader(this, opened, name, value),
      change: (change) => reply().change(change),
      mock: (mocked) => reply().mock(mocked),
    };
    const from = (at: number, body: XhrBody): void => {
      // Opened for another request while a rule held this one.
      if (openedAs.get(this) !== opened) return;
      const acting = actions[at];
      if (acting) acting.send(request, body, (next) => from(at - 1, next));
      else send.call(this, body);
    };
    from(actions.length - 1, args[0]);
  };
}
