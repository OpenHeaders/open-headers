/**
 * The request collections a set of changes makes — what a door that
 * brings content in holds before it writes: the `create` of a request
 * collection's own entity, a restore among them, and nothing else.
 */

import { describe, expect, it } from 'vitest';
import { requestCollectionsMade } from '../../src/arrival-trust';
import type { MutationEnvelope, MutatorContext } from '../../src/sync';
import {
  buildDeleteRequestCollectionBatch,
  buildRenameRequestCollectionBatch,
} from '../../src/sync-builders/mutations/request-collection-mutations';
import { seedCollection } from '../../src/sync-builders/projections/collection-projection';
import { seedRequestCollection } from '../../src/sync-builders/projections/request-collection-projection';
import type { Collection } from '../../src/types';

let clock = 1_000;
const ctx = (): MutatorContext => ({
  workspaceId: 'w1',
  orgId: 'org-test',
  hlc: { physicalMs: clock++, logical: 0, nodeId: 'door' },
  surfaceId: 'door',
  deviceId: 'door-device',
});

const aCollection = (uid: string, tree: 'requests' | 'rules' = 'requests'): Collection => ({
  schemaVersion: 5,
  uid,
  path: `${tree}/${uid}`,
  name: uid,
  variables: [{ uid: `${uid}-v1`, name: 'host', value: 'openheaders.io', type: 'default' }],
  pinnedEnvironmentIds: [],
  defaultEnvironmentId: null,
});

const made = (uid: string): MutationEnvelope[] => seedRequestCollection(aCollection(uid), ctx()).mutations;

describe('requestCollectionsMade', () => {
  it('makes nothing of no change', () => {
    expect(requestCollectionsMade([])).toEqual([]);
  });

  it('names a request collection by the create of its own entity, once, whatever else its batch writes on it', () => {
    const mutations = made('c1');
    expect(mutations.length).toBeGreaterThan(1);

    expect(requestCollectionsMade(mutations)).toEqual(['c1']);
  });

  it('names each collection the changes make, in the order made', () => {
    expect(requestCollectionsMade([...made('c2'), ...made('c1')])).toEqual(['c2', 'c1']);
  });

  it('names a collection made twice once', () => {
    expect(requestCollectionsMade([...made('c1'), ...made('c1')])).toEqual(['c1']);
  });

  it('names a collection a restore brings back', () => {
    const restored = made('c1').map((envelope) =>
      envelope.body.kind === 'create' ? { ...envelope, body: { ...envelope.body, restore: true as const } } : envelope,
    );

    expect(requestCollectionsMade(restored)).toEqual(['c1']);
  });

  it('makes nothing of a change inside a collection that stands, or of its removal', () => {
    const renamed = buildRenameRequestCollectionBatch({ collectionUid: 'c1', name: 'Renamed' }, ctx()).batch.mutations;
    const removed = buildDeleteRequestCollectionBatch('c1', ctx()).batch.mutations;

    expect(renamed.length).toBeGreaterThan(0);
    expect(removed.length).toBeGreaterThan(0);
    expect(requestCollectionsMade([...renamed, ...removed])).toEqual([]);
  });

  it('makes nothing of the create of another kind: a rule collection is no request collection', () => {
    const rules = seedCollection(aCollection('r1', 'rules'), ctx()).mutations;

    expect(rules.some((envelope) => envelope.body.kind === 'create')).toBe(true);
    expect(requestCollectionsMade(rules)).toEqual([]);
  });
});
