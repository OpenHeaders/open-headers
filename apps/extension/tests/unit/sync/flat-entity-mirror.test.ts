/**
 * Renderer-side flat-entity sync mirror — shared core.
 *
 * 17 of 18 per-entity renderer mirrors share this core. The adapters
 * only contribute `extractFromBroadcast` + `fetchSnapshot`; the
 * broadcast → mirror → notify pipeline + subscription discipline live
 * here. We verify the core invariants directly with a synthetic
 * adapter so a future refactor catches regressions before they reach
 * every concrete mirror:
 *   - cross-workspace filter rejects events stamped for a different
 *     workspaceId BEFORE calling the adapter
 *   - extract → `null` means "not my entity"; the core skips
 *   - extract → `{uid, entry}` stores + notifies per-uid + any
 *     listeners
 *   - extract → `{uid, entry: null}` is a tombstone — delete + notify
 *   - per-uid listeners fire only for their uid; any-listeners fire
 *     once for every broadcast that changed an entry and once for a
 *     whole snapshot read, after every row of it is in
 *   - listener errors don't tear down the broadcast pipe for others
 *   - late-snapshot race: a broadcast that lands during snapshot
 *     fetch carries fresher state and wins; the snapshot row is
 *     skipped for that uid
 *   - bootstrap-disabled construction never calls fetchSnapshot
 *   - bootstrap-failure path leaves the mirror empty without crashing
 *   - dispose unsubscribes from the bridge and clears state
 *   - a re-made scope is read again and the mirror made equal to the
 *     snapshot: an entry it no longer returns leaves, a broadcast that
 *     landed mid-read wins, an older read's late answer is dropped
 */

import type { MutationEnvelope, MutatorOutcome } from '@openheaders/core/sync';
import { RULE_ENTITY_TYPE } from '@openheaders/core/sync';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockSubscribe, mockCall } = vi.hoisted(() => ({
  mockSubscribe: vi.fn(),
  mockCall: vi.fn(),
}));

vi.mock('@openheaders/core/bridge', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/core/bridge')>()),
  hostBridge: {
    call: mockCall,
    subscribe: mockSubscribe,
    broadcast: vi.fn(),
    presence: vi.fn(),
  },
}));

vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import {
  createFlatEntityMirror,
  type ExtractResult,
  type SyncBroadcastPayload,
} from '@openheaders/ui/context';

type Handler = (event: SyncBroadcastPayload) => void;
type RemadeHandler = (event: { workspaceId: string }) => void;

interface Entry {
  uid: string;
  name: string;
}

let lastHandler: Handler | null = null;
// The page's one `scopeRemade` subscription outlives a case that leaves
// a mirror undisposed, so its handler is kept across cases.
let remadeHandler: RemadeHandler | null = null;
let unsubscribeMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  lastHandler = null;
  unsubscribeMock = vi.fn();
  mockSubscribe.mockReset();
  mockSubscribe.mockImplementation((type: string, handler: Handler & RemadeHandler) => {
    if (type === 'scopeRemade') {
      remadeHandler = handler;
      return () => {
        if (remadeHandler === handler) remadeHandler = null;
      };
    }
    if (type === 'syncBroadcast') lastHandler = handler;
    return unsubscribeMock;
  });
  mockCall.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

function makeEvent(uid: string, workspaceId = 'ws-1'): SyncBroadcastPayload {
  const envelope: MutationEnvelope = {
    mutationId: `m-${uid}-${Math.random()}`,
    hlc: { physicalMs: 1, logical: 0, nodeId: 'n' },
    origin: { surfaceId: 's', deviceId: 'd' },
    workspaceId,
    orgId: 'org-test',
    mutatorVersion: 1,
    body: { kind: 'setField', type: RULE_ENTITY_TYPE, id: uid, path: 'name', value: 'x' },
  };
  const outcome: MutatorOutcome = { status: 'applied' };
  return { envelope, outcome } as unknown as SyncBroadcastPayload;
}

function makeExtractor(payload: Map<string, Entry | null>): (e: SyncBroadcastPayload) => ExtractResult<Entry> {
  return (event) => {
    const id = (event.envelope.body as { id?: string }).id;
    if (!id) return null;
    if (!payload.has(id)) return null;
    return { uid: id, entry: payload.get(id) ?? null };
  };
}

describe('flat-entity-mirror core', () => {
  it('rejects events stamped for a different workspaceId before calling the adapter', () => {
    const extract = vi.fn(() => null as ExtractResult<Entry>);
    createFlatEntityMirror<Entry>(
      {
        loggerTag: 'test',
        workspaceId: 'ws-1',
        extractFromBroadcast: extract,
        fetchSnapshot: () => Promise.resolve([]),
      },
      { bootstrap: false },
    );
    lastHandler?.(makeEvent('e1', 'ws-OTHER'));
    expect(extract).not.toHaveBeenCalled();
  });

  it('stores entries the adapter extracts, indexes them by uid, and exposes list()', () => {
    const payload = new Map<string, Entry | null>([
      ['e1', { uid: 'e1', name: 'one' }],
      ['e2', { uid: 'e2', name: 'two' }],
    ]);
    const mirror = createFlatEntityMirror<Entry>(
      {
        loggerTag: 'test',
        workspaceId: 'ws-1',
        extractFromBroadcast: makeExtractor(payload),
        fetchSnapshot: () => Promise.resolve([]),
      },
      { bootstrap: false },
    );
    lastHandler?.(makeEvent('e1'));
    lastHandler?.(makeEvent('e2'));
    expect(mirror.get('e1')?.name).toBe('one');
    expect(mirror.get('e2')?.name).toBe('two');
    expect(mirror.list()).toHaveLength(2);
    expect(mirror.get('absent')).toBeNull();
  });

  it('tombstones (entry: null) drop the entry and notify subscribers', () => {
    const payload = new Map<string, Entry | null>([['e1', { uid: 'e1', name: 'one' }]]);
    const mirror = createFlatEntityMirror<Entry>(
      {
        loggerTag: 'test',
        workspaceId: 'ws-1',
        extractFromBroadcast: makeExtractor(payload),
        fetchSnapshot: () => Promise.resolve([]),
      },
      { bootstrap: false },
    );
    lastHandler?.(makeEvent('e1'));
    expect(mirror.get('e1')).not.toBeNull();
    const seen: string[] = [];
    mirror.subscribe('e1', (uid) => seen.push(uid));
    payload.set('e1', null);
    lastHandler?.(makeEvent('e1'));
    expect(mirror.get('e1')).toBeNull();
    expect(seen).toEqual(['e1']);
  });

  it('per-uid subscribers fire only for matching uid; subscribeAny fires on every change', () => {
    const payload = new Map<string, Entry | null>([
      ['e1', { uid: 'e1', name: 'one' }],
      ['e2', { uid: 'e2', name: 'two' }],
    ]);
    const mirror = createFlatEntityMirror<Entry>(
      {
        loggerTag: 'test',
        workspaceId: 'ws-1',
        extractFromBroadcast: makeExtractor(payload),
        fetchSnapshot: () => Promise.resolve([]),
      },
      { bootstrap: false },
    );
    const e1Seen: string[] = [];
    let anyTold = 0;
    mirror.subscribe('e1', (uid) => e1Seen.push(uid));
    mirror.subscribeAny(() => {
      anyTold += 1;
    });
    lastHandler?.(makeEvent('e1'));
    lastHandler?.(makeEvent('e2'));
    expect(e1Seen).toEqual(['e1']);
    expect(anyTold).toBe(2);
  });

  it('per-uid unsubscribe stops further notifications for that uid only', () => {
    const payload = new Map<string, Entry | null>([['e1', { uid: 'e1', name: 'one' }]]);
    const mirror = createFlatEntityMirror<Entry>(
      {
        loggerTag: 'test',
        workspaceId: 'ws-1',
        extractFromBroadcast: makeExtractor(payload),
        fetchSnapshot: () => Promise.resolve([]),
      },
      { bootstrap: false },
    );
    const seen: string[] = [];
    const unsub = mirror.subscribe('e1', (uid) => seen.push(uid));
    lastHandler?.(makeEvent('e1'));
    unsub();
    lastHandler?.(makeEvent('e1'));
    expect(seen).toEqual(['e1']);
  });

  it('a throwing listener does not tear down the pipe for other listeners', () => {
    const payload = new Map<string, Entry | null>([['e1', { uid: 'e1', name: 'one' }]]);
    const mirror = createFlatEntityMirror<Entry>(
      {
        loggerTag: 'test',
        workspaceId: 'ws-1',
        extractFromBroadcast: makeExtractor(payload),
        fetchSnapshot: () => Promise.resolve([]),
      },
      { bootstrap: false },
    );
    const survivorSeen: string[] = [];
    mirror.subscribe('e1', () => {
      throw new Error('boom');
    });
    mirror.subscribe('e1', (uid) => survivorSeen.push(uid));
    lastHandler?.(makeEvent('e1'));
    expect(survivorSeen).toEqual(['e1']);
  });

  it('late-snapshot race: broadcast that landed mid-fetch wins; snapshot row is skipped for the same uid', async () => {
    const payload = new Map<string, Entry | null>([['e1', { uid: 'e1', name: 'BROADCAST' }]]);
    let resolveSnapshot: (rows: Array<{ uid: string; entry: Entry }>) => void = () => undefined;
    const snapshotPromise = new Promise<Array<{ uid: string; entry: Entry }>>((resolve) => {
      resolveSnapshot = resolve;
    });
    const mirror = createFlatEntityMirror<Entry>({
      loggerTag: 'test',
      workspaceId: 'ws-1',
      extractFromBroadcast: makeExtractor(payload),
      fetchSnapshot: () => snapshotPromise,
    });
    // Broadcast arrives BEFORE the snapshot resolves.
    lastHandler?.(makeEvent('e1'));
    expect(mirror.get('e1')?.name).toBe('BROADCAST');
    // Resolve the snapshot with a (stale) row for the same uid.
    resolveSnapshot([{ uid: 'e1', entry: { uid: 'e1', name: 'STALE_SNAPSHOT' } }]);
    await mirror.hydrated;
    // The broadcast wins — the mirror keeps its fresher entry.
    expect(mirror.get('e1')?.name).toBe('BROADCAST');
  });

  it('snapshot rows for uids NOT seen via broadcast are still applied (the race only skips overwrites)', async () => {
    const mirror = createFlatEntityMirror<Entry>({
      loggerTag: 'test',
      workspaceId: 'ws-1',
      extractFromBroadcast: () => null,
      fetchSnapshot: () => Promise.resolve([{ uid: 'e1', entry: { uid: 'e1', name: 'from-snapshot' } }]),
    });
    await mirror.hydrated;
    expect(mirror.get('e1')?.name).toBe('from-snapshot');
  });

  it('bootstrap: false constructs without calling fetchSnapshot; hydrated resolves immediately', async () => {
    const fetchSnapshot = vi.fn(() => Promise.resolve([]));
    const mirror = createFlatEntityMirror<Entry>(
      {
        loggerTag: 'test',
        workspaceId: 'ws-1',
        extractFromBroadcast: () => null,
        fetchSnapshot,
      },
      { bootstrap: false },
    );
    await mirror.hydrated;
    expect(fetchSnapshot).not.toHaveBeenCalled();
  });

  it('bootstrap failure resolves `hydrated` cleanly; the mirror stays empty', async () => {
    const mirror = createFlatEntityMirror<Entry>({
      loggerTag: 'test',
      workspaceId: 'ws-1',
      extractFromBroadcast: () => null,
      fetchSnapshot: () => Promise.reject(new Error('bridge dead')),
    });
    await expect(mirror.hydrated).resolves.toBeUndefined();
    expect(mirror.list()).toEqual([]);
  });

  it('dispose unsubscribes from the bridge and clears entries + listeners', () => {
    const payload = new Map<string, Entry | null>([['e1', { uid: 'e1', name: 'one' }]]);
    const mirror = createFlatEntityMirror<Entry>(
      {
        loggerTag: 'test',
        workspaceId: 'ws-1',
        extractFromBroadcast: makeExtractor(payload),
        fetchSnapshot: () => Promise.resolve([]),
      },
      { bootstrap: false },
    );
    lastHandler?.(makeEvent('e1'));
    const seen: string[] = [];
    mirror.subscribe('e1', (uid) => seen.push(uid));
    mirror.dispose();
    expect(unsubscribeMock).toHaveBeenCalledTimes(1);
    expect(mirror.get('e1')).toBeNull();
    // A late event after dispose still fires the cached handler (the
    // handler is captured in module-level `lastHandler` for the test),
    // but the mirror's internal state is cleared so subscribers don't
    // re-fire.
    lastHandler?.(makeEvent('e1'));
    expect(seen).toEqual([]);
  });
});

describe('flat-entity-mirror core — a re-made scope', () => {
  type Rows = Array<{ uid: string; entry: Entry }>;

  const row = (uid: string, name: string): Rows[number] => ({ uid, entry: { uid, name } });
  const held = (mirror: { list(): Entry[] }): string[] =>
    mirror
      .list()
      .map((entry) => `${entry.uid}:${entry.name}`)
      .sort();
  const sayRemade = (workspaceId: string): void => remadeHandler?.({ workspaceId });
  const turn = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

  it('reads the snapshot again and holds exactly what it returns; a gone entry leaves and its listeners are told', async () => {
    let rows: Rows = [row('e1', 'one'), row('e2', 'two')];
    const mirror = createFlatEntityMirror<Entry>({
      loggerTag: 'test',
      workspaceId: 'ws-remade-1',
      extractFromBroadcast: () => null,
      fetchSnapshot: () => Promise.resolve(rows),
    });
    await mirror.hydrated;
    const goneSeen: string[] = [];
    let anyTold = 0;
    mirror.subscribe('e2', (uid) => goneSeen.push(uid));
    mirror.subscribeAny(() => {
      anyTold += 1;
    });

    rows = [row('e1', 'one, as the server has it'), row('e3', 'three')];
    sayRemade('ws-remade-1');
    await turn();

    expect(held(mirror)).toEqual(['e1:one, as the server has it', 'e3:three']);
    expect(mirror.get('e2')).toBeNull();
    expect(goneSeen).toEqual(['e2']);
    expect(anyTold).toBe(1);
    mirror.dispose();
  });

  it('an entry only a broadcast brought leaves too when the re-made snapshot does not return it', async () => {
    const payload = new Map<string, Entry | null>([['e1', { uid: 'e1', name: 'undone' }]]);
    const mirror = createFlatEntityMirror<Entry>(
      {
        loggerTag: 'test',
        workspaceId: 'ws-remade-2',
        extractFromBroadcast: makeExtractor(payload),
        fetchSnapshot: () => Promise.resolve([]),
      },
      { bootstrap: false },
    );
    lastHandler?.(makeEvent('e1', 'ws-remade-2'));
    expect(mirror.get('e1')?.name).toBe('undone');

    sayRemade('ws-remade-2');
    await turn();

    expect(mirror.list()).toEqual([]);
    mirror.dispose();
  });

  it("another scope's word reads nothing", async () => {
    const fetchSnapshot = vi.fn((): Promise<Rows> => Promise.resolve([]));
    const mirror = createFlatEntityMirror<Entry>(
      { loggerTag: 'test', workspaceId: 'ws-remade-3', extractFromBroadcast: () => null, fetchSnapshot },
      { bootstrap: false },
    );

    sayRemade('ws-OTHER');
    await turn();
    expect(fetchSnapshot).not.toHaveBeenCalled();

    sayRemade('ws-remade-3');
    await turn();
    expect(fetchSnapshot).toHaveBeenCalledTimes(1);
    mirror.dispose();
  });

  it('a broadcast that lands while the re-read is out wins for its uid, a set and a tombstone alike', async () => {
    const payload = new Map<string, Entry | null>([
      ['e1', { uid: 'e1', name: 'before' }],
      ['e2', { uid: 'e2', name: 'before' }],
    ]);
    let resolveSnapshot: (rows: Rows) => void = () => undefined;
    const mirror = createFlatEntityMirror<Entry>(
      {
        loggerTag: 'test',
        workspaceId: 'ws-remade-4',
        extractFromBroadcast: makeExtractor(payload),
        fetchSnapshot: () =>
          new Promise<Rows>((resolve) => {
            resolveSnapshot = resolve;
          }),
      },
      { bootstrap: false },
    );
    lastHandler?.(makeEvent('e1', 'ws-remade-4'));
    lastHandler?.(makeEvent('e2', 'ws-remade-4'));

    sayRemade('ws-remade-4');
    payload.set('e1', { uid: 'e1', name: 'BROADCAST' });
    lastHandler?.(makeEvent('e1', 'ws-remade-4'));
    payload.set('e2', null);
    lastHandler?.(makeEvent('e2', 'ws-remade-4'));
    resolveSnapshot([row('e1', 'STALE'), row('e2', 'STALE'), row('e3', 'three')]);
    await turn();

    expect(held(mirror)).toEqual(['e1:BROADCAST', 'e3:three']);
    mirror.dispose();
  });

  it("an older read's answer that arrives after a newer read's is dropped", async () => {
    const answers: Array<(rows: Rows) => void> = [];
    const mirror = createFlatEntityMirror<Entry>(
      {
        loggerTag: 'test',
        workspaceId: 'ws-remade-5',
        extractFromBroadcast: () => null,
        fetchSnapshot: () =>
          new Promise<Rows>((resolve) => {
            answers.push(resolve);
          }),
      },
      { bootstrap: false },
    );

    sayRemade('ws-remade-5');
    sayRemade('ws-remade-5');
    expect(answers).toHaveLength(2);
    answers[1]?.([row('e2', 'newer')]);
    await turn();
    answers[0]?.([row('e1', 'older')]);
    await turn();

    expect(held(mirror)).toEqual(['e2:newer']);
    mirror.dispose();
  });

  it('the first read still answers when a re-read began behind it, and the re-read then replaces it', async () => {
    const answers: Array<(rows: Rows) => void> = [];
    const mirror = createFlatEntityMirror<Entry>({
      loggerTag: 'test',
      workspaceId: 'ws-remade-6',
      extractFromBroadcast: () => null,
      fetchSnapshot: () =>
        new Promise<Rows>((resolve) => {
          answers.push(resolve);
        }),
    });

    sayRemade('ws-remade-6');
    answers[0]?.([row('e1', 'first')]);
    await mirror.hydrated;
    expect(held(mirror)).toEqual(['e1:first']);

    answers[1]?.([row('e2', 're-made')]);
    await turn();
    expect(held(mirror)).toEqual(['e2:re-made']);
    mirror.dispose();
  });

  it('a re-read that fails leaves the mirror as it was', async () => {
    let fails = false;
    const mirror = createFlatEntityMirror<Entry>({
      loggerTag: 'test',
      workspaceId: 'ws-remade-7',
      extractFromBroadcast: () => null,
      fetchSnapshot: () => (fails ? Promise.reject(new Error('bridge dead')) : Promise.resolve([row('e1', 'one')])),
    });
    await mirror.hydrated;

    fails = true;
    sayRemade('ws-remade-7');
    await turn();

    expect(held(mirror)).toEqual(['e1:one']);
    mirror.dispose();
  });

  it('a read tells a listener of any change once, with every row of the read already in', async () => {
    let rows: Rows = [];
    const mirror = createFlatEntityMirror<Entry>({
      loggerTag: 'test',
      workspaceId: 'ws-remade-9',
      extractFromBroadcast: () => null,
      fetchSnapshot: () => Promise.resolve(rows),
    });
    await mirror.hydrated;
    const heldAtEachTelling: number[] = [];
    mirror.subscribeAny(() => heldAtEachTelling.push(mirror.list().length));

    rows = [row('e1', 'one'), row('e2', 'two'), row('e3', 'three')];
    sayRemade('ws-remade-9');
    await turn();

    expect(heldAtEachTelling).toEqual([3]);
    mirror.dispose();
  });

  it("a read tells one entry's listener once the whole read is in", async () => {
    let rows: Rows = [];
    const mirror = createFlatEntityMirror<Entry>({
      loggerTag: 'test',
      workspaceId: 'ws-remade-10',
      extractFromBroadcast: () => null,
      fetchSnapshot: () => Promise.resolve(rows),
    });
    await mirror.hydrated;
    const heldWhenTold: number[] = [];
    mirror.subscribe('e1', () => heldWhenTold.push(mirror.list().length));

    rows = [row('e1', 'one'), row('e2', 'two'), row('e3', 'three')];
    sayRemade('ws-remade-10');
    await turn();

    expect(heldWhenTold).toEqual([3]);
    mirror.dispose();
  });

  it('a disposed mirror reads no more while another of its scope still does', async () => {
    const disposedReads = vi.fn((): Promise<Rows> => Promise.resolve([]));
    const keptReads = vi.fn((): Promise<Rows> => Promise.resolve([]));
    const disposed = createFlatEntityMirror<Entry>(
      { loggerTag: 'test', workspaceId: 'ws-remade-8', extractFromBroadcast: () => null, fetchSnapshot: disposedReads },
      { bootstrap: false },
    );
    const kept = createFlatEntityMirror<Entry>(
      { loggerTag: 'test', workspaceId: 'ws-remade-8', extractFromBroadcast: () => null, fetchSnapshot: keptReads },
      { bootstrap: false },
    );
    disposed.dispose();

    sayRemade('ws-remade-8');
    await turn();

    expect(disposedReads).not.toHaveBeenCalled();
    expect(keptReads).toHaveBeenCalledTimes(1);
    kept.dispose();
  });
});
