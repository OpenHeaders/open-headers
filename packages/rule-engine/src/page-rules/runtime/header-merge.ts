/** Adds to the headers the page sends, and to those of the reply it reads. */

import type { HeaderMergePageRule, PageHeaderMerge } from '../types';
import { isHidden, replyMatches } from './gates';
import { type FetchArgs, type PageTools, type RequestActions, requestIn } from './request-actions';

function merged(existing: string, { value, separator }: PageHeaderMerge): string {
  return existing.trim() ? existing + separator + value : value;
}

function mergeInto(headers: Headers, merges: readonly PageHeaderMerge[]): Headers {
  for (const merge of merges) {
    headers.set(merge.headerName, merged(headers.get(merge.headerName) ?? '', merge));
  }
  return headers;
}

export function headerMergeActions(rule: HeaderMergePageRule, { reports }: PageTools): RequestActions {
  const { uid, requestMerges, responseMerges } = rule;
  const fire = (url: string): void => reports.fire(uid, url, 'header-merge');

  const withMerges = (args: FetchArgs): FetchArgs => {
    if (requestIn(args)) {
      // A `Request` keeps everything else it was made with.
      const own = new Request(...args);
      mergeInto(own.headers, requestMerges);
      return [own];
    }
    const [input, init] = args;
    return [input, { ...init, headers: mergeInto(new Headers(init?.headers), requestMerges) }];
  };

  /** The reply's headers with the rule's own added; `undefined` where it does not take the reply. */
  const replyHeaders = (url: string, real: Headers): Headers | undefined => {
    if (!replyMatches(rule.reply, url, (name) => real.get(name))) return undefined;
    fire(url);
    return mergeInto(new Headers(real), responseMerges);
  };

  return {
    async fetch({ url }, args, next) {
      let out = args;
      if (requestMerges.length > 0) {
        fire(url);
        out = withMerges(args);
      }
      const reply = await next(out);
      if (responseMerges.length === 0 || isHidden(reply)) return reply;
      const { status, statusText } = reply;
      const headers = replyHeaders(url, reply.headers);
      return headers ? new Response(reply.body, { status, statusText, headers }) : reply;
    },
    send(request, body, next) {
      if (requestMerges.length > 0) {
        fire(request.url);
        for (const merge of requestMerges) {
          request.setHeader(merge.headerName, merged(request.header(merge.headerName), merge));
        }
      }
      if (responseMerges.length > 0) request.changeHeaders((real) => replyHeaders(request.url, real));
      next(body);
    },
  };
}
