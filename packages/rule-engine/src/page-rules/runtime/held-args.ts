/**
 * What a held call was asked with. The browser reads it when the call is made; a
 * page may change it, or where its addresses start from, while the call waits.
 */

import { type FetchArgs, requestIn } from './request-actions';

/** A body as it is now; what cannot be changed is handed on as it is. */
export function bodyNow<B>(body: B): B {
  if (body instanceof FormData) {
    const copy = new FormData();
    for (const [name, value] of body) copy.append(name, value);
    return copy as B;
  }
  if (body instanceof URLSearchParams) return new URLSearchParams(body) as B;
  return body instanceof ArrayBuffer || ArrayBuffer.isView(body) ? structuredClone(body) : body;
}

/** Hands back what the call goes on with. Throws where the browser refuses the page's `Request`. */
export function argsNow(args: FetchArgs): () => FetchArgs {
  if (requestIn(args)) {
    const own = new Request(...args);
    return () => [own];
  }
  const [input, init] = args;
  const url = String(input);
  const base = document.baseURI;
  const { headers } = init ?? {};
  const options = init && {
    ...init,
    ...(headers ? { headers: headers instanceof Headers ? new Headers(headers) : structuredClone(headers) } : {}),
    body: bodyNow(init.body),
  };
  return () => [document.baseURI === base ? url : new URL(url, base).href, options];
}
