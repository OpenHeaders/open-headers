/**
 * The rule matrix as data: which rules stand, which requests each is tried on,
 * and what is RIGHT for each, worked out here from what the rule says. Nothing
 * in it is read off a build of the extension.
 *
 * A cell is one rule on an address of its own, so hundreds stand at once and
 * none meets another's request. Its probes are the requests it is tried on, with
 * whether the rule's conditions take each. What a page sees and what the server
 * got are put side by side as {@link Facts}: a request is `ran` when they are
 * exactly what the rule makes of a plain one, `plain` when they are untouched,
 * and anything else is said as it is.
 */

export const DOMAIN = 'openheaders.io';
export const OTHER_SITE = 'openheaders.net';
export const PAGE_HOST = `page.${DOMAIN}`;
export const FAR_HOST = `frame.${OTHER_SITE}`;
export const SECOND_PORT = 8080;
export const DELAY_MS = 500;
/** Under the delay: a timer may come a little early by the page's clock. */
const HELD_MS = DELAY_MS - 20;

export type Mode = 'plain' | 'debug';
export type From = 'page' | 'near' | 'far' | 'worker';
export type When = 'first' | 'soon' | 'later' | 'leaving';
export type How =
  | 'fetch'
  | 'request'
  | 'xhr'
  | 'xhr:json'
  | 'xhr:blob'
  | 'xhr:arraybuffer'
  | 'ws'
  | 'sse'
  | 'image'
  | 'script'
  | 'style'
  | 'media'
  | 'frame'
  | 'page';

export interface Condition {
  type: string;
  values: string[];
  headerName?: string;
}

export interface RuleSpec {
  name: string;
  type: string;
  enabled: boolean;
  conditions: Condition[];
  action: Record<string, unknown>;
}

/** A request as the playground's page is handed it. */
export interface Item {
  key: string;
  from: From;
  when: When;
  how: How;
  url: string;
  method: string;
  headers?: Record<string, string>;
  body?: string;
}

/** What the page got back. */
export interface PageSaw {
  at: number;
  took: number;
  /** From the call to the browser being handed the request; absent where it was handed none. */
  waited?: number;
  error?: string;
  status?: number;
  headers?: { flag: string | null; made: string | null; judge: string | null; type: string | null };
  text?: string;
  messages?: string[];
  said?: string;
}

/** One request as it reached the server. */
export interface Arrival {
  method: string;
  host: string;
  path: string;
  headers: Record<string, string>;
  body: string;
}

// ── What came of a request ───────────────────────────────────────

/** Absent = not to be seen by this way of asking. */
export interface Facts {
  failed?: boolean;
  held?: boolean;
  status?: number;
  said?: string;
  /** The body the server says it got, as the page reads it. */
  echoed?: string;
  type?: string | null;
  flag?: string | null;
  made?: string | null;
  messages?: string[];
  arrivals?: number;
  sentBody?: string;
  accept?: string;
  sentMade?: string;
  forwarded?: string;
  hasLanguage?: boolean;
  moved?: boolean;
  query?: string | null;
}

const isCall = (how: How): boolean => how === 'fetch' || how === 'request' || how.startsWith('xhr');

const PLAIN_BODY = 'plain';
const GRAPHQL_BODY = '{"operationName":"Quote","query":"query Quote { quote }"}';

/** A request no rule touches, seen in full. */
export function plainFacts(item: Item): Facts {
  const { how, body } = item;
  const atServer: Facts = {
    arrivals: 1,
    hasLanguage: true,
    moved: false,
    query: null,
    ...(isCall(how) ? { sentBody: body, accept: 'text/plain' } : {}),
  };
  if (item.when === 'leaving') return atServer;
  const answered: Facts = { ...atServer, ...(isCall(how) ? { held: false } : {}) };
  if (isCall(how)) {
    return {
      ...answered,
      status: 200,
      said: 'plain',
      echoed: body,
      type: 'application/json',
      flag: 'on, beta',
      made: null,
    };
  }
  if (how === 'ws') return { ...answered, messages: ['plain', 'echo:ask'] };
  if (how === 'sse') return { ...answered, messages: ['plain', 'last'] };
  if (how === 'script' || how === 'frame' || how === 'page') return { ...answered, said: 'plain' };
  return answered;
}

/** What was seen of a request, in the shape of {@link plainFacts}. */
export function factsOf(item: Item, page: PageSaw | undefined, arrivals: readonly Arrival[]): Facts {
  const { how } = item;
  const [arrival] = arrivals;
  const url = arrival ? new URL(arrival.path, 'http://server') : undefined;
  const atServer: Facts = {
    arrivals: arrivals.length,
    ...(arrival && url
      ? {
          hasLanguage: arrival.headers['accept-language'] !== undefined,
          moved: url.pathname.endsWith('/moved'),
          query: url.searchParams.get('made'),
          ...(arrival.headers['x-made'] === undefined ? {} : { sentMade: arrival.headers['x-made'] }),
          ...(arrival.headers['x-forwarded-for'] === undefined
            ? {}
            : { forwarded: arrival.headers['x-forwarded-for'] }),
          ...(isCall(how) ? { sentBody: arrival.body, accept: arrival.headers.accept } : {}),
        }
      : {}),
  };
  if (item.when === 'leaving') return atServer;
  if (!page) return { ...atServer, failed: true, said: 'nothing was told of it' };
  if (page.error) return { ...atServer, failed: true, ...(page.error === 'no answer' ? { said: 'no answer' } : {}) };
  // Held is what a rule holds: the browser's own queue for a host, six at a time, comes after it was handed the call.
  const answered: Facts = { ...atServer, ...(isCall(how) ? { held: (page.waited ?? page.took) >= HELD_MS } : {}) };
  if (isCall(how)) {
    const reply = readReply(page.text);
    return {
      ...answered,
      status: page.status,
      ...reply,
      type: page.headers?.type ?? null,
      flag: page.headers?.flag ?? null,
      made: page.headers?.made ?? null,
    };
  }
  if (page.messages) return { ...answered, messages: page.messages };
  if (how === 'script' || how === 'frame' || how === 'page') return { ...answered, said: page.said ?? '(nothing)' };
  return answered;
}

function readReply(text: string | undefined): Facts {
  try {
    const { said, body } = JSON.parse(text ?? '') as { said?: string; body?: string };
    return { said, ...(body === undefined ? {} : { echoed: body }) };
  } catch {
    return { said: text };
  }
}

/** The facts that differ, as a line. */
export function differenceOf(expected: Facts, actual: Facts): string {
  const names = [...new Set([...Object.keys(expected), ...Object.keys(actual)])] as Array<keyof Facts>;
  return names
    .filter((name) => JSON.stringify(expected[name]) !== JSON.stringify(actual[name]))
    .map((name) => `${name}: ${JSON.stringify(actual[name])} for ${JSON.stringify(expected[name])}`)
    .join('; ');
}

// ── The rule variants ────────────────────────────────────────────

/** Where a rule acts: the browser's own engine, the page's script, or — in Debug mode — the network layer. */
type Plane = 'browser' | 'page' | 'page, network in Debug mode' | 'network in Debug mode alone';

export interface Variant {
  name: string;
  type: string;
  plane: Plane;
  hows: How[];
  /** What the page sends where that is not a plain text. */
  body?: string;
  action(how: How): Record<string, unknown>;
  /** A plain request's facts as the rule makes them. */
  changed(plain: Facts, how: How): Facts;
  /** The same where the rule acts once the reply's headers are there: the request has reached the server by then. */
  changedByReply?(plain: Facts, how: How): Facts;
  /** Done before there is a reply: a condition on the reply can never be met. */
  isBeforeReply: boolean;
  /** A header rule with the same conditions stands beside it and says what the browser takes. */
  isJudged: boolean;
}

const CALLS: How[] = ['fetch', 'request', 'xhr', 'xhr:json', 'xhr:blob', 'xhr:arraybuffer'];
const EVERY_WAY: How[] = ['fetch', 'request', 'xhr', 'ws', 'sse', 'image', 'script', 'style', 'media', 'frame'];
const WITHOUT_SOCKETS = EVERY_WAY.filter((how) => how !== 'ws');

const headers = (requestHeaders: object[], responseHeaders: object[] = []): Record<string, unknown> => ({
  requestHeaders,
  responseHeaders,
});
const reply = (more: Record<string, unknown>): Record<string, unknown> => ({
  responseSource: 'network',
  statusCode: 0,
  contentType: '',
  bodyType: 'static',
  responseBody: '{"said":"ran"}',
  responseHeaders: {},
  resourceType: 'rest',
  ...more,
});
const request = (more: Record<string, unknown>): Record<string, unknown> => ({
  bodyType: 'static',
  resourceType: 'rest',
  requestBody: 'ran',
  ...more,
});
const QUOTE_ALONE = {
  resourceType: 'graphql',
  graphqlFilter: { key: 'operationName', operator: 'Equals', value: 'Quote' },
};

/** A reply's body by what asks for it. */
function replyBody(how: How): string {
  if (how === 'script') return "matrixSays(document.currentScript.dataset.key, 'ran');";
  if (how === 'frame' || how === 'page') {
    return `<!doctype html><p id="said">ran</p><script>parent !== window && parent.postMessage({ matrixKey: location.pathname.split('/')[4], said: 'ran' }, '*')</script>`;
  }
  return '{"said":"ran"}';
}

/** Nothing reached the server: what it would have said is not there. */
function unsent(facts: Facts): Facts {
  const { hasLanguage, moved, query, sentBody, accept, ...rest } = facts;
  return { ...rest, arrivals: 0 };
}

/** The request has been made; its reply is not given to the page. */
function unanswered({ status, said, echoed, type, flag, made, messages, held, ...atServer }: Facts): Facts {
  return atServer;
}

/** Sent once as it was, then again by the browser to where the rule says, as a GET. */
function sentAnew(facts: Facts): Facts {
  return { ...facts, arrivals: 2, ...(facts.echoed === undefined ? {} : { echoed: '' }) };
}

const withoutEcho = ({ echoed, ...rest }: Facts): Facts => rest;

const IN_BROWSER = { plane: 'browser', isBeforeReply: false } as const;
const IN_PAGE = { plane: 'page', isBeforeReply: true, isJudged: true } as const;
const IN_EITHER = { plane: 'page, network in Debug mode', isBeforeReply: true, isJudged: true } as const;

export const VARIANTS: Variant[] = [
  {
    name: 'header, override',
    type: 'header',
    ...IN_BROWSER,
    isBeforeReply: true,
    isJudged: true,
    hows: EVERY_WAY,
    action: () => headers([{ operation: 'override', headerName: 'X-Made', value: 'ran' }]),
    changed: (plain) => ({ ...plain, sentMade: 'ran' }),
  },
  {
    name: 'header, append',
    type: 'header',
    ...IN_BROWSER,
    isBeforeReply: true,
    isJudged: false,
    hows: EVERY_WAY,
    action: () => headers([{ operation: 'add', headerName: 'X-Forwarded-For', value: 'ran' }]),
    changed: (plain) => ({ ...plain, forwarded: 'ran' }),
  },
  {
    name: 'header, remove',
    type: 'header',
    ...IN_BROWSER,
    isBeforeReply: true,
    isJudged: false,
    hows: EVERY_WAY,
    action: () => headers([{ operation: 'remove', headerName: 'Accept-Language' }]),
    changed: (plain) => ({ ...plain, hasLanguage: false }),
  },
  {
    name: 'header, of the reply',
    type: 'header',
    ...IN_BROWSER,
    isJudged: false,
    hows: CALLS,
    action: () => headers([], [{ operation: 'override', headerName: 'X-Made', value: 'ran' }]),
    changed: (plain) => ({ ...plain, made: 'ran' }),
  },
  {
    name: 'header, merge',
    type: 'header',
    ...IN_PAGE,
    hows: CALLS,
    action: () => headers([{ operation: 'merge', headerName: 'Accept', value: 'ran' }]),
    changed: (plain) => ({ ...plain, accept: 'text/plain, ran' }),
  },
  {
    name: 'header, merge into the reply',
    type: 'header',
    ...IN_PAGE,
    isBeforeReply: false,
    hows: CALLS,
    action: () => headers([], [{ operation: 'merge', headerName: 'X-Flag', value: 'ran' }]),
    changed: (plain) => ({ ...plain, flag: plain.flag ? `${plain.flag}, ran` : 'ran' }),
  },
  {
    name: 'block',
    type: 'block',
    ...IN_BROWSER,
    isJudged: false,
    hows: EVERY_WAY,
    action: () => ({}),
    // The browser draws a page of its own in a frame whose document is blocked.
    changed: (_, how) => ({ arrivals: 0, ...(how === 'frame' ? { said: '(nothing)' } : { failed: true }) }),
    changedByReply: (plain, how) => ({
      ...unanswered(plain),
      ...(how === 'frame' ? { said: '(nothing)' } : { failed: true }),
    }),
  },
  {
    name: 'redirect',
    type: 'redirect',
    ...IN_BROWSER,
    isJudged: false,
    hows: WITHOUT_SOCKETS,
    // Its target is its cell's: see `cellOf`.
    action: () => ({}),
    changed: (plain) => ({ ...plain, moved: true }),
    changedByReply: (plain) => ({ ...sentAnew(plain), moved: false }),
  },
  {
    name: 'query param',
    type: 'query-param',
    ...IN_BROWSER,
    isJudged: false,
    hows: WITHOUT_SOCKETS,
    action: () => ({ params: [{ param: 'made', operation: 'add', value: 'ran' }] }),
    changed: (plain) => ({ ...plain, query: 'ran' }),
    changedByReply: (plain) => ({ ...sentAnew(plain), query: null }),
  },
  {
    name: 'delay',
    type: 'delay',
    ...IN_PAGE,
    hows: ['fetch', 'request', 'xhr', 'xhr:json'],
    action: () => ({ delayMs: DELAY_MS }),
    changed: (plain) => ({ ...plain, held: true }),
  },
  {
    name: 'request body, static',
    type: 'request-body',
    ...IN_EITHER,
    hows: CALLS,
    action: () => request({}),
    changed: (plain) => ({ ...plain, sentBody: 'ran', echoed: 'ran' }),
  },
  {
    name: 'request body, scripted',
    type: 'request-body',
    ...IN_EITHER,
    hows: CALLS,
    action: () =>
      request({ bodyType: 'dynamic', requestBody: 'function modifyRequestBody(args) { return args.body + ">ran"; }' }),
    changed: (plain) => ({ ...plain, sentBody: 'plain>ran', echoed: 'plain>ran' }),
  },
  {
    name: 'request body, GraphQL',
    type: 'request-body',
    ...IN_EITHER,
    hows: CALLS,
    body: GRAPHQL_BODY,
    action: () => request(QUOTE_ALONE),
    changed: (plain) => ({ ...plain, sentBody: 'ran', echoed: 'ran' }),
  },
  {
    name: 'reply, static',
    type: 'response',
    ...IN_EITHER,
    isBeforeReply: false,
    hows: [...CALLS, 'script', 'frame'],
    action: (how) => reply({ responseBody: replyBody(how) }),
    changed: (plain) => ({ ...withoutEcho(plain), said: 'ran' }),
  },
  {
    name: 'reply, scripted',
    type: 'response',
    ...IN_EITHER,
    isBeforeReply: false,
    hows: CALLS,
    action: () =>
      reply({
        bodyType: 'dynamic',
        responseBody:
          'function modifyResponse(args) { return JSON.stringify(Object.assign({}, args.responseJSON, { said: "ran" })); }',
      }),
    changed: (plain) => ({ ...plain, said: 'ran' }),
  },
  {
    name: 'reply, GraphQL',
    type: 'response',
    ...IN_EITHER,
    isBeforeReply: false,
    hows: CALLS,
    body: GRAPHQL_BODY,
    action: () => reply(QUOTE_ALONE),
    changed: (plain) => ({ ...withoutEcho(plain), said: 'ran' }),
  },
  {
    name: 'mock, static',
    type: 'response',
    ...IN_EITHER,
    isJudged: false,
    hows: CALLS,
    action: () =>
      reply({
        responseSource: 'mock',
        statusCode: 201,
        contentType: 'application/json',
        responseHeaders: { 'X-Made': 'ran' },
      }),
    changed: (plain) => ({ ...withoutEcho(unsent(plain)), status: 201, said: 'ran', made: 'ran', flag: null }),
  },
  {
    name: 'mock, scripted',
    type: 'response',
    ...IN_EITHER,
    isJudged: false,
    hows: CALLS,
    action: () =>
      reply({
        responseSource: 'mock',
        statusCode: 200,
        contentType: 'application/json',
        bodyType: 'dynamic',
        responseBody:
          'function buildResponse(args) { return JSON.stringify({ said: "ran", body: args.requestBody }); }',
      }),
    changed: (plain) => ({ ...unsent(plain), said: 'ran', flag: null }),
  },
  {
    name: 'socket, modify',
    type: 'ws',
    ...IN_PAGE,
    hows: ['ws'],
    action: () => ({
      operation: 'modify',
      direction: 'receive',
      messageFilter: { matchType: 'contains', value: 'plain' },
      payload: 'ran',
    }),
    changed: (plain) => ({ ...plain, messages: ['ran', 'echo:ask'] }),
  },
  {
    name: 'socket, modify what is sent',
    type: 'ws',
    ...IN_PAGE,
    hows: ['ws'],
    action: () => ({ operation: 'modify', direction: 'send', payload: 'ran' }),
    changed: (plain) => ({ ...plain, messages: ['plain', 'echo:ran'] }),
  },
  {
    name: 'socket, inject',
    type: 'ws',
    ...IN_PAGE,
    hows: ['ws'],
    action: () => ({ operation: 'inject', direction: 'receive', payload: 'ran', injectTrigger: 'open' }),
    changed: (plain) => ({ ...plain, messages: ['ran', 'plain', 'echo:ask'] }),
  },
  {
    name: 'socket, drop',
    type: 'ws',
    ...IN_PAGE,
    hows: ['ws'],
    action: () => ({
      operation: 'drop',
      direction: 'receive',
      messageFilter: { matchType: 'contains', value: 'plain' },
    }),
    changed: (plain) => ({ ...plain, messages: ['echo:ask'] }),
  },
  {
    name: 'stream, modify',
    type: 'sse',
    ...IN_PAGE,
    hows: ['sse'],
    action: () => ({ operation: 'modify', messageFilter: { matchType: 'contains', value: 'plain' }, payload: 'ran' }),
    changed: (plain) => ({ ...plain, messages: ['ran', 'last'] }),
  },
  {
    name: 'stream, inject',
    type: 'sse',
    ...IN_PAGE,
    hows: ['sse'],
    action: () => ({ operation: 'inject', payload: 'ran', injectTrigger: 'open' }),
    changed: (plain) => ({ ...plain, messages: ['ran', 'plain', 'last'] }),
  },
  {
    name: 'stream, drop',
    type: 'sse',
    ...IN_PAGE,
    hows: ['sse'],
    action: () => ({ operation: 'drop', messageFilter: { matchType: 'contains', value: 'plain' } }),
    changed: (plain) => ({ ...plain, messages: ['last'] }),
  },
];

export function variantNamed(name: string): Variant {
  const found = VARIANTS.find((variant) => variant.name === name);
  if (!found) throw new Error(`no variant ${name}`);
  return found;
}

// ── The conditions ───────────────────────────────────────────────

/** A request a condition is tried on. */
interface Target {
  /** Whether the rule's conditions take it. */
  meets: boolean;
  host?: string;
  port?: number;
  /** What follows the key in the address. */
  rest: string;
  method?: string;
}

interface Place {
  token: string;
  number: number;
  how: How;
  from: From;
  /** The host the requests are sent from, and the site beside and across from it. */
  own: string;
  sameSite: string;
  otherSite: string;
}

export interface ConditionCase {
  name: string;
  /** Asks something of the reply. */
  isOfReply?: true;
  /** Ways of asking it says nothing about. */
  skips?(how: How): boolean;
  of(place: Place): { conditions: Condition[]; targets: Target[] };
}

const pattern = (value: string): Condition => ({ type: 'url-filter', values: [value] });
const is = (type: string, ...values: string[]): Condition => ({ type, values });

const isGetAlone = (how: How): boolean => !isCall(how);

/** A resource type as the editor names it; a document in a frame has no name there. */
function typeOf(how: How): string | undefined {
  if (isCall(how) || how === 'sse') return 'xhr';
  const names: Partial<Record<How, string>> = { ws: 'websocket', style: 'stylesheet', frame: undefined };
  return how in names ? names[how] : how;
}
const hasNoType = (how: How): boolean => typeOf(how) === undefined;
const otherType = (how: How): string => (typeOf(how) === 'font' ? 'image' : 'font');

const API = `api.${DOMAIN}`;
const schemeOf = (how: How): string => (how === 'ws' ? 'ws' : 'http');

/** The text the rule's address has, beside a condition of another kind. */
const atToken = ({ token }: Place): Condition => pattern(`/${token}/`);
const here = ({ token }: Place, meets: boolean, more: Partial<Target> = {}): Target => ({
  meets,
  rest: `${token}/x`,
  ...more,
});

const ofReply = (type: string, headerName: string, ...values: string[]): Condition => ({ type, headerName, values });

export const URL_CONDITIONS: ConditionCase[] = [
  {
    name: 'pattern: text',
    of: ({ token }) => ({
      conditions: [pattern(`${token}/users`)],
      targets: [
        { meets: true, rest: `${token}/users` },
        { meets: true, rest: `a/${token}/users?page=2` },
        { meets: false, rest: `${token}/user` },
      ],
    }),
  },
  {
    name: 'pattern: *',
    of: ({ token }) => ({
      conditions: [pattern(`*://*/${token}/*/end`)],
      targets: [
        { meets: true, rest: `${token}/a/end` },
        { meets: false, rest: `${token}/a/en` },
      ],
    }),
  },
  {
    name: 'pattern: | at the start',
    of: ({ token, how }) => ({
      conditions: [pattern(`|${schemeOf(how)}://${API}/*/${token}`)],
      targets: [
        { meets: true, host: API, rest: token },
        { meets: false, rest: `r?to=http://${API}/x/${token}` },
      ],
    }),
  },
  {
    name: 'pattern: | at the end',
    of: ({ token }) => ({
      conditions: [pattern(`/${token}/users|`)],
      targets: [
        { meets: true, rest: `${token}/users` },
        { meets: false, rest: `${token}/users?page=2` },
      ],
    }),
  },
  {
    name: 'pattern: ||',
    of: ({ token }) => ({
      conditions: [pattern(`||${DOMAIN}/*/${token}`)],
      targets: [
        { meets: true, host: API, rest: token },
        { meets: true, host: `eu.${API}`, rest: token },
        { meets: false, host: `api.my${DOMAIN}`, rest: token },
      ],
    }),
  },
  {
    name: 'pattern: ^',
    of: ({ token }) => ({
      conditions: [pattern(`/${token}^users^`)],
      targets: [
        { meets: true, rest: `${token}/users` },
        { meets: true, rest: `${token}?users=1` },
        { meets: false, rest: `${token}/users1` },
      ],
    }),
  },
  {
    name: 'pattern: a port',
    of: ({ token }) => ({
      conditions: [pattern(`${API}:${SECOND_PORT}/*/${token}`)],
      targets: [
        { meets: true, host: API, port: SECOND_PORT, rest: token },
        { meets: false, host: API, rest: token },
      ],
    }),
  },
  {
    name: 'pattern: the default port',
    of: ({ token }) => ({
      conditions: [pattern(`${API}:80/*/${token}`)],
      targets: [
        { meets: true, host: API, rest: token },
        { meets: false, rest: token },
      ],
    }),
  },
  {
    name: 'pattern: capitals',
    of: ({ token }) => ({
      conditions: [pattern(`${API.toUpperCase()}/MATRIX/*/${token.toUpperCase()}/Users`)],
      targets: [
        { meets: true, host: API, rest: `${token}/users` },
        { meets: false, rest: `${token}/users` },
      ],
    }),
  },
  {
    name: 'regex',
    of: ({ token, how }) => ({
      conditions: [is('url-regex', `^${schemeOf(how)}://api\\.openheaders\\.io/.*/${token}/\\d+$`)],
      targets: [
        { meets: true, host: API, rest: `${token}/42` },
        { meets: false, host: API, rest: `${token}/abc` },
        { meets: false, rest: `${token}/42` },
      ],
    }),
  },
  {
    name: 'request domain alone',
    of: ({ token, number }) => ({
      conditions: [is('request-domains', `h${number}.${DOMAIN}`)],
      targets: [
        { meets: true, host: `h${number}.${DOMAIN}`, rest: token },
        { meets: true, host: `eu.h${number}.${DOMAIN}`, rest: token },
        { meets: false, rest: token },
      ],
    }),
  },
  {
    name: 'request domain, and text',
    of: (place) => ({
      conditions: [atToken(place), is('request-domains', API)],
      targets: [here(place, true, { host: API }), here(place, true, { host: `eu.${API}` }), here(place, false)],
    }),
  },
  {
    name: 'request domain excluded',
    of: (place) => ({
      conditions: [atToken(place), is('exclude-request-domains', API)],
      targets: [here(place, true), here(place, false, { host: API }), here(place, false, { host: `eu.${API}` })],
    }),
  },
];

export const REQUEST_CONDITIONS: ConditionCase[] = [
  {
    name: 'method',
    of: (place) =>
      isGetAlone(place.how)
        ? // A socket has no method: the browser leaves it out of a rule that names some.
          { conditions: [atToken(place), is('request-methods', 'GET')], targets: [here(place, place.how !== 'ws')] }
        : {
            conditions: [atToken(place), is('request-methods', 'POST')],
            targets: [here(place, true), here(place, false, { method: 'PUT' })],
          },
  },
  {
    name: 'method excluded',
    of: (place) =>
      isGetAlone(place.how)
        ? {
            conditions: [atToken(place), is('exclude-request-methods', 'GET')],
            targets: [here(place, place.how === 'ws')],
          }
        : {
            conditions: [atToken(place), is('exclude-request-methods', 'PUT')],
            targets: [here(place, true), here(place, false, { method: 'PUT' })],
          },
  },
  {
    name: 'resource type',
    skips: hasNoType,
    of: (place) => ({
      conditions: [atToken(place), is('resource-types', typeOf(place.how) ?? '')],
      targets: [here(place, true)],
    }),
  },
  {
    name: 'resource type, another',
    of: (place) => ({
      conditions: [atToken(place), is('resource-types', otherType(place.how))],
      targets: [here(place, false)],
    }),
  },
  {
    name: 'resource type excluded',
    skips: hasNoType,
    of: (place) => ({
      conditions: [atToken(place), is('exclude-resource-types', typeOf(place.how) ?? '')],
      targets: [here(place, false)],
    }),
  },
  {
    name: 'resource type excluded, another',
    of: (place) => ({
      conditions: [atToken(place), is('exclude-resource-types', otherType(place.how))],
      targets: [here(place, true)],
    }),
  },
  {
    name: 'initiator',
    of: (place) => ({ conditions: [atToken(place), is('initiator-domains', place.own)], targets: [here(place, true)] }),
  },
  {
    name: 'initiator, another',
    of: (place) => ({
      conditions: [atToken(place), is('initiator-domains', `portal.${DOMAIN}`)],
      targets: [here(place, false)],
    }),
  },
  {
    name: 'initiator excluded',
    of: (place) => ({
      conditions: [atToken(place), is('exclude-initiator-domains', place.own)],
      targets: [here(place, false)],
    }),
  },
  {
    name: 'initiator excluded, another',
    of: (place) => ({
      conditions: [atToken(place), is('exclude-initiator-domains', `portal.${DOMAIN}`)],
      targets: [here(place, true)],
    }),
  },
  {
    name: 'first party',
    of: (place) => ({
      conditions: [atToken(place), is('domain-type', 'firstParty')],
      targets: [
        here(place, true, { host: place.own }),
        here(place, true, { host: place.sameSite }),
        here(place, false, { host: place.otherSite }),
      ],
    }),
  },
  {
    name: 'third party',
    of: (place) => ({
      conditions: [atToken(place), is('domain-type', 'thirdParty')],
      targets: [
        here(place, false, { host: place.own }),
        here(place, false, { host: place.sameSite }),
        here(place, true, { host: place.otherSite }),
      ],
    }),
  },
  {
    name: 'two: initiator and first party',
    of: (place) => ({
      conditions: [atToken(place), is('initiator-domains', place.own), is('domain-type', 'firstParty')],
      targets: [here(place, true, { host: place.own }), here(place, false, { host: place.otherSite })],
    }),
  },
  {
    name: 'two: method and domain',
    skips: isGetAlone,
    of: (place) => ({
      conditions: [atToken(place), is('request-methods', 'POST'), is('request-domains', API)],
      targets: [here(place, true, { host: API }), here(place, false)],
    }),
  },
];

/** The server answers everything with `X-Flag: on, beta`. */
export const REPLY_CONDITIONS: ConditionCase[] = (
  [
    ['reply header', true, ofReply('response-header', 'X-Flag')],
    ['reply header, one of its items', true, ofReply('response-header', 'X-Flag', 'BETA')],
    ['reply header, a part of an item', false, ofReply('response-header', 'X-Flag', 'bet')],
    ['reply header, *', true, ofReply('response-header', 'X-Flag', 'b*a')],
    ['reply header, absent', false, ofReply('response-header', 'X-Absent')],
    ['reply header excluded', false, ofReply('exclude-response-header', 'X-Flag')],
    ['reply header excluded, absent', true, ofReply('exclude-response-header', 'X-Absent')],
  ] as const
).map(
  ([name, meets, condition]): ConditionCase => ({
    name,
    isOfReply: true,
    of: (place) => ({ conditions: [atToken(place), condition], targets: [here(place, meets)] }),
  }),
);

export const CONDITIONS: ConditionCase[] = [...URL_CONDITIONS, ...REQUEST_CONDITIONS, ...REPLY_CONDITIONS];
const TEXT = URL_CONDITIONS[0] as ConditionCase;

// ── The cells ────────────────────────────────────────────────────

export interface Probe {
  item: Item;
  /** Whether the conditions take it: what the header rule beside says too. */
  meets: boolean;
  /** Whether the rule is to act on it. */
  isTaken: boolean;
}

export interface Cell {
  id: string;
  group: string;
  variant: Variant;
  condition: string;
  /** The condition asks something of the reply. */
  isOfReply: boolean;
  how: How;
  from: From;
  when: When;
  rule: RuleSpec;
  judge?: RuleSpec;
  probes: Probe[];
}

/** How the server is asked to answer. */
function serverName(how: How): string {
  if (isCall(how)) return 'echo';
  return how === 'ws' ? 'socket' : how;
}

const movedTo = (how: How, key: string): string => `http://${PAGE_HOST}/matrix/c/${serverName(how)}/${key}/moved`;

let made = 0;

interface CellAsk {
  group: string;
  variant: Variant;
  condition?: ConditionCase;
  how: How;
  from?: From;
  when?: When;
}

export function cellOf({ group, variant, condition = TEXT, how, from = 'page', when = 'first' }: CellAsk): Cell {
  made += 1;
  const number = made;
  const isFar = from === 'far';
  const place: Place = {
    token: `t${number}z`,
    number,
    how,
    from,
    own: isFar ? FAR_HOST : PAGE_HOST,
    sameSite: isFar ? `api.${OTHER_SITE}` : API,
    otherSite: isFar ? PAGE_HOST : `api.${OTHER_SITE}`,
  };
  const { conditions, targets: tried } = condition.of(place);
  // A redirect goes to one address, so one request of its cell is to go there.
  const firstTaken = tried.findIndex(({ meets }) => meets);
  const targets = variant.type === 'redirect' ? tried.filter(({ meets }, at) => !meets || at === firstTaken) : tried;
  const id = `${group} · ${variant.name} · ${condition.name} · ${how} · ${from} · ${when}`;
  const isLate = condition.isOfReply === true;
  const keyAt = (at: number): string => `k${number}y${at}`;
  const body = variant.body ?? PLAIN_BODY;
  return {
    id,
    group,
    variant,
    condition: condition.name,
    isOfReply: isLate,
    how,
    from,
    when,
    rule: {
      name: id,
      type: variant.type,
      enabled: true,
      conditions,
      action:
        variant.type === 'redirect'
          ? { redirectTo: movedTo(how, keyAt(targets.findIndex(({ meets }) => meets))) }
          : variant.action(how),
    },
    ...(variant.isJudged && !(isLate && !isCall(how))
      ? {
          judge: {
            name: `judge · ${id}`,
            type: 'header',
            enabled: true,
            conditions,
            action: isLate
              ? headers([], [{ operation: 'override', headerName: 'X-Judge', value: 'yes' }])
              : headers([{ operation: 'override', headerName: 'X-Judge', value: 'yes' }]),
          },
        }
      : {}),
    probes: targets.map(({ meets, host = place.own, port, rest, method = isCall(how) ? 'POST' : 'GET' }, at) => ({
      item: {
        key: keyAt(at),
        from,
        when,
        how,
        url: `http://${host}${port ? `:${port}` : ''}/matrix/c/${serverName(how)}/${keyAt(at)}/${rest}`,
        method,
        ...(isCall(how) ? { headers: { Accept: 'text/plain' }, body } : {}),
      },
      meets,
      isTaken: meets && !(isLate && variant.isBeforeReply),
    })),
  };
}

/** Takes turns, so that each value meets each of the others. */
function turns<T>(values: readonly T[]): () => T {
  let at = -1;
  return () => {
    at += 1;
    return values[at % values.length] as T;
  };
}

const PAGE_MOMENTS: When[] = ['first', 'soon', 'later'];

/** Every variant under every condition; the ways and the moments take turns. */
export function conditionCells(): Cell[] {
  return VARIANTS.flatMap((variant) => {
    const nextHow = turns(variant.hows);
    const nextWhen = turns(PAGE_MOMENTS);
    return CONDITIONS.flatMap((condition) => {
      const how = nextHow();
      if (condition.skips?.(how)) return [];
      return [cellOf({ group: 'conditions', variant, condition, how, when: nextWhen() })];
    });
  });
}

/** Every variant in every way it can be asked, at every moment of a page. */
export function wayCells(): Cell[] {
  return VARIANTS.flatMap((variant) =>
    variant.hows.flatMap((how) => PAGE_MOMENTS.map((when) => cellOf({ group: 'ways', variant, how, when }))),
  );
}

/** Every variant from a frame of the page's own site, one of another, and a worker. */
export function placeCells(): Cell[] {
  const places: From[] = ['near', 'far', 'worker'];
  const asked = [TEXT, ...REQUEST_CONDITIONS.filter(({ name }) => /^(initiator|first party|third party)$/.test(name))];
  const inWorker: How[] = ['fetch', 'request', 'xhr', 'xhr:json', 'ws', 'sse'];
  return VARIANTS.flatMap((variant) =>
    places.flatMap((from) => {
      const hows = variant.hows.filter((how) => (from === 'worker' ? inWorker.includes(how) : how !== 'frame'));
      const nextHow = turns(hows);
      const nextWhen = turns(from === 'worker' ? (['first', 'soon'] as const) : PAGE_MOMENTS);
      return asked.map((condition) =>
        cellOf({ group: 'places', variant, condition, how: nextHow(), from, when: nextWhen() }),
      );
    }),
  );
}

/** What a page sends as it goes: only what reaches the server is to be seen. */
export function leavingCells(): Cell[] {
  const seenByServer = ['header, override', 'header, append', 'header, merge', 'block', 'redirect', 'query param'];
  return VARIANTS.filter(({ name, type }) => seenByServer.includes(name) || type === 'request-body').flatMap(
    (variant) =>
      (['fetch', 'request'] as const).map((how) => cellOf({ group: 'leaving', variant, how, when: 'leaving' })),
  );
}

// ── What is known to be out of reach ─────────────────────────────

/** Why a request the rule should take is known not to be, or `undefined`. */
export function knownLimit(cell: Cell, mode: Mode): string | undefined {
  const { variant, from, how, rule } = cell;
  if (variant.plane === 'browser') return undefined;
  const asksOfPage = rule.conditions.some(({ type }) => type.includes('initiator') || type === 'domain-type');
  const isAtNetwork =
    mode === 'debug' &&
    variant.plane !== 'page' &&
    !asksOfPage &&
    !rule.conditions.some(({ type, values }) => type === 'resource-types' && values.every((value) => value === 'xhr'));
  if (isAtNetwork) return undefined;
  if (!isCall(how) && how !== 'ws' && how !== 'sse')
    return 'a page script reaches what the page’s own code asks for, no more';
  if (cell.when === 'leaving' && how === 'request' && /scripted|GraphQL/.test(variant.name)) {
    return 'a page on its way out cannot wait for the body of its own request to be read';
  }
  if (from === 'worker') return 'a page script does not act in a worker';
  if (from !== 'page' && mode === 'plain') return 'a page script does not act in a frame outside Debug mode';
  return undefined;
}
