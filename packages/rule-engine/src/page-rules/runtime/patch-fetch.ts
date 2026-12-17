/** The page's `fetch`, looking up the standing rules at each call. */

import { argsNow } from './held-args';
import { type Hold, heldWhileWanted } from './hold';
import { type FetchArgs, type PageRequest, requestIn, signalOf } from './request-actions';
import type { RequestRules } from './request-rules';

function requestOf(args: FetchArgs): PageRequest {
  const [input, init] = args;
  const request = requestIn(args);
  return { url: String(request?.url ?? input ?? ''), method: String(init?.method ?? request?.method ?? 'GET') };
}

/** What the call is for and who takes it; `undefined` sends it on as it came —
 *  also where the page gave it up already, or its arguments cannot be read,
 *  which the browser then says. */
function taken(rules: RequestRules, args: FetchArgs) {
  try {
    const request = requestOf(args);
    const actions = rules.takenBy(request.url, request.method);
    return actions.length > 0 && !signalOf(args)?.aborted ? { request, actions } : undefined;
  } catch {
    return undefined;
  }
}

export function patchFetch(rules: RequestRules, hold: Hold): void {
  const original = window.fetch;

  const call = (page: unknown, args: FetchArgs): Promise<Response> => {
    const found = rules.any() ? taken(rules, args) : undefined;
    if (!found) return Reflect.apply(original, page, args);

    const { request, actions } = found;
    const from = (at: number, out: FetchArgs): Promise<Response> => {
      const acting = actions[at];
      return acting ? acting.fetch(request, out, (next) => from(at - 1, next)) : Reflect.apply(original, page, out);
    };
    try {
      return from(actions.length - 1, args);
    } catch (error) {
      return Promise.reject(error);
    }
  };

  window.fetch = function fetch(this: unknown, ...args: FetchArgs): Promise<Response> {
    // A call that asks for nothing is the browser's to refuse.
    const { length }: { length: number } = args;
    if (!hold.isOn() || length === 0) return call(this, args);
    try {
      const later = argsNow(args);
      return heldWhileWanted(signalOf(args), hold.until).then(() => call(this, later()));
    } catch (error) {
      return Promise.reject(error);
    }
  };
}
