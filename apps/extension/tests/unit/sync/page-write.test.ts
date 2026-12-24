/**
 * A page's own write at the dispatcher — the two channels that apply a
 * batch whose kinds the caller names: a batch sent whole and an
 * activity row's revert.
 *
 * A record the server writes by itself (the people record) is refused
 * on both, whoever the person is — the suite's identity is the
 * machine's own person, who may write everything else. The server's own
 * writer says the host made its write, and that still lands a row.
 *
 * A batch the page says a door brought in has the request collections
 * it makes held on this device before it lands; the word is heard from
 * the host's own window alone.
 *
 * Both channels reach the engine as a person's write: the host's own
 * person's from one of its pages, the peer's where a hub routes the
 * frame.
 */

import {
  ensureSyntheticIdentity,
  ensureWorkspaceRoleAssignments,
  refreshIdentitySnapshotFromHostStorage,
} from '@openheaders/core/identity';
import type { SyncApplyResponse } from '@openheaders/core/protocol';
import { type HostStorage, hostStorage, setHostStorage, wsKeys } from '@openheaders/core/storage';
import {
  type InverseEnvelopeContext,
  type MutationBatch,
  type MutatorContext,
  PEOPLE_ENTITY_TYPE,
  PEOPLE_ID,
  PEOPLE_MUTATOR_VERSION,
  PEOPLE_ROWS_PATH,
  REQUEST_COLLECTION_ENTITY_TYPE,
  RULE_ENTITY_TYPE,
  RULE_MUTATOR_VERSION,
  setPerson,
} from '@openheaders/core/sync';
import { seedRequestCollection } from '@openheaders/core/sync-builders/projections/request-collection-projection';
import { seedRule } from '@openheaders/core/sync-builders/projections/rule-projection';
import type { Collection, Person, Rule } from '@openheaders/core/types';
import { generateUid } from '@openheaders/core/utils';
import { readArrivalTrust } from '@openheaders/oracle/entity/arrival-trust-store';
import { dispatchSyncRpc } from '@openheaders/oracle/rpc';
import {
  __initSyncServiceForTests,
  applySyncRequest,
  dispose as disposeSyncService,
  getOracleForCurrentWorkspace,
  snapshotPeoplePostStates,
} from '@openheaders/oracle/sync/service';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { extensionStorage } from '@/host/extension-storage';
import { clearTestIdentitySnapshot, installTestIdentitySnapshot } from '../../helpers/identity-snapshot';

const wsId = 'ws-page-write';
const TEST_ORG_ID = 'org-test';
const REFUSAL = "people is the server's alone to write";

const john: Person = { id: '01900000-0000-7000-8000-0000000000e1', name: 'John Doe', kind: 'user' };

let clock = 20_000;
const ctx = (): MutatorContext => ({
  workspaceId: wsId,
  orgId: TEST_ORG_ID,
  hlc: { physicalMs: clock++, logical: 0, nodeId: 'page' },
  surfaceId: 's',
  deviceId: 'page-device',
});

const aRow = (person: Person = john): MutationBatch => setPerson(ctx(), { person }).batch;

const makeRule = (uid: string): Rule =>
  ({
    schemaVersion: 5,
    uid,
    path: `rules/x/${uid}`,
    type: 'header',
    name: 'r',
    enabled: true,
    conditions: [{ uid: 'cnd00001', type: 'url-filter', values: ['https://openheaders.io/*'] }],
    action: {
      requestHeaders: [{ uid: 'hmd00001', headerName: 'X-A', operation: 'override', value: '1' }],
      responseHeaders: [],
    },
  }) as unknown as Rule;

async function send<T>(message: Record<string, unknown>): Promise<T> {
  const result = dispatchSyncRpc(message);
  if (result?.kind !== 'async') throw new Error('expected an async result');
  return (await result.promise) as T;
}

const rows = (): Person[][] => snapshotPeoplePostStates(wsId).map((entry) => entry.people.rows);

const aCollection = (): Collection => {
  const uid = generateUid();
  return {
    schemaVersion: 5,
    uid,
    path: `requests/${uid}`,
    name: 'Brought in',
    variables: [],
    pinnedEnvironmentIds: [],
    defaultEnvironmentId: null,
  };
};

/** A device's storage for one case, whose writes can be made to fail. */
function createHostStorageFake(): HostStorage & { failWrites: boolean } {
  const map = new Map<string, unknown>();
  const fake: HostStorage & { failWrites: boolean } = {
    failWrites: false,
    get: async (spec) => map.get(spec.key) as never,
    getMany: async (specs) => {
      const out: Record<string, unknown> = {};
      for (const [k, spec] of Object.entries(specs)) out[k] = map.get(spec.key);
      return out as never;
    },
    set: async (spec, value) => {
      if (fake.failWrites) throw new Error('storage is full');
      map.set(spec.key, value);
    },
    setMany: async (writes) => {
      for (const [spec, value] of writes) map.set(spec.key, value);
    },
    remove: async (specs) => {
      const list = Array.isArray(specs) ? specs : [specs];
      for (const spec of list) map.delete(spec.key);
    },
    getValidated: async () => null,
    getValidatedArray: async () => [],
    subscribe: () => () => undefined,
  };
  return fake;
}

/** What this device keeps of the workspace's arrivals, as stored. */
const trustRecord = (): Promise<unknown> => hostStorage.get(wsKeys(wsId).arrivalTrust);

beforeEach(() => {
  installTestIdentitySnapshot(TEST_ORG_ID);
  __initSyncServiceForTests(wsId);
});

afterEach(() => {
  disposeSyncService();
  clearTestIdentitySnapshot();
});

describe("a page's batch sent whole", () => {
  it('is refused when it names a record the server writes by itself', async () => {
    const batch = aRow();

    const response = await send<SyncApplyResponse>({ type: 'oh.sync.apply', batch });

    expect(response).toEqual({
      ok: false,
      outcomes: [],
      failure: { mutationId: batch.mutations[0]?.mutationId, status: 'permission-denied', detail: REFUSAL },
    });
    expect(rows()).toEqual([]);
  });

  it('is refused whole when one of its writes names such a record', async () => {
    const r = makeRule(generateUid());
    const rule = seedRule(r, ctx());
    const mixed: MutationBatch = { batchId: rule.batchId, mutations: [...rule.mutations, ...aRow().mutations] };

    const response = await send<SyncApplyResponse>({ type: 'oh.sync.apply', batch: mixed });

    expect(response).toMatchObject({ ok: false, failure: { detail: REFUSAL } });
    expect(getOracleForCurrentWorkspace()?.materializeOne(RULE_ENTITY_TYPE, r.uid)).toBeFalsy();
    expect(rows()).toEqual([]);
  });

  it('is applied when it names none', async () => {
    const r = makeRule(generateUid());

    const response = await send<SyncApplyResponse>({ type: 'oh.sync.apply', batch: seedRule(r, ctx()) });

    expect(response.ok).toBe(true);
    expect(getOracleForCurrentWorkspace()?.materializeOne(RULE_ENTITY_TYPE, r.uid)).toBeTruthy();
  });
});

describe("an activity row's revert", () => {
  it('is refused when the write it builds names such a record, and the row the server wrote stands', async () => {
    const written = await applySyncRequest({ type: 'oh.sync.apply', batch: aRow() }, 'host');
    expect(written.ok).toBe(true);
    expect(rows()).toEqual([[john]]);

    const inverse: InverseEnvelopeContext = {
      mutatorVersion: PEOPLE_MUTATOR_VERSION,
      spec: {
        kind: 'removeFromSet',
        path: PEOPLE_ROWS_PATH,
        itemId: john.id,
        priorItem: { ...john, name: 'Somebody Else' },
        priorOrderKey: 'a',
      },
    };
    const response = await send<{ ok: boolean; reason?: string }>({
      type: 'oh.sync.revertActivity',
      workspaceId: wsId,
      entityType: PEOPLE_ENTITY_TYPE,
      entityId: PEOPLE_ID,
      inverse,
    });

    expect(response).toEqual({ ok: false, reason: REFUSAL });
    expect(rows()).toEqual([[john]]);
  });
});

describe('a batch the page says a door brought in', () => {
  const made = (uid: string): unknown =>
    getOracleForCurrentWorkspace()?.materializeOne(REQUEST_COLLECTION_ENTITY_TYPE, uid);
  let storage: ReturnType<typeof createHostStorageFake>;

  beforeEach(() => {
    storage = createHostStorageFake();
    setHostStorage(storage);
  });

  afterEach(() => {
    setHostStorage(extensionStorage);
  });

  it('has the request collection it makes held on this device, and lands', async () => {
    const collection = aCollection();

    const response = await send<SyncApplyResponse>({
      type: 'oh.sync.apply',
      batch: seedRequestCollection(collection, ctx()),
      arrival: true,
    });

    expect(response.ok).toBe(true);
    expect(made(collection.uid)).toBeTruthy();
    expect(await readArrivalTrust(wsId)).toEqual({ workspaceHeld: false, heldCollections: [collection.uid] });
  });

  it('holds nothing when the page does not say so: a collection the person makes is theirs', async () => {
    const collection = aCollection();

    const response = await send<SyncApplyResponse>({
      type: 'oh.sync.apply',
      batch: seedRequestCollection(collection, ctx()),
    });

    expect(response.ok).toBe(true);
    expect(made(collection.uid)).toBeTruthy();
    expect(await trustRecord()).toBeUndefined();
  });

  it('holds nothing where the batch makes no request collection', async () => {
    const r = makeRule(generateUid());

    const response = await send<SyncApplyResponse>({ type: 'oh.sync.apply', batch: seedRule(r, ctx()), arrival: true });

    expect(response.ok).toBe(true);
    expect(await trustRecord()).toBeUndefined();
  });

  it('is not applied where the mark cannot be kept', async () => {
    const collection = aCollection();
    storage.failWrites = true;

    const response = await send<SyncApplyResponse>({
      type: 'oh.sync.apply',
      batch: seedRequestCollection(collection, ctx()),
      arrival: true,
    });

    expect(response).toMatchObject({ ok: false, failure: { status: 'schema-rejected', detail: 'storage is full' } });
    expect(made(collection.uid)).toBeFalsy();
  });

  it('is not heard from a peer: the same frame over the wire lands and holds nothing', async () => {
    const operator = await ensureSyntheticIdentity({ hostKind: 'daemon', now: '2026-12-06T00:00:00.000Z' });
    await ensureWorkspaceRoleAssignments([wsId]);
    await refreshIdentitySnapshotFromHostStorage();
    const collection = aCollection();

    const routed = dispatchSyncRpc(
      { type: 'oh.sync.apply', batch: seedRequestCollection(collection, ctx()), arrival: true },
      { userId: operator.user.id },
    );
    if (routed?.kind !== 'async') throw new Error('expected an async result');
    const response = (await routed.promise) as SyncApplyResponse;

    expect(response.ok).toBe(true);
    expect(made(collection.uid)).toBeTruthy();
    expect(await trustRecord()).toBeUndefined();
  });
});

describe('the person a write is applied as', () => {
  const theEnginesApply = () => {
    const engine = getOracleForCurrentWorkspace();
    if (!engine) throw new Error('no engine for the workspace');
    return vi.spyOn(engine, 'apply');
  };

  const asAPeer = async <T>(message: Record<string, unknown>, userId: string): Promise<T> => {
    const routed = dispatchSyncRpc(message, { userId });
    if (routed?.kind !== 'async') throw new Error('expected an async result');
    return (await routed.promise) as T;
  };

  const aRevertOf = (rule: Rule): Record<string, unknown> => {
    const inverse: InverseEnvelopeContext = {
      mutatorVersion: RULE_MUTATOR_VERSION,
      spec: { kind: 'setField', path: 'name', priorExists: true, priorValue: 'before' },
    };
    return {
      type: 'oh.sync.revertActivity',
      workspaceId: wsId,
      entityType: RULE_ENTITY_TYPE,
      entityId: rule.uid,
      inverse,
    };
  };

  beforeEach(() => {
    setHostStorage(createHostStorageFake());
  });

  afterEach(() => {
    setHostStorage(extensionStorage);
  });

  it("is the host's own for a batch and for a revert from one of its pages", async () => {
    const rule = makeRule(generateUid());
    const apply = theEnginesApply();

    await send<SyncApplyResponse>({ type: 'oh.sync.apply', batch: seedRule(rule, ctx()) });
    expect(apply).toHaveBeenLastCalledWith(expect.anything(), 'person');

    expect(await send<{ ok: boolean }>(aRevertOf(rule))).toMatchObject({ ok: true });
    expect(apply).toHaveBeenLastCalledWith(expect.anything(), 'person');
    expect(apply).toHaveBeenCalledTimes(2);
  });

  it("is the host's own for a batch the page says a door brought in", async () => {
    const apply = theEnginesApply();

    await send<SyncApplyResponse>({
      type: 'oh.sync.apply',
      batch: seedRequestCollection(aCollection(), ctx()),
      arrival: true,
    });

    expect(apply).toHaveBeenLastCalledWith(expect.anything(), 'person');
  });

  it('is the peer, with what that peer may do, for a batch and for a revert a hub routes', async () => {
    const operator = await ensureSyntheticIdentity({ hostKind: 'daemon', now: '2026-12-08T00:00:00.000Z' });
    await ensureWorkspaceRoleAssignments([wsId]);
    await refreshIdentitySnapshotFromHostStorage();
    const thePeer = {
      person: {
        userId: operator.user.id,
        snapshot: expect.objectContaining({ user: expect.objectContaining({ id: operator.user.id }) }),
      },
    };
    const rule = makeRule(generateUid());
    const apply = theEnginesApply();

    await asAPeer<SyncApplyResponse>({ type: 'oh.sync.apply', batch: seedRule(rule, ctx()) }, operator.user.id);
    expect(apply).toHaveBeenLastCalledWith(expect.anything(), thePeer);

    expect(await asAPeer<{ ok: boolean }>(aRevertOf(rule), operator.user.id)).toMatchObject({ ok: true });
    expect(apply).toHaveBeenLastCalledWith(expect.anything(), thePeer);
    expect(apply).toHaveBeenCalledTimes(2);
  });
});
