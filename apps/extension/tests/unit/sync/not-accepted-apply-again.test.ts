/**
 * "Not accepted" entries applied again (the Permissions plan, section
 * 5), against a real sync service and entries the host's own undo kept:
 * an entry's writes go in fresh as the person's with the entry's discard
 * behind them, judged at the door by what each write asks; an entry that
 * is not applied stays in the record with why; and the channel answers a
 * page of this host and no peer.
 */

import {
  clearIdentitySnapshot,
  ensureSyntheticIdentity,
  installIdentitySnapshot,
  type WorkspaceAct,
} from '@openheaders/core/identity';
import {
  ENVIRONMENT_ENTITY_TYPE,
  ENVIRONMENT_MUTATOR_VERSION,
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  EXTENSION_WORKSPACE_ID,
  EXTENSION_WORKSPACES_SET_PATH,
  keepNotAccepted,
  type MutationBatch,
  type MutationEnvelope,
  type MutatorContext,
  NOT_ACCEPTED_ENTITY_TYPE,
  NOT_ACCEPTED_ENTRIES_PATH,
  NOT_ACCEPTED_ID,
  type NotAcceptedEntry,
  notAcceptedEntriesOf,
  renameEnvironment,
} from '@openheaders/core/sync';
import { seedEnvironment } from '@openheaders/core/sync-builders/projections/env-projection';
import type { Environment, SyntheticIdentityRecord } from '@openheaders/core/types';
import { getEnvironmentsForWorkspace } from '@openheaders/oracle/entity/environment-store';
import { dispatchSyncRpc } from '@openheaders/oracle/rpc';
import { setOracleHostHooks } from '@openheaders/oracle/sync';
import { InMemoryMutationLog } from '@openheaders/oracle/sync/mutation-log';
import { __resetMutationStreamBridgeForTests } from '@openheaders/oracle/sync/mutation-stream-bridge';
import type { EntityOracle } from '@openheaders/oracle/sync/oracle';
import { applyNotAcceptedEntriesAgain, keepAndUndoRefusedWrites } from '@openheaders/oracle/sync/refusal';
import {
  __initSyncServiceForTests,
  dispose as disposeSyncService,
  getOracleForWorkspace,
} from '@openheaders/oracle/sync/service';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installBackingStorage } from '../../helpers/chrome-storage-backing';

const WS = 'ws-1';
const AT = 1_800_000_000_000;
const STAGING = 'env00001';
const PRODUCTION = 'env00002';

const READS: readonly WorkspaceAct[] = ['workspace:read'];
const EDITS: readonly WorkspaceAct[] = [...READS, 'environment:create', 'environment:update', 'environment:delete'];

let clock = 0;
const ctx = (): MutatorContext => {
  clock += 1;
  return {
    workspaceId: WS,
    orgId: 'org-test',
    hlc: { physicalMs: 1_000 + clock, logical: 0, nodeId: 'node-a' },
    surfaceId: 'workbench',
    deviceId: 'device-a',
  };
};

const environment = (uid: string, name: string): Environment => ({
  schemaVersion: 5,
  uid,
  path: `environments/${name.toLowerCase()}-${uid}`,
  name,
  variables: [],
});

const made = (uid: string, name: string): MutationBatch => seedEnvironment(environment(uid, name), ctx());
const renamed = (envId: string, name: string): MutationBatch => renameEnvironment(ctx(), { envId, name }).batch;
const deleted = (envId: string): MutationBatch => {
  const { hlc } = ctx();
  return {
    batchId: `b-delete-${envId}`,
    mutations: [
      {
        mutationId: `m-delete-${envId}`,
        hlc,
        origin: { surfaceId: 'workbench', deviceId: 'device-a' },
        workspaceId: WS,
        orgId: 'org-test',
        mutatorVersion: ENVIRONMENT_MUTATOR_VERSION,
        body: { kind: 'delete', type: ENVIRONMENT_ENTITY_TYPE, id: envId },
      },
    ],
  };
};

const idsOf = (...batches: MutationBatch[]): string[] =>
  batches.flatMap((batch) => batch.mutations.map((env) => env.mutationId));
const anEnvironment = (itemId: string) => ({ itemType: ENVIRONMENT_ENTITY_TYPE, itemId });
const nameOf = (envId: string): string | undefined =>
  getEnvironmentsForWorkspace(WS).find((env) => env.uid === envId)?.name;

let person: SyntheticIdentityRecord;
let log: InMemoryMutationLog;
let oracle: EntityOracle;

/** The team's server said the host's own person holds exactly `acts` on the workspace. */
function seat(acts: readonly WorkspaceAct[]): void {
  const held: ReadonlySet<WorkspaceAct> = new Set(acts);
  installIdentitySnapshot({ record: person, wras: [], saidActsByWorkspaceId: new Map([[WS, held]]) });
}

function entriesIn(): NotAcceptedEntry[] {
  return notAcceptedEntriesOf(
    oracle.liveOrderedSetItems(NOT_ACCEPTED_ENTITY_TYPE, NOT_ACCEPTED_ID, NOT_ACCEPTED_ENTRIES_PATH),
  );
}

async function rows(from: InMemoryMutationLog = log): Promise<MutationEnvelope[]> {
  const held: MutationEnvelope[] = [];
  for await (const env of from.readAll()) held.push(env);
  return held;
}

/** The person makes each batch as an editor, is made a reader, and the host keeps and undoes what was refused. */
async function refuse(...batches: MutationBatch[]): Promise<void> {
  seat(EDITS);
  for (const batch of batches) expect((await oracle.apply(batch, 'person')).ok).toBe(true);
  seat(READS);
  await keepAndUndoRefusedWrites(WS, idsOf(...batches), {}, () => AT);
}

beforeEach(async () => {
  installBackingStorage();
  person = await ensureSyntheticIdentity({ hostKind: 'browser', now: '2026-12-10T00:00:00.000Z' });
  clock = 0;
  __resetMutationStreamBridgeForTests();
  setOracleHostHooks({});
  log = new InMemoryMutationLog();
  __initSyncServiceForTests(WS, { log });
  const engine = getOracleForWorkspace(WS);
  if (!engine) throw new Error('the workspace has no engine');
  oracle = engine;
  await oracle.apply(made(STAGING, 'Staging'), 'inbound');
});

afterEach(() => {
  vi.restoreAllMocks();
  disposeSyncService();
  setOracleHostHooks({});
  clearIdentitySnapshot();
});

describe('an entry applied again by a person who holds what its writes ask', () => {
  it("puts the person's change back, as fresh writes of the person's, and takes the entry out", async () => {
    const refused = renamed(STAGING, 'Renamed');
    await refuse(refused);
    expect(nameOf(STAGING)).toBe('Staging');
    expect(entriesIn()).toHaveLength(1);
    seat(EDITS);

    const outcomes = await applyNotAcceptedEntriesAgain(WS, [anEnvironment(STAGING)], 'person');

    expect(outcomes).toEqual([{ ...anEnvironment(STAGING), applied: true }]);
    expect(nameOf(STAGING)).toBe('Renamed');
    expect(entriesIn()).toEqual([]);

    const refusedIds = new Set(idsOf(refused));
    const held = await rows();
    expect(held.some((env) => refusedIds.has(env.mutationId))).toBe(false);
    const fresh = held.filter(
      (env) =>
        env.body.type === ENVIRONMENT_ENTITY_TYPE && env.body.kind === 'setField' && env.body.value === 'Renamed',
    );
    expect(fresh).toHaveLength(1);
    expect(fresh[0].hlc.physicalMs).toBeGreaterThan(refused.mutations[0].hlc.physicalMs);
    expect([...(await log.makersOf(fresh.map((env) => env.mutationId))).values()]).toEqual(['person']);
  });

  it('makes again an item whose creation was refused', async () => {
    await refuse(made(PRODUCTION, 'Production'));
    expect(oracle.materializeOne(ENVIRONMENT_ENTITY_TYPE, PRODUCTION)).toBeNull();
    seat(EDITS);

    const outcomes = await applyNotAcceptedEntriesAgain(WS, [anEnvironment(PRODUCTION)], 'person');

    expect(outcomes).toEqual([{ ...anEnvironment(PRODUCTION), applied: true }]);
    expect(nameOf(PRODUCTION)).toBe('Production');
    expect(entriesIn()).toEqual([]);
  });

  it('deletes an item whose removal was refused', async () => {
    await refuse(deleted(STAGING));
    expect(nameOf(STAGING)).toBe('Staging');
    seat(EDITS);

    const outcomes = await applyNotAcceptedEntriesAgain(WS, [anEnvironment(STAGING)], 'person');

    expect(outcomes).toEqual([{ ...anEnvironment(STAGING), applied: true }]);
    expect(nameOf(STAGING)).toBeUndefined();
    expect(oracle.isTombstoned(ENVIRONMENT_ENTITY_TYPE, STAGING)).toBe(true);
    expect(entriesIn()).toEqual([]);
  });

  it('applies the oldest change first, whatever the order the items are named in, and each item once', async () => {
    await oracle.apply(made(PRODUCTION, 'Production'), 'inbound');
    await refuse(renamed(PRODUCTION, 'Live'), renamed(STAGING, 'Test'));
    seat(EDITS);

    const outcomes = await applyNotAcceptedEntriesAgain(
      WS,
      [anEnvironment(STAGING), anEnvironment(PRODUCTION), anEnvironment(STAGING)],
      'person',
    );

    expect(outcomes).toEqual([
      { ...anEnvironment(PRODUCTION), applied: true },
      { ...anEnvironment(STAGING), applied: true },
    ]);
    expect([nameOf(PRODUCTION), nameOf(STAGING)]).toEqual(['Live', 'Test']);
    expect(entriesIn()).toEqual([]);
  });

  it('applies the entry whose first change is the older first, though its last is the newer', async () => {
    await oracle.apply(made(PRODUCTION, 'Production'), 'inbound');
    await refuse(renamed(PRODUCTION, 'Live'), renamed(STAGING, 'Test'), renamed(PRODUCTION, 'Live again'));
    expect(
      entriesIn()
        .map((entry) => entry.writes.length)
        .sort(),
    ).toEqual([1, 2]);
    seat(EDITS);

    const outcomes = await applyNotAcceptedEntriesAgain(
      WS,
      [anEnvironment(STAGING), anEnvironment(PRODUCTION)],
      'person',
    );

    expect(outcomes).toEqual([
      { ...anEnvironment(PRODUCTION), applied: true },
      { ...anEnvironment(STAGING), applied: true },
    ]);
    expect([nameOf(PRODUCTION), nameOf(STAGING)]).toEqual(['Live again', 'Test']);
    expect(entriesIn()).toEqual([]);
  });

  it('applies an entry of a workspace that is not resident, replayed first, and lets its scope go', async () => {
    const OTHER = 'ws-2';
    const inOther = (): MutatorContext => ({ ...ctx(), workspaceId: OTHER });
    const seeded = seedEnvironment(environment(PRODUCTION, 'Production'), inOther());
    const refused = renameEnvironment(inOther(), { envId: PRODUCTION, name: 'Live' }).batch;
    const entry: NotAcceptedEntry = {
      itemType: ENVIRONMENT_ENTITY_TYPE,
      itemId: PRODUCTION,
      name: 'Live',
      writes: refused.mutations,
      refusedAt: AT,
    };
    const others = new InMemoryMutationLog();
    await others.appendAll(seeded.mutations, 'inbound');
    await others.appendAll(keepNotAccepted(inOther(), { entry }).batch.mutations, 'host');
    __initSyncServiceForTests(WS, { log: others });
    // The server speaks for the first workspace alone: the other is the host's own.
    seat(READS);
    expect(getOracleForWorkspace(OTHER)).toBeNull();

    const outcomes = await applyNotAcceptedEntriesAgain(OTHER, [anEnvironment(PRODUCTION)], 'person');

    expect(outcomes).toEqual([{ ...anEnvironment(PRODUCTION), applied: true }]);
    expect(getOracleForWorkspace(OTHER)).toBeNull();
    const written = await rows(others);
    expect(written.filter((env) => env.body.kind === 'setField' && env.body.value === 'Live')).toHaveLength(1);
    const ofTheRecord = written.filter((env) => env.body.type === NOT_ACCEPTED_ENTITY_TYPE);
    expect(ofTheRecord.filter((env) => env.body.kind === 'removeFromSet')).toHaveLength(1);
  });
});

describe('an entry that is not applied again', () => {
  it('stays, with the item as it was, where the person does not hold what its writes ask', async () => {
    await refuse(renamed(STAGING, 'Renamed'));
    const kept = entriesIn();
    const heldBefore = (await rows()).length;

    const outcomes = await applyNotAcceptedEntriesAgain(WS, [anEnvironment(STAGING)], 'person');

    expect(outcomes).toEqual([{ ...anEnvironment(STAGING), applied: false, reason: 'permission-denied' }]);
    expect(nameOf(STAGING)).toBe('Staging');
    expect(entriesIn()).toEqual(kept);
    expect(await rows()).toHaveLength(heldBefore);
  });

  it('stays where the item was deleted since, and nothing is written', async () => {
    await refuse(renamed(STAGING, 'Renamed'));
    await oracle.apply(deleted(STAGING), 'inbound');
    const kept = entriesIn();
    const heldBefore = (await rows()).length;
    seat(EDITS);

    const outcomes = await applyNotAcceptedEntriesAgain(WS, [anEnvironment(STAGING)], 'person');

    expect(outcomes).toEqual([{ ...anEnvironment(STAGING), applied: false, reason: 'deleted-since' }]);
    expect(entriesIn()).toEqual(kept);
    expect(await rows()).toHaveLength(heldBefore);
  });

  it("stays where it is the workspace list's, whoever the person is", async () => {
    const moved: NotAcceptedEntry = {
      itemType: EXTENSION_WORKSPACE_ENTITY_TYPE,
      itemId: WS,
      name: 'Billing',
      writes: [
        {
          mutationId: 'm-move-ws',
          hlc: { physicalMs: 500, logical: 0, nodeId: 'node-a' },
          origin: { surfaceId: 'workbench', deviceId: 'device-a' },
          workspaceId: EXTENSION_WORKSPACE_GLOBAL_SCOPE,
          orgId: 'org-test',
          mutatorVersion: 1,
          body: {
            kind: 'moveBefore',
            type: EXTENSION_WORKSPACE_ENTITY_TYPE,
            id: EXTENSION_WORKSPACE_ID,
            path: EXTENSION_WORKSPACES_SET_PATH,
            itemId: WS,
            orderKey: 'a1',
          },
        },
      ],
      refusedAt: AT,
    };
    expect((await oracle.apply(keepNotAccepted(ctx(), { entry: moved }).batch, 'host')).ok).toBe(true);
    seat(EDITS);

    const named = { itemType: EXTENSION_WORKSPACE_ENTITY_TYPE, itemId: WS };
    const outcomes = await applyNotAcceptedEntriesAgain(WS, [named], 'person');

    expect(outcomes).toEqual([{ ...named, applied: false, reason: 'no-apply-again' }]);
    expect(entriesIn()).toEqual([moved]);
  });

  it("stays where the engine does not take the change for its kind's schema, said as not applied", async () => {
    const unfit: NotAcceptedEntry = {
      itemType: ENVIRONMENT_ENTITY_TYPE,
      itemId: STAGING,
      name: 'Staging',
      writes: [
        {
          mutationId: 'm-unfit',
          hlc: { physicalMs: 500, logical: 0, nodeId: 'node-a' },
          origin: { surfaceId: 'workbench', deviceId: 'device-a' },
          workspaceId: WS,
          orgId: 'org-test',
          mutatorVersion: ENVIRONMENT_MUTATOR_VERSION,
          body: { kind: 'setField', type: ENVIRONMENT_ENTITY_TYPE, id: STAGING, path: 'name', value: 7 },
        },
      ],
      refusedAt: AT,
    };
    expect((await oracle.apply(keepNotAccepted(ctx(), { entry: unfit }).batch, 'host')).ok).toBe(true);
    const heldBefore = (await rows()).length;
    seat(EDITS);

    const outcomes = await applyNotAcceptedEntriesAgain(WS, [anEnvironment(STAGING)], 'person');

    expect(outcomes).toEqual([{ ...anEnvironment(STAGING), applied: false, reason: 'not-applied' }]);
    expect(nameOf(STAGING)).toBe('Staging');
    expect(entriesIn()).toEqual([unfit]);
    expect(await rows()).toHaveLength(heldBefore);
  });

  it('answers an item the record holds no entry of first, and applies the others', async () => {
    await refuse(renamed(STAGING, 'Renamed'));
    seat(EDITS);

    const outcomes = await applyNotAcceptedEntriesAgain(
      WS,
      [anEnvironment(STAGING), anEnvironment('env00009')],
      'person',
    );

    expect(outcomes).toEqual([
      { ...anEnvironment('env00009'), applied: false, reason: 'not-listed' },
      { ...anEnvironment(STAGING), applied: true },
    ]);
    expect(nameOf(STAGING)).toBe('Renamed');
  });
});

describe('the channel', () => {
  const frame = (items: unknown) => ({ type: 'oh.sync.applyNotAcceptedAgain', workspaceId: WS, items });

  async function answerOf(message: Record<string, unknown>): Promise<unknown> {
    const routed = dispatchSyncRpc(message);
    if (routed?.kind !== 'async') throw new Error('expected an async result');
    return routed.promise;
  }

  it('applies for a page of this host, the person judged at the door and not before it', async () => {
    await refuse(renamed(STAGING, 'Renamed'));

    expect(await answerOf(frame([anEnvironment(STAGING)]))).toEqual({
      outcomes: [{ ...anEnvironment(STAGING), applied: false, reason: 'permission-denied' }],
    });

    seat(EDITS);
    expect(await answerOf(frame([anEnvironment(STAGING)]))).toEqual({
      outcomes: [{ ...anEnvironment(STAGING), applied: true }],
    });
    expect(nameOf(STAGING)).toBe('Renamed');
  });

  it('answers no outcome to a frame that names no item it can read', async () => {
    await refuse(renamed(STAGING, 'Renamed'));
    seat(EDITS);

    for (const items of [
      undefined,
      [],
      'env00001',
      [{ itemType: ENVIRONMENT_ENTITY_TYPE }, null],
      ['env00001'],
      [{ itemType: 7, itemId: STAGING }],
      [{ itemType: ENVIRONMENT_ENTITY_TYPE, itemId: 7 }],
    ]) {
      expect(await answerOf(frame(items))).toEqual({ outcomes: [] });
    }
    expect(entriesIn()).toHaveLength(1);
  });

  it('answers no outcome to a frame that names no workspace, and nothing is applied', async () => {
    await refuse(renamed(STAGING, 'Renamed'));
    seat(EDITS);

    const named = { type: 'oh.sync.applyNotAcceptedAgain', items: [anEnvironment(STAGING)] };
    expect(await answerOf(named)).toEqual({ outcomes: [] });
    expect(nameOf(STAGING)).toBe('Staging');
    expect(entriesIn()).toHaveLength(1);
  });

  it('answers every named item as not applied where the apply itself fails, and keeps the entry', async () => {
    await refuse(renamed(STAGING, 'Renamed'));
    seat(EDITS);
    vi.spyOn(oracle, 'apply').mockRejectedValueOnce(new Error('the log cannot append'));

    expect(await answerOf(frame([anEnvironment(STAGING)]))).toEqual({
      outcomes: [{ ...anEnvironment(STAGING), applied: false, reason: 'not-applied' }],
    });
    expect(nameOf(STAGING)).toBe('Staging');
    expect(entriesIn()).toHaveLength(1);
  });

  it('is not answered to a peer a hub serves, and nothing is applied', async () => {
    await refuse(renamed(STAGING, 'Renamed'));
    seat(EDITS);

    expect(dispatchSyncRpc(frame([anEnvironment(STAGING)]), { userId: person.user.id })).toBeNull();
    expect(nameOf(STAGING)).toBe('Staging');
    expect(entriesIn()).toHaveLength(1);
  });
});
