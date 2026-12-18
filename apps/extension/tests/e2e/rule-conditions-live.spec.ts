/**
 * A rule's conditions mean the same thing whichever plane applies it.
 *
 * One rule of each type carries the same conditions, and a page makes the same
 * requests. The header rule is Chrome's own answer (the browser's rule engine
 * judges it); the others are judged by the extension — in the page on a plain
 * tab, at the network layer on a tab in Debug mode — and must agree:
 *
 *   - a URL pattern is found where the browser finds it, anchors and all;
 *   - a URL pattern and a request domain must BOTH match, a domain takes its
 *     subdomains, and an excluded one is left alone;
 *   - methods, resource types and first or third party are respected;
 *   - what a rule asks of the reply is judged on the reply, and a rule that
 *     acts before there is one never applies.
 *
 * What a rule does reaches the page in each way a page asks and reads: an XHR
 * by its events and in its types, a `fetch` of a `Request`.
 *
 * And a rule edit changes the rules of an open page and nothing else in it:
 * the page's own hold on `fetch` stays the page's.
 *
 * What the popup counts is what the rules did: each request they changed, once.
 *
 * All of it from the page's first line of code on: what it asks for at once
 * meets its rules too, each rule once.
 *
 * And a person without rules has nothing of the extension's in any page; a page
 * that is open when its first rule is made meets it all the same, each request
 * it changes told of.
 *
 * The spec serves its own hosts (mapped to a local port): the conditions are
 * about host names, which the playground has one of.
 */

import { createHash } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { type BrowserContext, expect, type Page, test, type Worker } from '@playwright/test';
import { launchExtensionContext } from './fixtures/launch-extension';
import { WorkbenchPage } from './pages/workbench-page';

const extensionPath = path.resolve(__dirname, '../../dist/chrome');
const DOMAIN = 'openheaders.io';
const OTHER_SITE = 'openheaders.net';
const DELAY_MS = 600;

type Kind = 'header' | 'response' | 'request-body' | 'delay' | 'ws' | 'sse';

const ACTIONS: Record<Kind, Record<string, unknown>> = {
  header: {
    requestHeaders: [{ operation: 'override', headerName: 'X-OH-Ran', value: 'yes' }],
    responseHeaders: [],
  },
  response: {
    responseSource: 'network',
    statusCode: 0,
    contentType: '',
    bodyType: 'static',
    responseBody: 'ran',
    responseHeaders: {},
    resourceType: 'rest',
  },
  'request-body': { bodyType: 'static', resourceType: 'rest', requestBody: 'ran' },
  delay: { delayMs: DELAY_MS },
  ws: { operation: 'modify', direction: 'receive', payload: 'ran' },
  sse: { operation: 'modify', payload: 'ran' },
};
const KINDS = Object.keys(ACTIONS) as Kind[];

/** Two rules per type, on hosts of its own so no rule meets another's request. */
const ADDRESS_RULES = KINDS.flatMap((kind) => [
  {
    name: `${kind} · pattern and domain`,
    type: kind,
    enabled: true,
    conditions: [
      { type: 'url-filter', values: [`/${kind}/quote`] },
      { type: 'request-domains', values: [`${kind}.${DOMAIN}`] },
      { type: 'exclude-request-domains', values: [`off.${kind}.${DOMAIN}`] },
    ],
    action: ACTIONS[kind],
  },
  {
    name: `${kind} · domain alone`,
    type: kind,
    enabled: true,
    conditions: [{ type: 'request-domains', values: [`all-${kind}.${DOMAIN}`] }],
    action: ACTIONS[kind],
  },
]);

/** Address → whether the rule applies there. */
const addresses = (kind: Kind): Record<string, boolean> => ({
  [`${kind}.${DOMAIN}/${kind}/quote`]: true,
  [`eu.${kind}.${DOMAIN}/${kind}/quote`]: true,
  [`${kind}.${DOMAIN}/other`]: false,
  [`cdn.${DOMAIN}/${kind}/quote`]: false,
  [`off.${kind}.${DOMAIN}/${kind}/quote`]: false,
  [`all-${kind}.${DOMAIN}/any`]: true,
  [`eu.all-${kind}.${DOMAIN}/any`]: true,
});

/** One condition beside a URL pattern, and the requests it is tried on. */
interface ConditionCase {
  condition: { type: string; values: string[]; headerName?: string };
  requests: Array<{ method: string; host: string; applies: boolean }>;
}

const post = (applies: boolean, host = `page.${DOMAIN}`) => ({ method: 'POST', host, applies });
const put = (applies: boolean) => ({ method: 'PUT', host: `page.${DOMAIN}`, applies });

const REQUEST_CASES: Record<string, ConditionCase> = {
  methods: { condition: { type: 'request-methods', values: ['POST'] }, requests: [post(true), put(false)] },
  'not-methods': {
    condition: { type: 'exclude-request-methods', values: ['PUT'] },
    requests: [post(true), put(false)],
  },
  images: { condition: { type: 'resource-types', values: ['image'] }, requests: [post(false)] },
  xhr: { condition: { type: 'resource-types', values: ['xhr'] }, requests: [post(true)] },
  'not-xhr': { condition: { type: 'exclude-resource-types', values: ['xhr'] }, requests: [post(false)] },
  'first-party': {
    condition: { type: 'domain-type', values: ['firstParty'] },
    requests: [post(true), post(true, `api.${DOMAIN}`), post(false, `api.${OTHER_SITE}`)],
  },
  'third-party': {
    condition: { type: 'domain-type', values: ['thirdParty'] },
    requests: [post(false), post(false, `api.${DOMAIN}`), post(true, `api.${OTHER_SITE}`)],
  },
};

/** The server answers everything with `X-Flag: on, beta`. */
const REPLY_CASES: Record<string, ConditionCase> = {
  'reply-has': { condition: { type: 'response-header', headerName: 'X-Flag', values: [] }, requests: [post(true)] },
  'reply-item': {
    condition: { type: 'response-header', headerName: 'X-Flag', values: ['BETA'] },
    requests: [post(true)],
  },
  'reply-part': {
    condition: { type: 'response-header', headerName: 'X-Flag', values: ['bet'] },
    requests: [post(false)],
  },
  'reply-line': {
    condition: { type: 'response-header', headerName: 'X-Flag', values: ['on, beta'] },
    requests: [post(false)],
  },
  'reply-glob': {
    condition: { type: 'response-header', headerName: 'X-Flag', values: ['b*a'] },
    requests: [post(true)],
  },
  'reply-lacks': {
    condition: { type: 'response-header', headerName: 'X-Absent', values: [] },
    requests: [post(false)],
  },
  'reply-not': {
    condition: { type: 'exclude-response-header', headerName: 'X-Flag', values: [] },
    requests: [post(false)],
  },
};

/** An event stream is always a GET. */
const STREAM_CASES = Object.fromEntries(Object.entries(REQUEST_CASES).filter(([name]) => !name.endsWith('methods')));

interface Probe {
  name: string;
  kind: Kind;
  /** How the page asks, where that is not the way of the rule's own type. */
  via?: Kind;
  action: Record<string, unknown>;
  cases: Record<string, ConditionCase>;
}

/** Who is tried on which cases. */
const PROBES: Probe[] = [
  ...(['header', 'response', 'request-body', 'delay'] as const).map((kind) => ({
    name: kind,
    kind,
    action: ACTIONS[kind],
    cases: REQUEST_CASES,
  })),
  { name: 'header-on-stream', kind: 'header', via: 'sse', action: ACTIONS.header, cases: STREAM_CASES },
  { name: 'sse', kind: 'sse', action: ACTIONS.sse, cases: STREAM_CASES },
  // A header of the reply: the one thing of a header rule Chrome lets a
  // response condition decide.
  {
    name: 'reply-header',
    kind: 'header',
    action: {
      requestHeaders: [],
      responseHeaders: [{ operation: 'override', headerName: 'X-OH-Ran', value: 'yes' }],
    },
    cases: REPLY_CASES,
  },
  { name: 'reply', kind: 'response', action: ACTIONS.response, cases: REPLY_CASES },
  ...(['request-body', 'delay'] as const).map((kind) => ({
    name: `${kind}-too-early`,
    kind,
    action: ACTIONS[kind],
    cases: {
      'reply-has': { ...REPLY_CASES['reply-has']!, requests: [post(false)] },
      'reply-not': REPLY_CASES['reply-not']!,
    },
  })),
];

const CONDITION_RULES = PROBES.flatMap((probe) => [
  {
    name: `${probe.name} · control`,
    type: probe.kind,
    enabled: true,
    conditions: [{ type: 'url-filter', values: [`/${probe.name}/control`] }],
    action: probe.action,
  },
  ...Object.entries(probe.cases).map(([name, { condition }]) => ({
    name: `${probe.name} · ${name}`,
    type: probe.kind,
    enabled: true,
    conditions: [{ type: 'url-filter', values: [`/${probe.name}/${name}/`] }, condition],
    action: probe.action,
  })),
]);

/** One rule per thing a page may send or read in more than one way. */
const WAYS_RULES = [
  {
    name: 'mock',
    type: 'response',
    action: { ...ACTIONS.response, responseSource: 'mock', responseBody: '{"ran":true}' },
  },
  { name: 'rewrite', type: 'response', action: { ...ACTIONS.response, responseBody: '{"ran":true}' } },
  { name: 'body', type: 'request-body', action: ACTIONS['request-body'] },
  {
    name: 'merge',
    type: 'header',
    action: {
      requestHeaders: [{ operation: 'merge', headerName: 'X-Sent', value: 'ran' }],
      responseHeaders: [{ operation: 'merge', headerName: 'X-Flag', value: 'ran' }],
    },
  },
  {
    name: 'keys',
    type: 'request-body',
    action: {
      ...ACTIONS['request-body'],
      bodyType: 'dynamic',
      requestBody: 'function modifyRequestBody(args) { return Object.keys(args.bodyAsJson).join(); }',
    },
  },
].map((rule) => ({
  ...rule,
  enabled: true,
  conditions: [{ type: 'url-filter', values: [`/ways/${rule.name}`] }],
}));

/** What each is asked for, and how often that is its own. */
const COUNT_RULES = [
  { name: 'reply', type: 'response', action: ACTIONS.response },
  {
    name: 'graphql',
    type: 'response',
    action: {
      ...ACTIONS.response,
      resourceType: 'graphql',
      graphqlFilter: { key: 'operationName', operator: 'Equals', value: 'Quote' },
    },
  },
  { name: 'page', type: 'response', action: { ...ACTIONS.response, responseBody: '<!doctype html>ran' } },
].map((rule) => ({ ...rule, enabled: true, conditions: [{ type: 'url-filter', values: [`/count/${rule.name}`] }] }));

/** What a page asks for in its first script. A body that went through its rule twice says so. */
const FIRST_RULES = [
  {
    name: 'first body',
    type: 'request-body',
    conditions: [{ type: 'url-filter', values: ['/first/body'] }],
    action: {
      bodyType: 'dynamic',
      resourceType: 'rest',
      requestBody: 'function modifyRequestBody(args) { return args.body + ">ran"; }',
    },
  },
  {
    name: 'first body, xhr alone',
    type: 'request-body',
    conditions: [
      { type: 'url-filter', values: ['/first/page-body'] },
      { type: 'resource-types', values: ['xhr'] },
    ],
    action: { ...ACTIONS['request-body'], requestBody: 'plain>ran' },
  },
  // What a rule asks of the page is judged there: it waits for nothing more than the others.
  ...[
    { path: 'own-site', condition: { type: 'domain-type', values: ['firstParty'] } },
    { path: 'own-page', condition: { type: 'initiator-domains', values: [`page.${DOMAIN}`] } },
  ].map(({ path: name, condition }) => ({
    name: `first ${name}`,
    type: 'request-body',
    conditions: [{ type: 'url-filter', values: [`/first/${name}`] }, condition],
    action: { ...ACTIONS['request-body'], requestBody: 'plain>ran' },
  })),
  {
    name: 'first socket',
    type: 'ws',
    conditions: [{ type: 'url-filter', values: ['/first/socket'] }],
    action: ACTIONS.ws,
  },
  {
    name: 'first stream',
    type: 'sse',
    conditions: [{ type: 'url-filter', values: ['/first/stream'] }],
    action: ACTIONS.sse,
  },
].map((rule) => ({ ...rule, enabled: true }));

const FIRST_PAGE = `<!doctype html><html><head><script>
window.first = {};
for (const path of ['body', 'page-body', 'own-site', 'own-page']) {
  fetch('/first/' + path, { method: 'POST', body: 'plain' }).then((r) => r.text()).then((t) => { first[path] = t; });
  const x = new XMLHttpRequest();
  x.open('POST', '/first/' + path);
  x.onload = () => { first[path + ', XHR'] = x.responseText; };
  x.send('plain');
}
const socket = new WebSocket('ws://' + location.host + '/first/socket');
socket.onmessage = (event) => { first.socket = event.data; socket.close(); };
const stream = new EventSource('/first/stream');
stream.onmessage = (event) => { first.stream = event.data; stream.close(); };
</script></head><body></body></html>`;

/** What a page that was open before any rule was made meets. Asked of xhr alone,
 *  so the page acts on them in Debug mode too. */
const LATER_RULES = (['request-body', 'ws', 'sse'] as const).map((kind) => ({
  name: `later ${kind}`,
  type: kind,
  enabled: true,
  conditions: [
    { type: 'url-filter', values: [`/later/${kind}`] },
    ...(kind === 'request-body' ? [{ type: 'resource-types', values: ['xhr'] }] : []),
  ],
  action: ACTIONS[kind],
}));
const LATER_STILL_RULE = {
  name: 'later still',
  type: 'response',
  enabled: true,
  conditions: [
    { type: 'url-filter', values: ['/later/reply'] },
    { type: 'resource-types', values: ['xhr'] },
  ],
  action: ACTIONS.response,
};

/** A page with a picture of another site the browser keeps: loaded anew, it asks no one for it. */
const KEPT_PICTURE_PAGE = `<!doctype html><html><body><img src="http://cdn.${OTHER_SITE}/kept/picture" alt=""></body></html>`;
const PICTURE = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>';

/** Patterns in each shape the browser reads, on a path of their own. */
const PATTERNS = [
  (path: string) => `${path}/users`,
  (path: string) => `/${path}/`,
  (path: string) => `API.${DOMAIN}/${path}`,
  (path: string) => `*://api.${DOMAIN}/${path}/*`,
  (path: string) => `http://api.${DOMAIN}:80/${path}`,
  (path: string) => `${DOMAIN}/${path}`,
  (path: string) => `||api.${DOMAIN}/${path}`,
  (path: string) => `||${DOMAIN}^${path}^users^`,
  (path: string) => `|http://api.${DOMAIN}/${path}`,
  (path: string) => `|https://api.${DOMAIN}/${path}`,
  (path: string) => `/${path}/users|`,
  (path: string) => `${path}*page=2`,
  (path: string) => `${path}/users?page`,
].map((write, at) => ({ path: `shape-${at}`, pattern: write(`shape-${at}`) }));

const PATTERN_ADDRESSES = (path: string): string[] => [
  `api.${DOMAIN}/${path}/users`,
  `api.${DOMAIN}/${path}/users?page=2`,
  `api.${DOMAIN}/${path.toUpperCase()}/Users`,
  `api.${DOMAIN}/${path}/user`,
  `eu.api.${DOMAIN}/${path}/users`,
  `myapi.${DOMAIN}/${path}/users`,
  `cdn.${OTHER_SITE}/r?to=api.${DOMAIN}/${path}/users`,
  `cdn.${OTHER_SITE}/r?to=HTTP://API.${DOMAIN.toUpperCase()}/${path}/users`,
];

/** The two rules of one pattern: the browser's own answer, and the one the extension judges. */
function patternRules(pattern: string): Array<Record<string, unknown>> {
  const rule = { name: pattern, enabled: true, conditions: [{ type: 'url-filter', values: [pattern] }] };
  return [
    { ...rule, type: 'header', action: ACTIONS.header },
    { ...rule, type: 'response', action: { ...ACTIONS.response, responseBody: 'judged' } },
  ];
}

const PATTERN_RULES = PATTERNS.flatMap(({ pattern }) => patternRules(pattern));

/**
 * Patterns with fixed text behind letters, each tried with no other rule
 * standing: in Debug mode a request is judged only once the debugger has
 * paused it, and beside other rules one of theirs pauses it.
 */
const ALONE_ADDRESSES = [
  `api.${DOMAIN}/v1/users`,
  `api.${DOMAIN}/V1/Users?page=2`,
  `api.${DOMAIN}/api/v2/lines`,
  `api.${DOMAIN}/echo/hand/hand9z`,
  `api.${DOMAIN}/v2/users`,
];
const ALONE_PATTERNS: Array<{ pattern: string; takes: number[] }> = [
  { pattern: '/v1/users', takes: [0, 1] },
  { pattern: '/api/v2', takes: [2] },
  { pattern: `||${DOMAIN}^v1^users`, takes: [0, 1] },
  { pattern: '/hand9z', takes: [3] },
  { pattern: `|http://api.${DOMAIN}/v1/Users`, takes: [0, 1] },
  { pattern: 'users?page', takes: [1] },
  { pattern: 'V2/users|', takes: [4] },
];

const RULES = [...ADDRESS_RULES, ...CONDITION_RULES, ...WAYS_RULES, ...FIRST_RULES, ...PATTERN_RULES];

interface ImportResult {
  ok: boolean;
  error?: string;
  rules?: Array<{ uid: string; name: string; complete: boolean }>;
}

let server: Server;
let context: BrowserContext;
let sw: Worker;
let workbench: WorkbenchPage;
let standingUids: string[];

/** Echoes `ran` when the request carries a rule's mark, `plain` otherwise —
 *  as a body, a first socket frame, or a first stream event. */
function startServer(): Server {
  const http = createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', '*');
    res.setHeader('Access-Control-Allow-Methods', '*');
    res.setHeader('Access-Control-Expose-Headers', '*');
    res.setHeader('X-Flag', 'on, beta');
    if (req.headers['x-oh-ran'] === 'yes') res.setHeader('X-Saw', 'yes');
    if (req.method === 'OPTIONS') {
      res.end();
      return;
    }
    if (req.headers.accept === 'text/event-stream') {
      res.setHeader('Content-Type', 'text/event-stream');
      res.write(`data: ${req.headers['x-oh-ran'] === 'yes' ? 'ran' : 'plain'}\n\n`);
      return;
    }
    let body = '';
    req.on('data', (chunk: Buffer) => {
      body += chunk.toString();
    });
    req.on('end', () => {
      if (/^\/(page|count\/page)/.test(req.url ?? '')) res.setHeader('Content-Type', 'text/html');
      if (req.url?.startsWith('/page-first')) {
        res.end(FIRST_PAGE);
        return;
      }
      if (req.url?.startsWith('/page-kept-picture')) {
        res.end(KEPT_PICTURE_PAGE);
        return;
      }
      if (req.url?.startsWith('/kept/')) {
        res.setHeader('Content-Type', 'image/svg+xml');
        res.setHeader('Cache-Control', 'max-age=3600');
        res.end(PICTURE);
        return;
      }
      if (req.url?.startsWith('/first/')) {
        res.end(body);
        return;
      }
      if (req.url?.startsWith('/ways')) {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ body, sent: req.headers['x-sent'], kept: req.headers['x-kept'] }));
        return;
      }
      res.end(body === 'ran' || req.headers['x-oh-ran'] === 'yes' ? 'ran' : 'plain');
    });
  });
  http.on('upgrade', (req, socket) => {
    const accept = createHash('sha1')
      .update(`${req.headers['sec-websocket-key']}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
      .digest('base64');
    socket.on('error', () => {});
    socket.write(
      `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`,
    );
    socket.write(Buffer.concat([Buffer.from([0x81, 5]), Buffer.from('plain')]));
  });
  return http;
}

/** Ask for `address` the way the rule type acts on, and say whether it ran. */
function didRun(page: Page, kind: Kind, address: string, method = 'POST'): Promise<boolean> {
  return page.evaluate(
    async ({ k, a, delayMs, m }) => {
      const firstMessage = (target: WebSocket | EventSource): Promise<boolean> =>
        new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error(`no message from ${a}`)), 4_000);
          target.addEventListener('message', (ev) => {
            clearTimeout(timer);
            target.close();
            resolve((ev as MessageEvent).data === 'ran');
          });
        });
      if (k === 'ws') return firstMessage(new WebSocket(`ws://${a}`));
      if (k === 'sse') return firstMessage(new EventSource(`http://${a}`));
      const startedAt = performance.now();
      const reply = await fetch(`http://${a}`, { method: m, body: 'plain' });
      const text = await reply.text();
      if (k === 'delay') return performance.now() - startedAt >= delayMs;
      return text === 'ran' || reply.headers.get('x-oh-ran') === 'yes';
    },
    { k: kind, a: address, delayMs: DELAY_MS, m: method },
  );
}

/** Which of `list` the browser's own rule took, and which the rule the extension judges. */
function takenOf(page: Page, list: string[]): Promise<Record<'browser' | 'judged', string[]>> {
  return page.evaluate(async (addresses) => {
    const taken: Record<'browser' | 'judged', string[]> = { browser: [], judged: [] };
    for (const address of addresses) {
      const reply = await fetch(`http://${address}`);
      if (reply.headers.get('x-saw') === 'yes') taken.browser.push(address);
      if ((await reply.text()) === 'judged') taken.judged.push(address);
    }
    return taken;
  }, list);
}

/** The uids the rules were given. */
async function importRules(rules: unknown[]): Promise<string[]> {
  let uids: string[] = [];
  // On a fresh profile the seam throws until the sync service is up.
  await expect(async () => {
    const result = (await sw.evaluate(async (specs) => {
      const seam = (globalThis as Record<string, unknown>).__OH_PARITY_IMPORT_RULES__;
      if (typeof seam !== 'function') return { ok: false, error: '__OH_PARITY_IMPORT_RULES__ not installed' };
      return (seam as (s: unknown[]) => Promise<unknown>)(specs);
    }, rules)) as ImportResult;
    expect(result.error).toBeUndefined();
    expect(result.rules?.filter((r) => !r.complete).map((r) => r.name)).toEqual([]);
    uids = (result.rules ?? []).map((r) => r.uid);
  }).toPass({ timeout: 20_000 });
  return uids;
}

async function deleteRules(uids: string[]): Promise<void> {
  await sw.evaluate(async (ids) => {
    const seam = (globalThis as Record<string, unknown>).__OH_PARITY_DELETE_RULES__;
    if (typeof seam === 'function') await (seam as (i: unknown[]) => Promise<unknown>)(ids);
  }, uids);
}

/** How often the popup says each rule acted on the page at `address`. */
async function counted(uids: string[], address: string): Promise<number[]> {
  const { counters } = await sw.evaluate(async (tabUrl) => {
    const seam = (globalThis as Record<string, unknown>).__OH_PARITY_GET_FIRES__;
    return (seam as (u: string) => Promise<{ counters?: Record<string, number> }>)(tabUrl);
  }, address);
  return uids.map((uid) => counters?.[uid] ?? 0);
}

test.beforeAll(async () => {
  test.setTimeout(60_000);
  server = startServer();
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  context = await launchExtensionContext('', extensionPath, [
    '--silent-debugger-extension-api',
    `--host-resolver-rules=MAP *.${DOMAIN}:80 127.0.0.1:${port}, MAP *.${OTHER_SITE}:80 127.0.0.1:${port}`,
  ]);
  sw = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
  const workbenchPage = await context.newPage();
  workbench = await WorkbenchPage.open(workbenchPage, sw.url().split('/')[2]!);
  await workbenchPage.evaluate(() =>
    chrome.storage.local.set({ __oh_parity_hook__: true, 'oh.settings.user': { 'inspection.cdpEnabled': true } }),
  );
  standingUids = await importRules(RULES);

  // The first compile reaches the browser's engine and the pages opened after
  // it, not a page already open: see the header rule act before any test's page.
  const firstPage = await context.newPage();
  await firstPage.goto(`http://page.${DOMAIN}/page`);
  const [address] = Object.keys(addresses('header'));
  await waitUntilActive(firstPage, 'header', address!);
  await firstPage.close();
});

test.afterAll(async () => {
  await context?.close();
  server?.closeAllConnections();
  server?.close();
});

/** A page of its own; in Debug mode the tab is taken while its scripts are still
 *  going in, as a user's click does. */
async function openPage(debugMode: boolean, name: string, path = '/page'): Promise<{ page: Page; url: string }> {
  const url = `http://page.${DOMAIN}${path}?${name}&debug=${debugMode}`;
  const page = await context.newPage();
  await page.goto(url);
  if (!debugMode) return { page, url };
  const tabId = await workbench.tabIdForUrl(url);
  await workbench.rpc('setCdpTabPin', { tabId, pinned: true });
  await expect
    .poll(
      async () => {
        const status = await workbench.rpc<{
          snapshot?: { cdp?: { context?: { tabs?: Array<{ tabId: number }> } } };
        }>('getStatusSnapshot');
        return (status.snapshot?.cdp?.context?.tabs ?? []).some((t) => t.tabId === tabId);
      },
      { timeout: 15_000 },
    )
    .toBe(true);
  return { page, url };
}

/** Page scripts land one by one after the page commits: wait for a rule known to
 *  apply before reading where others do not. */
async function waitUntilActive(page: Page, kind: Kind, address: string): Promise<void> {
  await expect.poll(() => didRun(page, kind, address), { timeout: 15_000 }).toBe(true);
}

for (const debugMode of [false, true]) {
  const mode = `Debug mode ${debugMode ? 'on' : 'off'}`;

  test(`every rule type takes the same addresses, ${mode}`, async () => {
    const { page } = await openPage(debugMode, 'addresses');
    for (const kind of KINDS) {
      const expected = addresses(kind);
      await waitUntilActive(page, kind, Object.keys(expected)[0]!);
      const actual: Record<string, boolean> = {};
      for (const address of Object.keys(expected)) actual[address] = await didRun(page, kind, address);
      expect(actual, kind).toEqual(expected);
    }
    await page.close();
  });

  test(`a URL pattern takes what the browser takes by it, ${mode}`, async () => {
    const { page } = await openPage(debugMode, 'patterns');
    await waitUntilActive(page, 'request-body', `page.${DOMAIN}/request-body/control`);
    for (const { path, pattern } of PATTERNS) {
      const seen = await takenOf(page, PATTERN_ADDRESSES(path));
      expect.soft(seen.judged, pattern).toEqual(seen.browser);
      if (!pattern.startsWith('|https:')) expect.soft(seen.browser, pattern).not.toEqual([]);
    }
    await page.close();
  });

  test(`every rule type respects the same request and reply conditions, ${mode}`, async () => {
    const { page } = await openPage(debugMode, 'conditions');
    for (const { name, kind, via } of PROBES) {
      await waitUntilActive(page, via ?? kind, `page.${DOMAIN}/${name}/control`);
    }
    for (const probe of PROBES) {
      const expected: Record<string, boolean> = {};
      const actual: Record<string, boolean> = {};
      for (const [name, { requests }] of Object.entries(probe.cases)) {
        for (const { method, host, applies } of requests) {
          const key = `${name}: ${method} ${host}`;
          expected[key] = applies;
          actual[key] = await didRun(page, probe.via ?? probe.kind, `${host}/${probe.name}/${name}/x`, method);
        }
      }
      expect.soft(actual, probe.name).toEqual(expected);
    }
    await page.close();
  });

  test(`a page sends and reads in its own way what a rule changes, ${mode}`, async () => {
    const { page } = await openPage(debugMode, 'ways');
    await waitUntilActive(page, 'request-body', `page.${DOMAIN}/request-body/control`);
    const seen = await page.evaluate(async () => {
      const headers = { 'X-Sent': 'page', 'X-Kept': 'kept' };
      const xhr = (rule: string, type: XMLHttpRequestResponseType) =>
        new Promise((resolve) => {
          const x = new XMLHttpRequest();
          const events: string[] = [];
          for (const name of ['loadstart', 'readystatechange', 'progress', 'load', 'loadend']) {
            x.addEventListener(name, () => events.push(name === 'readystatechange' ? `${x.readyState}` : name));
          }
          x.open('POST', `/ways/${rule}`);
          x.responseType = type;
          for (const [name, value] of Object.entries(headers)) x.setRequestHeader(name, value);
          const answer = (): void =>
            resolve({
              events,
              status: x.status,
              type: x.getResponseHeader('content-type'),
              flag: x.getResponseHeader('x-flag'),
              response: x.response,
            });
          x.onloadend = () => setTimeout(answer, 0);
          x.send('plain');
          setTimeout(answer, 4_000);
        });
      const request = async (rule: string) => {
        const reply = await fetch(new Request(`/ways/${rule}`, { method: 'POST', body: 'plain', headers }));
        return { flag: reply.headers.get('x-flag'), ...(await reply.json()) };
      };
      return {
        mocked: await xhr('mock', 'json'),
        rewritten: await xhr('rewrite', 'json'),
        'merged, XHR': await xhr('merge', 'json'),
        'merged, Request': await request('merge'),
        'body, Request': await request('body'),
        'keys a script sees': (
          await (await fetch('/ways/keys', { method: 'POST', body: '{"z":1,"b":2,"a":3}' })).json()
        ).body,
      };
    });
    const answered = {
      events: ['1', 'loadstart', '2', '3', 'progress', '4', 'load', 'loadend'],
      status: 200,
      type: 'application/json',
    };
    const merged = { body: 'plain', sent: 'page, ran', kept: 'kept' };
    expect(seen).toEqual({
      mocked: { ...answered, flag: null, response: { ran: true } },
      rewritten: { ...answered, flag: 'on, beta', response: { ran: true } },
      'merged, XHR': { ...answered, flag: 'on, beta, ran', response: merged },
      'merged, Request': { ...merged, flag: 'on, beta, ran' },
      'body, Request': { body: 'ran', sent: 'page', kept: 'kept', flag: 'on, beta' },
      'keys a script sees': 'z,b,a',
    });
    await page.close();
  });

  test(`the popup counts each request a rule changed, once, ${mode}`, async () => {
    const { page, url } = await openPage(debugMode, 'count');
    await page.bringToFront();
    await waitUntilActive(page, 'request-body', `page.${DOMAIN}/request-body/control`);
    const uids = await importRules(COUNT_RULES);
    const ask = (path: string, body: string): Promise<string> =>
      page.evaluate(async ({ p, b }) => (await fetch(`/count/${p}`, { method: 'POST', body: b })).text(), {
        p: path,
        b: body,
      });
    await expect.poll(() => ask('reply', 'x'), { timeout: 10_000 }).toBe('ran');
    // A fresh page, and nothing counted yet.
    await page.reload();
    await expect.poll(() => ask('reply', 'x')).toBe('ran');
    await Promise.all(['1', '2', '3'].map((body) => ask('reply', body)));
    expect(await ask('graphql', '{"operationName":"Other"}')).toBe('plain');
    expect(await ask('graphql', '{"operationName":"Quote"}')).toBe('ran');
    await expect.poll(() => counted(uids, url)).toEqual([4, 1, 0]);

    // A page's own document is the network layer's alone.
    const own = `http://page.${DOMAIN}/count/page?debug=${debugMode}`;
    await page.goto(own);
    const isChanged = (await page.evaluate(() => document.body.textContent)) === 'ran';
    expect(isChanged).toBe(debugMode);
    await page.waitForTimeout(800);
    expect(await counted(uids, own)).toEqual([0, 0, debugMode ? 1 : 0]);
    await deleteRules(uids);
    await page.close();
  });

  test(`what a page asks for in its first script meets its rules once, ${mode}`, async () => {
    const { page } = await openPage(debugMode, 'first', '/page-first');
    for (let load = 0; load < 5; load++) {
      await page.reload();
      await expect
        .poll(() => page.evaluate(() => (window as unknown as { first: object }).first), { timeout: 10_000 })
        .toEqual({
          body: 'plain>ran',
          'body, XHR': 'plain>ran',
          'page-body': 'plain>ran',
          'page-body, XHR': 'plain>ran',
          'own-site': 'plain>ran',
          'own-site, XHR': 'plain>ran',
          'own-page': 'plain>ran',
          'own-page, XHR': 'plain>ran',
          socket: 'ran',
          stream: 'ran',
        });
    }
    await page.close();
  });

  test(`a rule edit leaves an open page’s own hold on fetch alone, ${mode}`, async () => {
    const { page } = await openPage(debugMode, 'edit');
    await waitUntilActive(page, 'request-body', `page.${DOMAIN}/request-body/control`);
    // What a page does with `fetch`: keeps it, and puts its own in front.
    await page.evaluate(() => {
      const kept = window.fetch;
      const calls = { own: 0 };
      window.fetch = (...args) => {
        calls.own++;
        return kept(...args);
      };
      Object.assign(window, { kept, calls });
    });
    const ask = (how: 'kept' | 'own', address: string): Promise<string> =>
      page.evaluate(
        async ({ h, a }) => {
          const fetcher = h === 'own' ? window.fetch : (window as unknown as { kept: typeof fetch }).kept;
          return (await fetcher(`http://${a}`, { method: 'POST', body: 'plain' })).text();
        },
        { h: how, a: address },
      );
    const ownCalls = (): Promise<number> =>
      page.evaluate(() => (window as unknown as { calls: { own: number } }).calls.own);

    const address = `page.${DOMAIN}/added-${debugMode}/x`;
    expect(await ask('kept', address)).toBe('plain');
    const added = await importRules([
      {
        name: `added, ${mode}`,
        type: 'request-body',
        enabled: true,
        // Asked of xhr alone, so the page acts on it in Debug mode too.
        conditions: [
          { type: 'url-filter', values: [`/added-${debugMode}/`] },
          { type: 'resource-types', values: ['xhr'] },
        ],
        action: ACTIONS['request-body'],
      },
    ]);
    await expect.poll(() => ask('kept', address), { timeout: 10_000 }).toBe('ran');
    const before = await ownCalls();
    expect(await ask('own', address)).toBe('ran');
    expect(await ownCalls()).toBe(before + 1);

    await deleteRules(added);
    await expect.poll(() => ask('kept', address), { timeout: 10_000 }).toBe('plain');
    expect(await ask('own', address)).toBe('plain');
    expect(await ownCalls()).toBe(before + 2);
    await page.close();
  });
}

test.describe('a person without a rule', () => {
  /** The captures the pages' rules sent the worker: each rule's uid, in order. */
  const CAPTURES = ['tabResponseOverride', 'tabRequestOverride', 'tabMessageCapture'];

  test.beforeAll(async () => {
    await deleteRules(standingUids);
    await expect
      .poll(() => sw.evaluate(async () => (await chrome.scripting.getRegisteredContentScripts()).length), {
        timeout: 15_000,
      })
      .toBe(0);
    await sw.evaluate((types) => {
      const captured: string[] = [];
      chrome.runtime.onMessage.addListener((message: { type?: string; ruleUid?: string }) => {
        if (types.includes(message?.type ?? '')) captured.push(message.ruleUid ?? '');
      });
      Object.assign(globalThis, { captured });
    }, CAPTURES);
  });

  const capturesOf = (uid: string): Promise<number> =>
    sw.evaluate(
      (wanted) => (globalThis as unknown as { captured: string[] }).captured.filter((each) => each === wanted).length,
      uid,
    );

  /** What of the extension's is in the page: the rules' script, and any script in a world of the extension's own. */
  async function ourScriptsIn(page: Page): Promise<{ inPage: boolean; inOwnWorld: boolean }> {
    const inspector = await context.newCDPSession(page);
    const origins: string[] = [];
    inspector.on('Runtime.executionContextCreated', ({ context: world }) => origins.push(world.origin));
    await inspector.send('Runtime.enable');
    await inspector.detach();
    return {
      inPage: await page.evaluate(() => 'setRules' in Object(Reflect.get(window, '__ohRules') ?? {})),
      inOwnWorld: origins.some((origin) => origin.startsWith('chrome-extension://')),
    };
  }

  for (const debugMode of [false, true]) {
    test(`a rule made after the page has loaded changes its requests and is counted, Debug mode ${debugMode ? 'on' : 'off'}`, async () => {
      const { page, url } = await openPage(debugMode, 'later');
      await page.bringToFront();
      expect(await ourScriptsIn(page)).toEqual({ inPage: false, inOwnWorld: false });

      const ask = (path: string, how: 'fetch' | 'XHR' = 'fetch'): Promise<string> =>
        page.evaluate(
          async ({ p, h }) => {
            if (h === 'fetch') return (await fetch(p, { method: 'POST', body: 'plain' })).text();
            const x = new XMLHttpRequest();
            x.open('POST', p);
            x.send('plain');
            await new Promise((resolve) => x.addEventListener('loadend', resolve));
            return x.responseText;
          },
          { p: `/later/${path}`, h: how },
        );
      expect(await ask('request-body')).toBe('plain');

      // The page sends all the while, so also as the rule comes in.
      await page.evaluate(() => {
        const replies: Promise<string>[] = [];
        const timer = setInterval(() => {
          replies.push(fetch('/later/request-body', { method: 'POST', body: 'plain' }).then((reply) => reply.text()));
        }, 10);
        Object.assign(window, {
          stopSending: async () => {
            clearInterval(timer);
            return (await Promise.all(replies)).filter((reply) => reply === 'ran').length;
          },
        });
      });
      const uids = await importRules(LATER_RULES);
      const [bodyUid, socketUid, streamUid] = uids as [string, string, string];
      await expect.poll(() => ask('request-body'), { timeout: 10_000 }).toBe('ran');
      await page.waitForTimeout(300);
      const changed = await page.evaluate(() =>
        (window as unknown as { stopSending: () => Promise<number> }).stopSending(),
      );
      expect(changed).toBeGreaterThan(5);
      // The one of the poll with them: each one the rule changed was told of.
      await expect.poll(() => capturesOf(bodyUid)).toBe(changed + 1);

      // What was sent before is settled; from here each request counts once.
      await page.waitForTimeout(800);
      const [before] = await counted([bodyUid], url);
      expect([await ask('request-body'), await ask('request-body', 'XHR')]).toEqual(['ran', 'ran']);
      expect(await didRun(page, 'ws', `page.${DOMAIN}/later/ws`)).toBe(true);
      expect(await didRun(page, 'sse', `page.${DOMAIN}/later/sse`)).toBe(true);
      await page.waitForTimeout(800);
      expect(await counted(uids, url)).toEqual([before! + 2, 1, 1]);
      expect([await capturesOf(bodyUid), await capturesOf(socketUid), await capturesOf(streamUid)]).toEqual([
        changed + 3,
        1,
        1,
      ]);

      const [stillUid] = (await importRules([LATER_STILL_RULE])) as [string];
      expect(await ask('request-body')).toBe('ran');
      await expect.poll(() => ask('reply'), { timeout: 10_000 }).toBe('ran');
      expect(await ask('reply', 'XHR')).toBe('ran');
      await expect.poll(() => capturesOf(stillUid)).toBe(2);

      await deleteRules([...uids, stillUid]);
      await expect.poll(() => ask('request-body'), { timeout: 10_000 }).toBe('plain');
      expect(await ask('reply')).toBe('plain');
      expect(await ask('request-body', 'XHR')).toBe('plain');
      await page.close();
    });
  }

  test('in Debug mode a rule that stands alone takes what the browser takes by its URL pattern', async () => {
    const { page } = await openPage(true, 'alone');
    for (const { pattern, takes } of ALONE_PATTERNS) {
      const uids = await importRules(patternRules(pattern));
      const expected = takes.map((at) => ALONE_ADDRESSES[at]);
      await expect
        .poll(() => takenOf(page, ALONE_ADDRESSES), { message: pattern, timeout: 10_000 })
        .toEqual({ browser: expected, judged: expected });
      await deleteRules(uids);
    }
    await page.close();
  });

  test('a rule on what the browser kept is counted on the page, though no request was made', async () => {
    const uids = await importRules([
      {
        name: 'kept picture',
        type: 'header',
        enabled: true,
        conditions: [{ type: 'url-filter', values: ['/kept/picture'] }],
        action: ACTIONS.header,
      },
    ]);
    const { page, url } = await openPage(false, 'kept', '/page-kept-picture');
    await page.bringToFront();
    const tabId = await workbench.tabIdForUrl(url);
    const verdict = async (): Promise<string | undefined> => {
      const { activeRules } = await workbench.rpc<{ activeRules: { id: string; verdict: string }[] }>(
        'getActiveRulesForTab',
        { tabId, tabUrl: page.url() },
      );
      return activeRules.find(({ id }) => id === uids[0])?.verdict;
    };
    const badge = (): Promise<string> => sw.evaluate(() => chrome.action.getBadgeText({}));
    // Asked for over the network once, with the rule standing; then not again.
    await expect(async () => {
      await page.goto(`${url}&at=${Date.now()}`);
      await expect.poll(verdict, { timeout: 2_000 }).toBe('silent');
    }).toPass({ timeout: 15_000 });
    await expect.poll(badge, { timeout: 10_000 }).toBe('1');
    // The page goes on as another one by its own script: that one has not asked for it.
    await page.evaluate(() => history.pushState(null, '', '/page-after'));
    await expect.poll(badge).toBe('');
    await page.waitForTimeout(1_500);
    expect([await badge(), await verdict()]).toEqual(['', undefined]);
    await deleteRules(uids);
    await page.close();
  });
});
