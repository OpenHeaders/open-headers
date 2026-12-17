/**
 * What the browser and the disk keep for the pages to come: the page's script,
 * with the parts the rules ask for and in the pages they name, the relay beside
 * it, and the list of rules. They stand as long as the rules do and no longer. A
 * value of a secret manager is kept in the browser's memory alone.
 */

import type { DelayRule, HeaderRule, Rule, RuleCondition, WsRule } from '@openheaders/core/types';
import { compilePageRuleList, PAGE_RULES_COPY_KEY, type PageRuleList } from '@openheaders/rule-engine/page-rules';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { PAGE_RULES_FILES } from '@/background/page-rules-script';

type Keeper = typeof import('@/background/page-rules-keeper');
type Manager = typeof import('@/background/inject-manager');
type Registered = chrome.scripting.RegisteredContentScript;

const PAGE = 'https://app.openheaders.io/';
const base = { schemaVersion: 5 as const, path: 'rules/r', name: 'R', enabled: true };
const onApi: RuleCondition = { uid: 'c0', type: 'url-filter', values: ['*://api.openheaders.io/*'] };

const delayRule = (uid = 'slow', ...conditions: RuleCondition[]): DelayRule => ({
  ...base,
  uid,
  type: 'delay',
  conditions: [onApi, ...conditions],
  action: { delayMs: 5 },
});
const socketRule: WsRule = {
  ...base,
  uid: 'socket',
  type: 'ws',
  conditions: [{ uid: 'c0', type: 'url-filter', values: ['wss://api.openheaders.io/*'] }],
  action: { operation: 'drop', direction: 'receive' },
};
const mergeRule = (value: string): HeaderRule => ({
  ...base,
  uid: 'merge',
  type: 'header',
  conditions: [onApi],
  action: {
    requestHeaders: [{ uid: 'm', operation: 'merge', headerName: 'X-Key', value }],
    responseHeaders: [],
  },
});

const { local, session } = chrome.storage;
const { scripting } = chrome;

/** The profile: it outlives a life of the worker. */
let disk: Record<string, unknown>;
let memory: Record<string, unknown>;
let registered: Registered[];
/** What open tabs were handed: lists and files. */
let pushed: number;

beforeEach(() => {
  vi.resetAllMocks();
  disk = {};
  memory = {};
  registered = [];
  pushed = 0;
  for (const [area, kept] of [
    [local, disk],
    [session, memory],
  ] as const) {
    vi.mocked(area.get).mockImplementation((async (key: string) => ({ [key]: kept[key] })) as never);
    vi.mocked(area.set).mockImplementation((async (items: object) => void Object.assign(kept, items)) as never);
    vi.mocked(area.remove).mockImplementation((async (key: string) => void Reflect.deleteProperty(kept, key)) as never);
  }
  vi.mocked(scripting.getRegisteredContentScripts).mockImplementation((async () => registered) as never);
  vi.mocked(scripting.registerContentScripts).mockImplementation((async (scripts: Registered[]) => {
    registered = [...registered, ...scripts];
  }) as never);
  vi.mocked(scripting.updateContentScripts).mockImplementation((async (scripts: Registered[]) => {
    registered = registered.map((before) => scripts.find(({ id }) => id === before.id) ?? before);
  }) as never);
  vi.mocked(scripting.unregisterContentScripts).mockImplementation((async ({ ids }: { ids: string[] }) => {
    registered = registered.filter(({ id }) => !ids.includes(id));
  }) as never);
  vi.mocked(scripting.executeScript).mockImplementation((async () => {
    pushed++;
    return [{ result: { isTaken: true, isHeard: true } }];
  }) as never);
  vi.mocked(chrome.tabs.query).mockImplementation((async () => [{ id: 1, url: PAGE }]) as never);
  vi.mocked(chrome.tabs.get).mockImplementation((async () => ({ id: 1, url: PAGE })) as never);
});

/** A life of the worker of its own: what it knew before is gone. */
async function wakeWorker(): Promise<Keeper & Manager> {
  vi.resetModules();
  return {
    ...(await import('@/background/page-rules-keeper')),
    ...(await import('@/background/inject-manager')),
  };
}

/** The rules as the worker keeps them, all of them on disk. */
const keep = (worker: Keeper, ...rules: Rule[]): Promise<boolean> => {
  const list = compilePageRuleList(rules);
  return worker.keepPageRules(list, list);
};
const script = (): Registered | undefined => registered.find(({ id }) => id === 'page-rules');
const relay = (): Registered | undefined => registered.find(({ id }) => id === 'page-rules-relay');
const from = (...hosts: string[]): RuleCondition => ({ uid: 'i', type: 'initiator-domains', values: hosts });
const keptUids = (): string[] =>
  (JSON.parse(String(disk[PAGE_RULES_COPY_KEY])) as PageRuleList).rules.map(({ uid }) => uid);
/** Everything the worker started by then is done. */
const settled = () => new Promise((resolve) => setTimeout(resolve, 5));

describe('the script the browser puts into pages', () => {
  it('runs before the page’s code, in its own world, over a browser restart, with the parts the rules ask for', async () => {
    const worker = await wakeWorker();
    await keep(worker, delayRule());
    const always = { runAt: 'document_start', persistAcrossSessions: true };
    expect(registered).toEqual([
      { id: 'page-rules-relay', js: [PAGE_RULES_FILES.relay], matches: ['<all_urls>'], ...always },
      {
        id: 'page-rules',
        js: [PAGE_RULES_FILES.list, PAGE_RULES_FILES.requests],
        matches: ['<all_urls>'],
        world: 'MAIN',
        ...always,
      },
    ]);
    await keep(worker, socketRule);
    expect(script()!.js).toEqual([PAGE_RULES_FILES.list, PAGE_RULES_FILES.sockets]);
  });

  it('goes only into the pages the rules name, where each names some', async () => {
    const worker = await wakeWorker();
    const named = delayRule('named', from('App.openheaders.io', '127.0.0.1'));
    await keep(worker, named);
    expect(script()!.matches).toEqual(['*://*.app.openheaders.io/*', '*://*.127.0.0.1/*']);
    await keep(worker, named, socketRule);
    expect(script()!.matches).toEqual(['<all_urls>']);
    await keep(worker, delayRule('port', from('app.openheaders.io:8080')));
    expect(script()!.matches).toEqual(['<all_urls>']);
  });

  it('goes with its relay, also into the pages of a rule that is only announced', async () => {
    const { updateScriptableRules } = await wakeWorker();
    const secret = mergeRule('s3cret');
    secret.conditions = [onApi, from('admin.openheaders.io')];
    updateScriptableRules([secret], [], new Map([['merge', 'action']]));
    await settled();
    for (const { matches } of [script()!, relay()!]) expect(matches).toEqual(['*://*.admin.openheaders.io/*']);
    expect(script()!.js).toEqual([PAGE_RULES_FILES.list, PAGE_RULES_FILES.requests]);
  });

  it('is gone with the last rule, and the copy with it', async () => {
    const worker = await wakeWorker();
    await keep(worker, delayRule());
    expect(worker.startedFromKept(Date.now())).toBe(true);
    await keep(worker);
    expect([registered, disk]).toEqual([[], {}]);
    expect(worker.startedFromKept(Date.now())).toBe(false);
  });

  it.each([
    ['refuses the script', () => vi.mocked(scripting.registerContentScripts).mockRejectedValue(new Error('world'))],
    ['has no room for the copy', () => vi.mocked(local.set).mockRejectedValue(new Error('QUOTA_BYTES') as never)],
  ])('a browser that %s keeps neither, and pages are given their rules as they open', async (_what, fail) => {
    fail();
    const worker = await wakeWorker();
    expect(await keep(worker, delayRule())).toBe(false);
    expect([registered, disk]).toEqual([[], {}]);
    expect(worker.startedFromKept(Date.now())).toBe(false);
  });

  it('a browser that does not give the script back leaves it no rule to act by', async () => {
    const worker = await wakeWorker();
    await keep(worker, delayRule());
    vi.mocked(scripting.unregisterContentScripts).mockRejectedValue(new Error('busy'));
    await keep(worker);
    expect(disk).toEqual({});
  });

  it('of several edits the last one stands', async () => {
    const worker = await wakeWorker();
    await Promise.all(['a', 'b', 'c'].map((uid) => keep(worker, delayRule(uid))));
    expect(keptUids()).toEqual(['c']);
    expect(local.set).toHaveBeenCalledTimes(1);
  });
});

describe('the rules and the copy', () => {
  it('a secret manager’s value is never written, nor kept once a value becomes one', async () => {
    const { updateScriptableRules } = await wakeWorker();
    updateScriptableRules([delayRule(), mergeRule('s3cret')]);
    await settled();
    expect(keptUids()).toEqual(['slow', 'merge']);
    updateScriptableRules([delayRule(), mergeRule('s3cret')], [], new Map([['merge', 'action']]));
    await settled();
    expect(keptUids()).toEqual(['slow']);
    expect(JSON.stringify(disk)).not.toContain('s3cret');
  });

  it('announces a rule with such a value by the requests it takes, and keeps the whole in memory', async () => {
    const { updateScriptableRules, readWholeRules } = await wakeWorker();
    const inAddress = mergeRule('plain');
    inAddress.uid = 'address';
    updateScriptableRules([delayRule(), mergeRule('s3cret')], [], new Map([['merge', 'action']]));
    await settled();
    const kept = (area: Record<string, unknown>): PageRuleList => JSON.parse(String(area[PAGE_RULES_COPY_KEY]));
    const [slow] = kept(disk).rules;
    expect(kept(disk).awaited).toEqual([{ part: 'requests', gate: slow!.gate }]);
    expect(kept(memory).rules.map(({ uid }) => uid)).toEqual(['slow', 'merge']);
    expect(await readWholeRules()).toEqual(kept(memory));

    updateScriptableRules([inAddress], [], new Map([['address', 'conditions']]));
    await settled();
    expect(kept(disk)).toMatchObject({ rules: [], awaited: [{ gate: { regexSources: [''] } }] });
    updateScriptableRules([delayRule()]);
    await settled();
    expect(memory).toEqual({});
  });

  it('a worker that has just woken answers by what the one before it left, the first of a session by its rules', async () => {
    const before = await wakeWorker();
    before.updateScriptableRules([mergeRule('s3cret')], [], new Map([['merge', 'action']]));
    await settled();
    const after = await wakeWorker();
    expect((await after.readWholeRules()).rules.map(({ uid }) => uid)).toEqual(['merge']);

    Reflect.deleteProperty(memory, PAGE_RULES_COPY_KEY);
    const first = await wakeWorker();
    const asked = first.readWholeRules();
    first.updateScriptableRules([delayRule()]);
    expect((await asked).rules.map(({ uid }) => uid)).toEqual(['slow']);
  });

  it('a rule about the party is on disk as any other', async () => {
    const { updateScriptableRules } = await wakeWorker();
    updateScriptableRules([delayRule('party', { uid: 'p', type: 'domain-type', values: ['thirdParty'] })]);
    await settled();
    expect(keptUids()).toEqual(['party']);
  });

  it('a pause takes them away', async () => {
    const { updateScriptableRules } = await wakeWorker();
    updateScriptableRules([delayRule()]);
    await settled();
    updateScriptableRules([]);
    await settled();
    expect([registered, disk]).toEqual([[], {}]);
  });
});

describe('the pages that are open when the worker wakes', () => {
  it('are given nothing where they started from these very rules, and nothing is written', async () => {
    const before = await wakeWorker();
    before.updateScriptableRules([delayRule()]);
    await settled();
    pushed = 0;
    vi.mocked(local.set).mockClear();

    const { updateScriptableRules, startedFromKept } = await wakeWorker();
    updateScriptableRules([delayRule()]);
    await settled();
    expect(pushed).toBe(0);
    expect(local.set).not.toHaveBeenCalled();
    expect(startedFromKept(Date.now())).toBe(true);
  });

  it.each<[string, () => Rule[], ReadonlyMap<string, 'action'>]>([
    ['the rules changed meanwhile', () => [delayRule('other')], new Map()],
    ['a rule of theirs is not on disk', () => [delayRule(), mergeRule('s3cret')], new Map([['merge', 'action']])],
  ])('are given the rules where %s', async (_why, rules, secret) => {
    const before = await wakeWorker();
    before.updateScriptableRules([delayRule()]);
    await settled();
    pushed = 0;
    (await wakeWorker()).updateScriptableRules(rules(), [], secret);
    await expect.poll(() => pushed).toBeGreaterThan(0);
  });

  it('are given them after an install or an update, which leaves the browser no script', async () => {
    (await wakeWorker()).updateScriptableRules([delayRule()]);
    await expect.poll(() => pushed).toBeGreaterThan(0);
  });

  it('are given nothing where there is no rule', async () => {
    (await wakeWorker()).updateScriptableRules([]);
    await settled();
    expect(pushed).toBe(0);
  });
});

describe('a page that opens', () => {
  const open = async (timeStamp: number): Promise<number> => {
    const [listener] = vi.mocked(chrome.webNavigation.onCommitted.addListener).mock.calls.at(-1)!;
    pushed = 0;
    listener({ tabId: 1, frameId: 0, url: PAGE, transitionQualifiers: [], timeStamp } as never);
    await settled();
    return pushed;
  };

  it('is given nothing where it started from the copy, and the script and its list where it could not', async () => {
    const worker = await wakeWorker();
    worker.setupInjectListener();
    const early = Date.now() - 1000;
    worker.updateScriptableRules([delayRule('slow', from('app.openheaders.io'))]);
    await settled();
    expect(await open(Date.now())).toBe(0);
    // The relay, the script and the list.
    expect(await open(early)).toBe(3);
  });

  it('is given nothing where its list lacks a rule: it asks for that itself', async () => {
    const worker = await wakeWorker();
    worker.setupInjectListener();
    worker.updateScriptableRules([delayRule(), mergeRule('s3cret')], [], new Map([['merge', 'action']]));
    await settled();
    expect(await open(Date.now())).toBe(0);
  });
});
