/**
 * The built-in rule templates — the table, and what each example does.
 *
 * The table: every rule type has examples, each key is used once, a mark is
 * one of the two-tone icons a user template picks from, every name is in the
 * English catalog (and the catalog keeps no row the table dropped), every
 * example builds through the editor's own projection to a complete rule the
 * schema accepts, sits on the product host, and names one of six variables
 * where a value is a secret or follows the environment.
 *
 * The examples: each one is run as written — a network rule through its
 * compiler, a page rule through the wrapper the browser installs, on the URL
 * the example's own condition names.
 */

import { RuleSchema } from '@openheaders/core/schemas';
import type { Environment, Rule, RuleCondition, Vault } from '@openheaders/core/types';
import { doesUrlMatchRule, isRuleComplete } from '@openheaders/core/utils';
import {
  collectRuleTemplateStrings,
  resolveRule,
  resolveRuleWithDiagnostics,
  VariableResolver,
} from '@openheaders/core/variables';
import { en } from '@openheaders/i18n';
import {
  blockCompiler,
  CHROMIUM_RESOURCE_VOCABULARY,
  type CompilerContext,
  delayCompiler,
  headerCompiler,
  queryParamCompiler,
  redirectCompiler,
} from '@openheaders/rule-engine/builders';
import {
  buildRequestBodyInjection,
  buildResponseInjection,
  buildSetupInjection,
  buildSseInjection,
  buildWsInjection,
  type Injection,
} from '@openheaders/rule-engine/content-scripts';
import { buildRule } from '@openheaders/ui/workbench/components/rule-fields/build-rule';
import { TWO_TONE_ICON_MAP } from '@openheaders/ui/workbench/components/shared/TwoToneIconPicker';
import {
  type RuleTemplate,
  SYSTEM_TEMPLATE_TREE_BY_TYPE,
  type SystemTemplateNode,
  TEMPLATES_BY_TYPE,
} from '@openheaders/ui/workbench/rule-templates';
import { ALL_RULE_TYPES } from '@openheaders/ui/workbench/rule-type-menu';
import * as v from 'valibot';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// ── The table, as rules ─────────────────────────────────────────────

const ALL: { type: string; template: RuleTemplate }[] = Object.entries(TEMPLATES_BY_TYPE).flatMap(([type, templates]) =>
  templates.map((template) => ({ type, template })),
);

function build(key: string): Rule {
  const entry = ALL.find((candidate) => candidate.template.key === key);
  if (!entry) throw new Error(`no template "${key}"`);
  const { conditions, formValues } = entry.template;
  const built = buildRule({ ruleType: entry.type, conditions, ...formValues }, key, true);
  return v.parse(RuleSchema, { ...built, schemaVersion: 5, uid: 'tplrul01', path: `rules/${key}` });
}

function isType<T extends Rule['type']>(rule: Rule, type: T): rule is Extract<Rule, { type: T }> {
  return rule.type === type;
}

function narrowed<T extends Rule['type']>(rule: Rule, type: T): Extract<Rule, { type: T }> {
  if (!isType(rule, type)) throw new Error(`"${rule.name}" is a ${rule.type} rule, not ${type}`);
  return rule;
}

function ruleOf<T extends Rule['type']>(key: string, type: T): Extract<Rule, { type: T }> {
  return narrowed(build(key), type);
}

// ── Variables an example names, set as a user would set them ────────

const ENVIRONMENT: Environment = {
  schemaVersion: 5,
  uid: 'env00001',
  name: 'Staging',
  variables: [
    { uid: 'var00001', name: 'TENANT', value: 'acme', type: 'default' },
    { uid: 'var00002', name: 'API_URL', value: 'http://localhost:8080/api', type: 'default' },
    { uid: 'var00003', name: 'STAGING_USER', value: 'john.doe', type: 'default' },
  ],
};

const VAULT: Vault = {
  schemaVersion: 5,
  secrets: [
    { uid: 'vlt00001', kind: 'string', name: 'API_KEY', value: 'key_1' },
    { uid: 'vlt00002', kind: 'string', name: 'STAGING_PW', value: 'pw_1' },
  ],
};

function resolverWithVariables(): VariableResolver {
  const resolver = new VariableResolver();
  resolver.setEnvironments([ENVIRONMENT]);
  resolver.setActiveEnvironmentId(ENVIRONMENT.uid);
  resolver.setVault(VAULT);
  resolver.setLiveRegistry(new Map([['accessToken', { value: 'tok_1', workflowUid: 'wfl00001' }]]));
  return resolver;
}

function resolvedOf<T extends Rule['type']>(key: string, type: T): Extract<Rule, { type: T }> {
  return narrowed(resolveRule(build(key), resolverWithVariables()), type);
}

function unresolvedReferences(key: string): string[] {
  return resolveRuleWithDiagnostics(build(key), new VariableResolver()).errors.map((error) => error.reference);
}

function compilerContext(): CompilerContext {
  let id = 1;
  return {
    allocateId: () => id++,
    settings: { liveRulesMode: false, resourceVocabulary: CHROMIUM_RESOURCE_VOCABULARY },
  };
}

const SITE = 'openheaders.com';
const NOTES_URL = `https://${SITE}/api/notes`;
const NOTE_URL = `${NOTES_URL}/note_1`;
const GRAPHQL_URL = `https://${SITE}/graphql`;

// ── The table ───────────────────────────────────────────────────────

describe('built-in rule templates — the table', () => {
  it('holds 34 examples over the eleven rule types, in the rule-type menus’ order, each key once', () => {
    expect(ALL).toHaveLength(34);
    expect(new Set(ALL.map((entry) => entry.template.key)).size).toBe(34);
    expect(Object.keys(TEMPLATES_BY_TYPE)).toEqual(ALL_RULE_TYPES.map((ruleType) => ruleType.key));
  });

  it('marks every example with a two-tone icon the user template picker offers', () => {
    const unknown = ALL.filter((entry) => !(entry.template.icon in TWO_TONE_ICON_MAP)).map(
      (entry) => entry.template.key,
    );
    expect(unknown).toEqual([]);
  });

  it('names every example and folder in the English catalog, which keeps no row the table dropped', () => {
    const used = new Set<string>(['shared.ruleTemplates.blankRule']);
    const walk = (nodes: SystemTemplateNode[]): void => {
      for (const node of nodes) {
        if (node.kind === 'folder') {
          used.add(node.nameKey);
          walk(node.children);
        } else {
          used.add(node.template.nameKey);
          used.add(node.template.descriptionKey);
        }
      }
    };
    for (const tree of Object.values(SYSTEM_TEMPLATE_TREE_BY_TYPE)) walk(tree);

    const inCatalog = Object.keys(en).filter((key) => key.startsWith('shared.ruleTemplates.'));
    expect(new Set(inCatalog)).toEqual(used);
  });

  it('gives a folder only to a type with more than three examples', () => {
    for (const [type, tree] of Object.entries(SYSTEM_TEMPLATE_TREE_BY_TYPE)) {
      const hasFolder = tree.some((node) => node.kind === 'folder');
      expect({ type, hasFolder }).toEqual({ type, hasFolder: TEMPLATES_BY_TYPE[type].length > 3 });
    }
  });

  it.each(ALL.map((entry) => entry.template.key))('builds "%s" to a complete rule the schema accepts', (key) => {
    expect(isRuleComplete(build(key))).toBe(true);
  });

  it('puts every condition on the product host, and a block example on the host it is about', () => {
    const hostsOf = (condition: RuleCondition): string[] => {
      if (condition.type === 'request-domains') return condition.values;
      if (condition.type === 'url-filter') {
        return condition.values.map((value) => new URL(value.replace('*://', 'https://')).hostname);
      }
      if (condition.type === 'url-regex') {
        return condition.values.map((value) => (value.startsWith('^https://openheaders\\.com/') ? SITE : value));
      }
      return [];
    };
    const offSite = ALL.filter((entry) => entry.type !== 'block')
      .flatMap((entry) => entry.template.conditions.flatMap(hostsOf).map((host) => ({ key: entry.template.key, host })))
      .filter((row) => row.host !== SITE);
    expect(offSite).toEqual([]);
    expect(ALL.every((entry) => entry.template.conditions.flatMap(hostsOf).length > 0)).toBe(true);
  });

  it('names six variables, and no body carries a reference by accident', () => {
    const references = new Set<string>();
    for (const entry of ALL) {
      for (const text of collectRuleTemplateStrings(build(entry.template.key))) {
        for (const match of text.matchAll(/\{\{([^}]+)\}\}/g)) references.add(match[1]);
      }
    }
    expect([...references].sort()).toEqual([
      'env.API_URL',
      'env.STAGING_USER',
      'env.TENANT',
      'live.accessToken',
      'vault.API_KEY',
      'vault.STAGING_PW',
    ]);
  });
});

// ── Network rules, through their compilers ──────────────────────────

describe('built-in rule templates — the network examples', () => {
  it.each([
    ['live-bearer', 'live.accessToken', 'Authorization', 'Bearer tok_1'],
    ['api-auth', 'vault.API_KEY', 'X-API-Key', 'key_1'],
    ['env-header', 'env.TENANT', 'X-Tenant', 'acme'],
  ])('"%s" stays off the wire until %s exists, then sends it', (key, reference, header, value) => {
    expect(unresolvedReferences(key)).toEqual([reference]);
    expect(headerCompiler.compile(ruleOf(key, 'header'), compilerContext()).dynamicRules ?? []).toEqual([]);

    const rules = headerCompiler.compile(resolvedOf(key, 'header'), compilerContext()).dynamicRules ?? [];
    expect(rules).toHaveLength(1);
    expect(rules[0].condition.requestDomains).toEqual([SITE]);
    const sent = (rules[0].action.requestHeaders ?? []).map((mod) => [
      mod.header.toLowerCase(),
      mod.operation,
      mod.value,
    ]);
    expect(sent).toEqual([[header.toLowerCase(), 'set', value]]);
  });

  it('"cors-bypass" sets the three allow headers on pages and sub-resources, and no credentials header', () => {
    const rules = headerCompiler.compile(ruleOf('cors-bypass', 'header'), compilerContext()).dynamicRules ?? [];
    expect(rules).toHaveLength(2);
    for (const rule of rules) {
      expect((rule.action.responseHeaders ?? []).map((mod) => [mod.header.toLowerCase(), mod.value])).toEqual([
        ['access-control-allow-origin', '*'],
        ['access-control-allow-methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS'],
        ['access-control-allow-headers', '*'],
      ]);
    }
  });

  it('"remove-csp" removes both policy headers', () => {
    const [rule] = headerCompiler.compile(ruleOf('remove-csp', 'header'), compilerContext()).dynamicRules ?? [];
    expect((rule.action.responseHeaders ?? []).map((mod) => [mod.header.toLowerCase(), mod.operation])).toEqual([
      ['content-security-policy', 'remove'],
      ['content-security-policy-report-only', 'remove'],
    ]);
  });

  it('"no-cache" asks for a fresh copy and tells the browser to keep none', () => {
    const [rule] = headerCompiler.compile(ruleOf('no-cache', 'header'), compilerContext()).dynamicRules ?? [];
    expect((rule.action.requestHeaders ?? []).map((mod) => [mod.header.toLowerCase(), mod.value])).toEqual([
      ['cache-control', 'no-cache'],
    ]);
    expect((rule.action.responseHeaders ?? []).map((mod) => [mod.header.toLowerCase(), mod.value])).toEqual([
      ['cache-control', 'no-store'],
    ]);
  });

  it('"custom-ua" sends a phone browser’s User-Agent', () => {
    const [rule] = headerCompiler.compile(ruleOf('custom-ua', 'header'), compilerContext()).dynamicRules ?? [];
    const [mod] = rule.action.requestHeaders ?? [];
    expect(mod.header.toLowerCase()).toBe('user-agent');
    expect(mod.value).toMatch(/Android.+Mobile/);
  });

  it('"add-debug" adds debug=true to calls under /api only', () => {
    const [rule] = queryParamCompiler.compile(ruleOf('add-debug', 'query-param'), compilerContext()).dynamicRules ?? [];
    expect(rule.condition.urlFilter).toBe(`*://${SITE}/api/*`);
    expect(rule.action.redirect?.transform?.queryTransform?.addOrReplaceParams).toEqual([
      { key: 'debug', value: 'true' },
    ]);
  });

  it('"feature-flag" adds the flag to page addresses on the site', () => {
    const [rule] =
      queryParamCompiler.compile(ruleOf('feature-flag', 'query-param'), compilerContext()).dynamicRules ?? [];
    expect(rule.condition.requestDomains).toEqual([SITE]);
    expect(rule.condition.resourceTypes).toEqual(['main_frame']);
    expect(rule.action.redirect?.transform?.queryTransform?.addOrReplaceParams).toEqual([
      { key: 'feature', value: 'new-editor' },
    ]);
  });

  it('"block-trackers" blocks scripts and calls to the two analytics hosts', () => {
    const [rule] = blockCompiler.compile(ruleOf('block-trackers', 'block'), compilerContext()).dynamicRules ?? [];
    expect(rule.action.type).toBe('block');
    expect(rule.condition.requestDomains).toEqual(['google-analytics.com', 'googletagmanager.com']);
    expect(rule.condition.resourceTypes).toEqual(['script', 'xmlhttprequest']);
  });

  it('"block-dependency" blocks scripts from one host', () => {
    const [rule] = blockCompiler.compile(ruleOf('block-dependency', 'block'), compilerContext()).dynamicRules ?? [];
    expect(rule.action.type).toBe('block');
    expect(rule.condition.requestDomains).toHaveLength(1);
    expect(rule.condition.resourceTypes).toEqual(['script']);
  });

  it('"redirect-domain" sends a file under /assets to the same path on the local server', () => {
    const [rule] =
      redirectCompiler.compile(ruleOf('redirect-domain', 'redirect'), compilerContext()).dynamicRules ?? [];
    expect(rule.action.redirect).toEqual({ regexSubstitution: 'http://localhost:5173/assets/\\1' });
    const asset = `https://${SITE}/assets/icons/chrome.svg`;
    const [, file] = new RegExp(rule.condition.regexFilter ?? '').exec(asset) ?? [];
    expect(file).toBe('icons/chrome.svg');
    expect(new RegExp(rule.condition.regexFilter ?? '').test(`https://${SITE}/`)).toBe(false);
  });

  it('"redirect-env" stays off the wire until env.API_URL exists, then keeps the path behind it', () => {
    expect(unresolvedReferences('redirect-env')).toEqual(['env.API_URL']);

    const [rule] =
      redirectCompiler.compile(resolvedOf('redirect-env', 'redirect'), compilerContext()).dynamicRules ?? [];
    expect(rule.action.redirect).toEqual({ regexSubstitution: 'http://localhost:8080/api/\\1' });
    const [, path] = new RegExp(rule.condition.regexFilter ?? '').exec(NOTE_URL) ?? [];
    expect(path).toBe('notes/note_1');
  });

  it('"slow-api" holds calls under /api for two seconds and leaves the rest of the site alone', () => {
    const rule = ruleOf('slow-api', 'delay');
    expect(rule.action.delayMs).toBe(2000);
    expect(doesUrlMatchRule(NOTES_URL, rule)).toBe(true);
    expect(doesUrlMatchRule(`https://${SITE}/`, rule)).toBe(false);

    const [session] = delayCompiler.compile(rule, compilerContext()).sessionRules ?? [];
    expect(new RegExp(session.condition.regexFilter ?? '').test(NOTES_URL)).toBe(true);
    expect(session.action.redirect?.regexSubstitution).toContain('ms=2000');
  });

  it('"auth-staging" answers with the environment’s user and the vault’s password once both exist', () => {
    expect(unresolvedReferences('auth-staging').sort()).toEqual(['env.STAGING_USER', 'vault.STAGING_PW']);
    expect(resolvedOf('auth-staging', 'auth').action).toEqual({ username: 'john.doe', password: 'pw_1' });
  });
});

// ── Page rules, through the wrappers the browser installs ───────────

class FakeWebSocket extends EventTarget {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;
  readyState = FakeWebSocket.OPEN;
  constructor(
    readonly url: string | URL,
    _protocols?: string | string[],
  ) {
    super();
  }
  send(_data: unknown): void {}
}

class FakeEventSource extends EventTarget {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSED = 2;
  readyState = FakeEventSource.OPEN;
  constructor(
    readonly url: string | URL,
    _init?: EventSourceInit,
  ) {
    super();
  }
}

interface WindowWithStreams {
  WebSocket: typeof FakeWebSocket;
  EventSource: typeof FakeEventSource;
}

const streams = window as unknown as WindowWithStreams;

function install(injection: Injection | null): void {
  if (injection === null) throw new Error('the rule installs nothing in a page');
  if (injection.kind === 'func') (injection.func as (cfg: unknown) => void)(injection.args[0]);
  else new Function(injection.code)();
}

/** A synthetic frame or event is delivered one tick after its trigger. */
function nextTick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 1));
}

function dataSeenBy(target: EventTarget, type: string): unknown[] {
  const seen: unknown[] = [];
  target.addEventListener(type, (event) => {
    if (event instanceof MessageEvent) seen.push(event.data);
  });
  return seen;
}

describe('built-in rule templates — the page examples', () => {
  const pristine = {
    fetch: window.fetch,
    xhrOpen: XMLHttpRequest.prototype.open,
    xhrSend: XMLHttpRequest.prototype.send,
  };
  const serverFetch = vi.fn<typeof fetch>();

  /** The last body that reached the server's side of `fetch`. */
  function sentBody(): unknown {
    return serverFetch.mock.calls.at(-1)?.[1]?.body;
  }

  beforeEach(() => {
    serverFetch.mockReset();
    serverFetch.mockImplementation(async () => new Response('"from the server"', { status: 200 }));
    window.fetch = serverFetch;
    streams.WebSocket = FakeWebSocket;
    streams.EventSource = FakeEventSource;
    install(buildSetupInjection());
  });

  afterEach(() => {
    window.fetch = pristine.fetch;
    XMLHttpRequest.prototype.open = pristine.xhrOpen;
    XMLHttpRequest.prototype.send = pristine.xhrSend;
    delete (window as unknown as { __ohOrig?: unknown }).__ohOrig;
    localStorage.clear();
    vi.restoreAllMocks();
  });

  // ── request body ──

  it('"rest-body-override" replaces the body of a call to /api/notes', async () => {
    install(buildRequestBodyInjection(ruleOf('rest-body-override', 'request-body')));

    await window.fetch(NOTES_URL, { method: 'POST', body: '{"title":"Typed by the page"}' });

    expect(JSON.parse(String(sentBody()))).toEqual({
      title: 'Release checklist',
      body: 'Tag the build, then publish.',
      tags: ['release'],
    });
  });

  it('"graphql-override" replaces CreateNote’s body and lets another operation pass', async () => {
    install(buildRequestBodyInjection(ruleOf('graphql-override', 'request-body')));
    const other = '{"operationName":"ViewerNotes","query":"query ViewerNotes { viewer { id } }"}';

    await window.fetch(GRAPHQL_URL, { method: 'POST', body: '{"operationName":"CreateNote","variables":{}}' });
    expect(JSON.parse(String(sentBody())).variables.input.title).toBe('Release checklist');

    await window.fetch(GRAPHQL_URL, { method: 'POST', body: other });
    expect(sentBody()).toBe(other);
  });

  it('"body-add-field" adds the field to a JSON POST and to nothing else', async () => {
    install(buildRequestBodyInjection(ruleOf('body-add-field', 'request-body')));

    await window.fetch(NOTES_URL, { method: 'POST', body: '{"title":"Release checklist"}' });
    expect(JSON.parse(String(sentBody()))).toEqual({ title: 'Release checklist', draft: true });

    await window.fetch(NOTE_URL, { method: 'PUT', body: '{"title":"Release checklist"}' });
    expect(sentBody()).toBe('{"title":"Release checklist"}');

    await window.fetch(NOTES_URL, { method: 'POST', body: 'not json' });
    expect(sentBody()).toBe('not json');
  });

  // ── response ──

  it.each([
    ['mock-200', 200, [{ id: 'note_1', title: 'Release checklist' }]],
    ['mock-empty', 200, []],
    ['mock-401', 401, { message: 'Sign in to continue' }],
    ['mock-429', 429, { message: 'Too many requests' }],
    ['mock-500', 500, { message: 'Something went wrong' }],
  ])('"%s" answers /api/notes with %i and the request never reaches the server', async (key, status, body) => {
    install(buildResponseInjection(ruleOf(key, 'response')));

    const response = await window.fetch(NOTES_URL);

    expect(response.status).toBe(status);
    expect(response.headers.get('content-type')).toBe('application/json');
    expect(await response.json()).toMatchObject(body);
    expect(serverFetch).not.toHaveBeenCalled();
  });

  it('"mock-429" carries Retry-After: 30', async () => {
    install(buildResponseInjection(ruleOf('mock-429', 'response')));

    const response = await window.fetch(NOTES_URL);

    expect(response.headers.get('retry-after')).toBe('30');
  });

  it('"mock-graphql" answers ViewerNotes from here and lets another operation reach the server', async () => {
    install(buildResponseInjection(ruleOf('mock-graphql', 'response')));

    const mocked = await window.fetch(GRAPHQL_URL, { method: 'POST', body: '{"operationName":"ViewerNotes"}' });
    expect((await mocked.json()).data.viewer.notes[0].title).toBe('Release checklist');
    expect(serverFetch).not.toHaveBeenCalled();

    const real = await window.fetch(GRAPHQL_URL, { method: 'POST', body: '{"operationName":"CreateNote"}' });
    expect(await real.json()).toBe('from the server');
  });

  it('"mock-dynamic" changes the title of the real note and leaves other JSON as the server sent it', async () => {
    install(buildResponseInjection(ruleOf('mock-dynamic', 'response')));

    serverFetch.mockImplementation(async () => new Response('{"id":"note_1","title":"Release checklist"}'));
    const note = await window.fetch(NOTE_URL);
    expect(await note.json()).toEqual({ id: 'note_1', title: 'Release checklist (edited)' });

    serverFetch.mockImplementation(async () => new Response('{"message":"Note not found"}', { status: 404 }));
    const missing = await window.fetch(NOTE_URL);
    expect(missing.status).toBe(404);
    expect(await missing.json()).toEqual({ message: 'Note not found' });
  });

  it('"mock-dynamic-graphql" keeps the real data and reports one field in error', async () => {
    install(buildResponseInjection(ruleOf('mock-dynamic-graphql', 'response')));
    serverFetch.mockImplementation(
      async () =>
        new Response(
          '{"data":{"viewer":{"notes":[{"id":"note_1","title":"Release checklist","body":"Tag the build."}]}}}',
        ),
    );

    const response = await window.fetch(GRAPHQL_URL, { method: 'POST', body: '{"operationName":"ViewerNotes"}' });

    expect(await response.json()).toEqual({
      data: { viewer: { notes: [{ id: 'note_1', title: 'Release checklist', body: null }] } },
      errors: [{ message: 'Could not load the body', path: ['viewer', 'notes', 0, 'body'] }],
    });
  });

  // ── inject ──

  it('"env-ribbon" is a stylesheet for pages on the site', () => {
    const rule = ruleOf('env-ribbon', 'inject');
    expect(rule.action).toMatchObject({ injectType: 'css', source: 'code' });
    expect(rule.action.code).toContain('content: "STAGING"');
    expect(doesUrlMatchRule(`https://${SITE}/`, rule)).toBe(true);
  });

  it('"seed-flags" runs as early as possible and leaves the flags where the app reads them', () => {
    const rule = ruleOf('seed-flags', 'inject');
    expect(rule.action.position).toBe('head');

    new Function(rule.action.code)();

    expect(JSON.parse(localStorage.getItem('featureFlags') ?? '')).toEqual({ newEditor: true, sharedNotes: false });
  });

  it('"console-logger" logs a fetch and passes it on unchanged', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    new Function(ruleOf('console-logger', 'inject').action.code)();

    const response = await window.fetch(NOTES_URL, { method: 'POST', body: '{}' });

    expect(log).toHaveBeenCalledWith('[fetch]', 'POST', NOTES_URL);
    expect(serverFetch).toHaveBeenCalledWith(NOTES_URL, { method: 'POST', body: '{}' });
    expect(await response.json()).toBe('from the server');
  });

  // ── WebSocket ──

  const SOCKET_URL = `wss://${SITE}/notes/events`;

  it('the WebSocket examples act on the notes socket and on no other', () => {
    for (const key of ['ws-inject-open', 'ws-rewrite', 'ws-drop']) {
      const rule = ruleOf(key, 'ws');
      expect(doesUrlMatchRule(SOCKET_URL, rule)).toBe(true);
      expect(doesUrlMatchRule(`wss://${SITE}/other`, rule)).toBe(false);
    }
  });

  it('"ws-inject-open" delivers a note event when the socket opens', async () => {
    install(buildWsInjection(ruleOf('ws-inject-open', 'ws')));
    const socket = new streams.WebSocket(SOCKET_URL);
    const seen = dataSeenBy(socket, 'message');

    socket.dispatchEvent(new Event('open'));
    await nextTick();

    expect(seen.map((data) => JSON.parse(String(data)))).toEqual([
      { change: 'created', note: { id: 'note_1', title: 'Release checklist', tags: ['release'] }, sequence: 1 },
    ]);
  });

  it('"ws-rewrite" replaces an update and lets another message through', () => {
    install(buildWsInjection(ruleOf('ws-rewrite', 'ws')));
    const socket = new streams.WebSocket(SOCKET_URL);
    const seen = dataSeenBy(socket, 'message');
    const created = '{"change":"created","note":{"id":"note_2","title":"Standup"},"sequence":7}';

    socket.dispatchEvent(new MessageEvent('message', { data: created }));
    socket.dispatchEvent(
      new MessageEvent('message', { data: '{"change":"updated","note":{"id":"note_1","title":"Typed"},"sequence":8}' }),
    );

    expect(seen[0]).toBe(created);
    expect(JSON.parse(String(seen[1])).note.title).toBe('Release checklist (edited)');
    expect(seen).toHaveLength(2);
  });

  it('"ws-drop" keeps a heartbeat from the page and lets another message through', () => {
    install(buildWsInjection(ruleOf('ws-drop', 'ws')));
    const socket = new streams.WebSocket(SOCKET_URL);
    const seen = dataSeenBy(socket, 'message');

    socket.dispatchEvent(new MessageEvent('message', { data: '{"type":"heartbeat"}' }));
    socket.dispatchEvent(new MessageEvent('message', { data: '{"change":"deleted"}' }));

    expect(seen).toEqual(['{"change":"deleted"}']);
  });

  // ── Server-sent events ──

  const STREAM_URL = `https://${SITE}/notes/stream`;

  it('"sse-inject-open" delivers an event named notification when the stream opens', async () => {
    install(buildSseInjection(ruleOf('sse-inject-open', 'sse')));
    const stream = new streams.EventSource(STREAM_URL);
    const seen = dataSeenBy(stream, 'notification');

    stream.dispatchEvent(new Event('open'));
    await nextTick();

    expect(seen.map((data) => JSON.parse(String(data)))).toEqual([
      { noteId: 'note_1', message: 'Release checklist was shared with you' },
    ]);
  });

  it('"sse-rewrite" replaces the data of an event named update and of no other', () => {
    install(buildSseInjection(ruleOf('sse-rewrite', 'sse')));
    const stream = new streams.EventSource(STREAM_URL);
    const updates = dataSeenBy(stream, 'update');
    const messages = dataSeenBy(stream, 'message');

    stream.dispatchEvent(new MessageEvent('update', { data: 'from the server' }));
    stream.dispatchEvent(new MessageEvent('message', { data: 'from the server' }));

    expect(updates.map((data) => JSON.parse(String(data)).change)).toEqual(['updated']);
    expect(messages).toEqual(['from the server']);
  });
});
