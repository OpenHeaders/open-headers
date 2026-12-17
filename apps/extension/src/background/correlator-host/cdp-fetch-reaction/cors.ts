/**
 * What the browser asks of a reply before a page of another origin may read it.
 * A reply made up at the network layer has no server behind it to say so, and
 * where it does not the page is refused a reply its rule was to give.
 */

import type { CdpFulfillResponse, CdpHeaderEntry, CdpRequestPaused } from '@openheaders/oracle/correlator-cdp';

type Asked = CdpRequestPaused['request'];

function headerOf({ headers }: Asked, name: string): string | undefined {
  return Object.entries(headers ?? {}).find(([each]) => each.toLowerCase() === name)?.[1];
}

/** The origin of a page that asks another one; a page reads its own origin's
 *  replies without a word. */
function foreignOriginOf(request: Asked): string | undefined {
  const origin = headerOf(request, 'origin');
  return origin !== undefined && origin !== new URL(request.url).origin ? origin : undefined;
}

/** `headers` with what lets the asking page read them all. What the rule itself
 *  says of it stands. */
export function readableByPage(request: Asked, headers: readonly CdpHeaderEntry[]): CdpHeaderEntry[] {
  const origin = foreignOriginOf(request);
  if (origin === undefined) return [...headers];
  const said = new Set(headers.map(({ name }) => name.toLowerCase()));
  const allowed: CdpHeaderEntry[] = [
    { name: 'Access-Control-Allow-Origin', value: origin },
    { name: 'Access-Control-Allow-Credentials', value: 'true' },
    { name: 'Access-Control-Expose-Headers', value: headers.map(({ name }) => name).join(', ') },
  ];
  return [...headers, ...allowed.filter(({ name }) => !said.has(name.toLowerCase()))];
}

/**
 * The method of the request the browser asks leave for, where this is that
 * question (a CORS preflight). The page never sent it, so it is no rule's.
 */
export function methodAskedLeaveFor(request: Asked): string | undefined {
  return request.method === 'OPTIONS' ? headerOf(request, 'access-control-request-method') : undefined;
}

/** Leave given to send a request that will not reach its server. */
export function buildLeave({ requestId, request }: CdpRequestPaused): CdpFulfillResponse {
  const headers = headerOf(request, 'access-control-request-headers');
  return {
    requestId,
    responseCode: 204,
    responseHeaders: [
      { name: 'Access-Control-Allow-Origin', value: headerOf(request, 'origin') ?? '*' },
      { name: 'Access-Control-Allow-Credentials', value: 'true' },
      { name: 'Access-Control-Allow-Methods', value: methodAskedLeaveFor(request) ?? '*' },
      ...(headers === undefined ? [] : [{ name: 'Access-Control-Allow-Headers', value: headers }]),
    ],
  };
}
