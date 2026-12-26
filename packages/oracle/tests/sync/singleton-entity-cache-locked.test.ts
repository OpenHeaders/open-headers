/**
 * Singleton-entity-cache — undecryptable-baseline lock (WS-B B2), narrowed
 * by the workspace-list scope plan (Part 3): the log is the source.
 *
 * When the replayed log holds no row of the entity and `hydrateFromStorage`
 * reads a present-but-undecryptable persisted blob (the at-rest key was
 * lost out from under the surviving ciphertext), the secrets are
 * unrecoverable: the cache enters a `locked` state and seeds nothing. A log
 * that holds the entity restores it whatever the blob says and never
 * locks. An `absent` slot stays the ordinary empty path; a real mutation
 * clears the lock (re-entry).
 */

import type { GuardedRead } from '@openheaders/core/storage';
import type { MutationBatch } from '@openheaders/core/sync';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InMemoryBroadcast } from '../../src/sync/broadcast';
import {
  createSingletonEntityCache,
  type SingletonEntityCacheConfig,
} from '../../src/sync/caches/singleton-entity-cache';
import type { EntityOracle } from '../../src/sync/oracle';

interface Snap {
  value: string;
}

const ENTITY_TYPE = 'test-entity';
const EMPTY: Snap = { value: 'empty' };
const PROJECTED: Snap = { value: 'projected' };

/** An oracle whose log never mentioned the entity — the migration case. */
const oracleStub = { apply: async () => ({ ok: true }), hasEntityOfType: () => false } as unknown as EntityOracle;
/** An oracle that replayed the entity from its log. */
const hydratedOracleStub = {
  apply: async () => ({ ok: true }),
  hasEntityOfType: () => true,
} as unknown as EntityOracle;
const contextFactory = () => ({}) as never;

function makeCache(
  guarded: GuardedRead<Snap>,
  overrides: Partial<SingletonEntityCacheConfig<Snap, Snap>> = {},
  oracle: EntityOracle = oracleStub,
) {
  const broadcast = new InMemoryBroadcast();
  const project = vi.fn(() => PROJECTED);
  const buildSeedBatch = vi.fn(() => ({}) as MutationBatch);
  const cache = createSingletonEntityCache<Snap, Snap>('ws-1', oracle, broadcast, contextFactory, {
    entityType: ENTITY_TYPE,
    loggerTag: 'TestCache',
    emptySnapshot: EMPTY,
    project,
    isEmptySnapshot: (s) => s.value === 'empty',
    buildSeedBatch,
    loadGuardedFromStorage: async () => guarded,
    ...overrides,
  });
  return { cache, broadcast, project, buildSeedBatch };
}

/** A broadcast event for ENTITY_TYPE — enough to drive the subscription. */
function entityMutation(): Parameters<InMemoryBroadcast['publish']>[0] {
  return { envelope: { body: { type: ENTITY_TYPE } }, outcome: {} } as unknown as Parameters<
    InMemoryBroadcast['publish']
  >[0];
}

let uncaught: unknown[];

const noteUncaught = (reason: unknown): void => {
  uncaught.push(reason);
};

/** The process tells of a rejection nobody caught once a turn of the loop has passed. */
const turn = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('singleton-entity-cache — undecryptable-baseline lock', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    uncaught = [];
    process.on('unhandledRejection', noteUncaught);
  });

  afterEach(() => {
    process.off('unhandledRejection', noteUncaught);
  });

  it('locks and refuses to seed when the persisted blob is undecryptable', async () => {
    const { cache, project, buildSeedBatch } = makeCache({ status: 'undecryptable' });
    const listener = vi.fn();
    cache.onChange(listener);

    await cache.hydrateFromStorage();

    expect(cache.isLocked()).toBe(true);
    expect(cache.getSnapshot()).toBe(EMPTY); // NOT seeded
    expect(buildSeedBatch).not.toHaveBeenCalled();
    expect(project).not.toHaveBeenCalled();
    expect(listener).toHaveBeenCalledTimes(1); // surfaced to consumers
  });

  it('stays unlocked and empty for an absent slot', async () => {
    const { cache, buildSeedBatch } = makeCache({ status: 'absent' });
    await cache.hydrateFromStorage();
    expect(cache.isLocked()).toBe(false);
    expect(cache.getSnapshot()).toBe(EMPTY);
    expect(buildSeedBatch).not.toHaveBeenCalled();
  });

  it('a log that holds the entity re-projects and never consults the blob: no lock, no seed', async () => {
    const loadGuardedFromStorage = vi.fn(async (): Promise<GuardedRead<Snap>> => ({ status: 'undecryptable' }));
    const { cache, project, buildSeedBatch } = makeCache(
      { status: 'undecryptable' },
      { loadGuardedFromStorage },
      hydratedOracleStub,
    );
    const listener = vi.fn();
    cache.onChange(listener);

    await cache.hydrateFromStorage();

    expect(cache.isLocked()).toBe(false);
    expect(cache.getSnapshot()).toBe(PROJECTED);
    expect(project).toHaveBeenCalledTimes(1);
    expect(buildSeedBatch).not.toHaveBeenCalled();
    expect(loadGuardedFromStorage).not.toHaveBeenCalled();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('a log that holds the entity ignores a stored projection too: the log is the source', async () => {
    const loadFromStorage = vi.fn(async () => ({ value: 'stale' }));
    const broadcast = new InMemoryBroadcast();
    const buildSeedBatch = vi.fn(() => ({}) as MutationBatch);
    const cache = createSingletonEntityCache<Snap, Snap>('ws-1', hydratedOracleStub, broadcast, contextFactory, {
      entityType: ENTITY_TYPE,
      loggerTag: 'TestCache',
      emptySnapshot: EMPTY,
      project: () => PROJECTED,
      buildSeedBatch,
      loadFromStorage,
    });
    await cache.hydrateFromStorage();
    expect(cache.getSnapshot()).toBe(PROJECTED);
    expect(buildSeedBatch).not.toHaveBeenCalled();
    expect(loadFromStorage).not.toHaveBeenCalled();
  });

  it('seeds normally for an ok value', async () => {
    const { cache, project, buildSeedBatch } = makeCache({ status: 'ok', value: { value: 'persisted' } });
    await cache.hydrateFromStorage();
    expect(cache.isLocked()).toBe(false);
    expect(buildSeedBatch).toHaveBeenCalledTimes(1);
    expect(project).toHaveBeenCalled();
    expect(cache.getSnapshot()).toBe(PROJECTED);
  });

  it('clears the lock when authoritative content lands (re-entry)', async () => {
    const { cache, broadcast } = makeCache({ status: 'undecryptable' });
    await cache.hydrateFromStorage();
    expect(cache.isLocked()).toBe(true);

    broadcast.publish(entityMutation()); // project → PROJECTED (non-empty)

    expect(cache.isLocked()).toBe(false);
    expect(cache.getSnapshot()).toBe(PROJECTED);
  });

  it('keeps the lock through an empty re-projection', async () => {
    // A commit elsewhere in the scope re-projects the cache; an empty
    // projection must NOT clear the lost-key lock.
    const { cache, broadcast } = makeCache({ status: 'undecryptable' }, { project: () => EMPTY });
    await cache.hydrateFromStorage();
    expect(cache.isLocked()).toBe(true);

    broadcast.publish(entityMutation()); // project → EMPTY (still empty)

    expect(cache.isLocked()).toBe(true);
    expect(cache.getSnapshot()).toBe(EMPTY);
  });

  it('a re-made store that holds no row leaves the undecryptable blob where it is', async () => {
    const forget = vi.fn(async () => undefined);
    const persist = vi.fn(async () => undefined);
    const { cache, broadcast } = makeCache({ status: 'undecryptable' }, { forget, persist });
    await cache.hydrateFromStorage();

    broadcast.publishRemade();

    expect(forget).not.toHaveBeenCalled();
    expect(persist).not.toHaveBeenCalled();
    expect(cache.isLocked()).toBe(true);
    expect(cache.getSnapshot()).toBe(EMPTY);
  });

  it('a re-made store that holds no row forgets the stored projection of a cache that is not locked', async () => {
    const forget = vi.fn(async () => undefined);
    const persist = vi.fn(async () => undefined);
    const { cache, broadcast, project } = makeCache({ status: 'absent' }, { forget, persist });
    await cache.hydrateFromStorage();
    const listener = vi.fn();
    cache.onChange(listener);

    broadcast.publishRemade();

    expect(forget).toHaveBeenCalledExactlyOnceWith('ws-1');
    expect(persist).not.toHaveBeenCalled();
    expect(project).not.toHaveBeenCalled();
    expect(cache.getSnapshot()).toBe(EMPTY);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('a re-made store that holds no row is followed whole where the forget fails', async () => {
    const forget = (): Promise<void> => Promise.reject(new Error('storage refused'));
    const { cache, broadcast } = makeCache({ status: 'absent' }, { forget });
    await cache.hydrateFromStorage();
    const listener = vi.fn();
    cache.onChange(listener);

    broadcast.publishRemade();
    await turn();

    expect(cache.getSnapshot()).toBe(EMPTY);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(uncaught).toEqual([]);
  });

  it('a re-made store that holds the entity is projected and stored again, nothing forgotten', async () => {
    const forget = vi.fn(async () => undefined);
    const persist = vi.fn(async () => undefined);
    const { cache, broadcast } = makeCache({ status: 'absent' }, { forget, persist }, hydratedOracleStub);

    broadcast.publishRemade();

    expect(persist).toHaveBeenCalledExactlyOnceWith('ws-1', PROJECTED);
    expect(forget).not.toHaveBeenCalled();
    expect(cache.getSnapshot()).toBe(PROJECTED);
  });

  it('falls back to the plain loadFromStorage path when no guarded loader is wired', async () => {
    const broadcast = new InMemoryBroadcast();
    const project = vi.fn(() => PROJECTED);
    const cache = createSingletonEntityCache<Snap, Snap>('ws-1', oracleStub, broadcast, contextFactory, {
      entityType: ENTITY_TYPE,
      loggerTag: 'TestCache',
      emptySnapshot: EMPTY,
      project,
      buildSeedBatch: () => ({}) as MutationBatch,
      loadFromStorage: async () => ({ value: 'persisted' }),
    });
    await cache.hydrateFromStorage();
    expect(cache.isLocked()).toBe(false);
    expect(cache.getSnapshot()).toBe(PROJECTED);
  });
});
