/** The page's XHR, looking up the standing rules when a request is sent. */

import type { XhrBody, XhrRequest } from './request-actions';
import type { RequestRules } from './request-rules';

interface Opened {
  url: string;
  method: string;
  /** By name in lower case, as last set; kept only where a rule reads them. */
  headers?: Map<string, string>;
}

export function patchXhr(rules: RequestRules): void {
  const page = XMLHttpRequest.prototype;
  const { open, send, setRequestHeader } = page;
  const openedAs = new WeakMap<XMLHttpRequest, Opened>();

  const setHeader = (xhr: XMLHttpRequest, name: string, value: string): void => {
    openedAs.get(xhr)?.headers?.set(String(name).toLowerCase(), value);
    setRequestHeader.call(xhr, name, value);
  };

  page.open = function (this: XMLHttpRequest, method: string, url: string | URL, ...rest: unknown[]): void {
    Reflect.apply(open, this, [method, url, ...rest]);
    openedAs.set(this, {
      url: String(url),
      method: String(method),
      ...(rules.mergesRequestHeaders() ? { headers: new Map() } : {}),
    });
  };

  page.setRequestHeader = function (this: XMLHttpRequest, name: string, value: string): void {
    setHeader(this, name, value);
  };

  page.send = function (this: XMLHttpRequest, ...args: [XhrBody?]): void {
    const opened = openedAs.get(this);
    const actions = opened?.url ? rules.takenBy(opened.url, opened.method) : [];
    if (!opened || actions.length === 0) {
      Reflect.apply(send, this, args);
      return;
    }
    const request: XhrRequest = {
      xhr: this,
      url: opened.url,
      method: opened.method,
      header: (name) => opened.headers?.get(name.toLowerCase()) ?? '',
      setHeader: (name, value) => setHeader(this, name, value),
    };
    const from = (at: number, body: XhrBody): void => {
      const acting = actions[at];
      if (acting) acting.send(request, body, (next) => from(at - 1, next));
      else send.call(this, body);
    };
    from(actions.length - 1, args[0]);
  };
}
