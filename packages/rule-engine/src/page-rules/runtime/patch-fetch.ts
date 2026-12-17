/** The page's `fetch`, looking up the standing rules at each call. */

import type { FetchArgs, PageRequest } from './request-actions';
import type { RequestRules } from './request-rules';

function requestOf([input, init]: FetchArgs): PageRequest {
  const request = typeof input === 'object' && input !== null && 'url' in input ? input : undefined;
  return { url: String(request?.url ?? input ?? ''), method: String(init?.method ?? request?.method ?? 'GET') };
}

/** What the call is for and who takes it; `undefined` sends it on as it came —
 *  also where the page's arguments cannot be read, which the browser then says. */
function taken(rules: RequestRules, args: FetchArgs) {
  try {
    const request = requestOf(args);
    const actions = rules.takenBy(request.url, request.method);
    return actions.length > 0 ? { request, actions } : undefined;
  } catch {
    return undefined;
  }
}

export function patchFetch(rules: RequestRules): void {
  const original = window.fetch;

  window.fetch = function fetch(this: unknown, ...args: FetchArgs): Promise<Response> {
    const found = rules.any() ? taken(rules, args) : undefined;
    if (!found) return Reflect.apply(original, this, args);

    const { request, actions } = found;
    const from = (at: number, out: FetchArgs): Promise<Response> => {
      const acting = actions[at];
      return acting ? acting.fetch(request, out, (next) => from(at - 1, next)) : Reflect.apply(original, this, out);
    };
    try {
      return from(actions.length - 1, args);
    } catch (error) {
      return Promise.reject(error);
    }
  };
}
