/**
 * Phase B — collection cache subscribes to broadcast, re-projects to
 * Collection[], persists to chrome.storage.local. Mirrors
 * environment-cache.test.ts.
 */

import { setCollectionVar } from '@openheaders/core/sync';
import { seedWorkspaceRoots } from '@openheaders/core/sync-builders/projections/workspace-roots-projection';
import type { Collection } from '@openheaders/core/types';
import { InMemoryBroadcast } from '@openheaders/oracle/sync/broadcast';
import { createCollectionCache } from '@openheaders/oracle/sync/caches/collection-cache';
import { InMemoryMutationLog } from '@openheaders/oracle/sync/mutation-log';
import { EntityOracle, type LockAcquirer } from '@openheaders/oracle/sync/oracle';
import { InMemoryPendingIntents } from '@openheaders/oracle/sync/pending-intents';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const lock: LockAcquirer = async (_ws, _t, _id, fn) => fn();

const makeCollection = (uid: string): Collection =>
  ({
    schemaVersion: 5,
    uid,
    name: `coll-${uid}`,
    path: `rules/${uid}`,
    variables: [{ uid: 'e272a24f', name: 'A', value: '1', type: 'default' }],
    pinnedEnvironmentIds: [],
    defaultEnvironmentId: null,
    version: 1,
  }) as unknown as Collection;

const ctxFactory = () => ({
  workspaceId: 'ws-1',
  hlc: { physicalMs: Date.now(), logical: 0, nodeId: 'n0' },
  surfaceId: 's',
  deviceId: 'd',
});

let oracle: EntityOracle;
let broadcast: InMemoryBroadcast;

beforeEach(() => {
  broadcast = new InMemoryBroadcast();
  oracle = new EntityOracle({
    workspaceId: 'ws-1',
    lock,
    log: new InMemoryMutationLog(),
    intents: new InMemoryPendingIntents(),
    broadcast,
  });
});

afterEach(() => {
  // No global state to reset.
});

describe('CollectionCache', () => {
  it('seeds the oracle from persisted collections and projects them back', async () => {
    const cache = createCollectionCache('ws-1', oracle, broadcast, ctxFactory);
    await cache.seedFromPersistedCollections([makeCollection('a'), makeCollection('b')]);
    const colls = cache.getCollections();
    expect(colls.map((c) => c.uid).sort()).toEqual(['a', 'b']);
    expect(colls[0].variables[0].name).toBe('A');
    cache.dispose();
  });

  it('updates the cache when a new var is set via the catalog', async () => {
    const cache = createCollectionCache('ws-1', oracle, broadcast, ctxFactory);
    await cache.seedFromPersistedCollections([makeCollection('a')]);
    const intent = setCollectionVar(ctxFactory(), {
      collectionUid: 'a',
      variable: { uid: 'vrcollvb1', name: 'B', value: '2', type: 'default' },
    });
    await oracle.apply(intent.batch, 'person');
    const colls = cache.getCollections();
    expect(colls[0].variables.map((v) => v.name).sort()).toEqual(['A', 'B']);
    cache.dispose();
  });

  it('ignores Rule envelopes — collection state stays empty when rules are committed', async () => {
    const cache = createCollectionCache('ws-1', oracle, broadcast, ctxFactory);
    let listenerFires = 0;
    cache.onChange(() => {
      listenerFires += 1;
    });
    broadcast.publish({
      envelope: {
        mutationId: 'r1',
        hlc: { physicalMs: 1, logical: 0, nodeId: 'n0' },
        origin: { surfaceId: 's', deviceId: 'd' },
        workspaceId: 'ws-1',
        orgId: 'org-test',
        mutatorVersion: 1,
        body: { kind: 'setField', type: 'rule', id: 'rule-x', path: 'name', value: 'x' },
      },
      outcome: { status: 'applied' },
    });
    expect(listenerFires).toBe(0);
    expect(cache.getCollections()).toEqual([]);
    cache.dispose();
  });

  it('dispose drops the broadcast subscription', async () => {
    const cache = createCollectionCache('ws-1', oracle, broadcast, ctxFactory);
    await cache.seedFromPersistedCollections([makeCollection('a')]);
    cache.dispose();
    const intent = setCollectionVar(ctxFactory(), {
      collectionUid: 'a',
      variable: { uid: 'vrcollvb1', name: 'B', value: '2', type: 'default' },
    });
    await oracle.apply(intent.batch, 'person');
    expect(cache.getCollections()[0].variables.map((v) => v.name)).toEqual(['A']);
  });

  it('projects collections in roots order, slot-less ones after by uid', async () => {
    const cache = createCollectionCache('ws-1', oracle, broadcast, ctxFactory);
    await cache.seedFromPersistedCollections([makeCollection('a'), makeCollection('b'), makeCollection('c')]);
    expect(cache.getCollections().map((c) => c.uid)).toEqual(['a', 'b', 'c']);
    await oracle.apply(
      seedWorkspaceRoots(
        { schemaVersion: 5, ruleCollections: ['c', 'a'], requestCollections: [], templateCollections: [] },
        ctxFactory(),
      ),
      'person',
    );
    expect(cache.getCollections().map((c) => c.uid)).toEqual(['c', 'a', 'b']);
    cache.dispose();
  });
});
