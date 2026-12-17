/** Adds to the headers the page sends, and to those of the reply it reads. */

import type { HeaderMergePageRule, PageHeaderMerge } from '../types';
import { replyMatches } from './gates';
import type { PageTools, RequestActions } from './request-actions';

function merged(existing: string, { value, separator }: PageHeaderMerge): string {
  return existing.trim() ? existing + separator + value : value;
}

export function headerMergeActions(rule: HeaderMergePageRule, { reports }: PageTools): RequestActions {
  const { uid, requestMerges, responseMerges } = rule;
  const fire = (url: string): void => reports.fire(uid, url, 'header-merge');

  return {
    async fetch({ url }, args, next) {
      let out = args;
      if (requestMerges.length > 0) {
        fire(url);
        const headers = new Headers(args[1]?.headers);
        for (const merge of requestMerges) {
          headers.set(merge.headerName, merged(headers.get(merge.headerName) ?? '', merge));
        }
        out = [args[0], { ...args[1], headers }];
      }
      const reply = await next(out);
      if (responseMerges.length === 0 || !replyMatches(rule.reply, url, (name) => reply.headers.get(name)))
        return reply;
      fire(url);
      const headers = new Headers(reply.headers);
      for (const merge of responseMerges) {
        headers.set(merge.headerName, merged(headers.get(merge.headerName) ?? '', merge));
      }
      return new Response(reply.body, { status: reply.status, statusText: reply.statusText, headers });
    },
    send(request, body, next) {
      // XHR has no way to change a reply's headers: the request's alone.
      if (requestMerges.length > 0) {
        fire(request.url);
        for (const merge of requestMerges) {
          request.setHeader(merge.headerName, merged(request.header(merge.headerName), merge));
        }
      }
      next(body);
    },
  };
}
