/**
 * The person's version of a "Not accepted" entry's item (the Permissions
 * plan, section 5), against a real sync service and entries the host's
 * own undo kept: the item reads with the entry's writes over it as the
 * kind's own item, the engine and its log keep nothing of the fold, an
 * item deleted since is read as it last showed, and the channel answers
 * a page of this host and no peer.
 */

import {
  clearIdentitySnapshot,
  ensureSyntheticIdentity,
  installIdentitySnapshot,
  type WorkspaceAct,
} from '@openheaders/core/identity';
import { RuleSchema } from '@openheaders/core/schemas';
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
  RULE_ENTITY_TYPE,
  renameEnvironment,
  toggleEnabled,
} from '@openheaders/core/sync';
import { seedEnvironment } from '@openheaders/core/sync-builders/projections/env-projection';
import { seedRule } from '@openheaders/core/sync-builders/projections/rule-projection';
import type { Environment, SyntheticIdentityRecord } from '@openheaders/core/types';
import { buildEmptyRule } from '@openheaders/core/utils';
import { getEnvironmentsForWorkspace } from '@openheaders/oracle/entity/environment-store';
import { dispatchSyncRpc } from '@openheaders/oracle/rpc';
import { setOracleHostHooks } from '@openheaders/oracle/sync';
import { InMemoryMutationLog } from '@openheaders/oracle/sync/mutation-log';
import { __resetMutationStreamBridgeForTests } from '@openheaders/oracle/sync/mutation-stream-bridge';
import type { EntityOracle } from '@openheaders/oracle/sync/oracle';
import { keepAndUndoRefusedWrites, readNotAcceptedVersion } from '@openheaders/oracle/sync/refusal';
import {
  __initSyncServiceForTests,
  dispose as disposeSyncService,
  getOracleForWorkspace,
} from '@openheaders/oracle/sync/service';
import * as v from 'valibot';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installBackingStorage } from '../../helpers/chrome-storage-backing';

const WS = 'ws-1';
const AT = 1_800_000_000_000;
const STAGING = 'env00001';
const PRODUCTION = 'env00002';
const TEAM_HEADER = 'rule0001';

const READS: readonly WorkspaceAct[] = ['workspace:read'];
const EDITS: readonly WorkspaceAct[] = [
  ...READS,
  'environment:create',
  'environment:update',
  'environment:delete',
  'rule:pause',
];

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

/** An answer that found the environment `uid` reading as `name`. */
const found = (uid: string, name: string, deletedSince = false) => ({
  found: true,
  deletedSince,
  version: { itemType: ENVIRONMENT_ENTITY_TYPE, item: { uid, name, variables: [] } },
});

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

async function rows(): Promise<MutationEnvelope[]> {
  const held: MutationEnvelope[] = [];
  for await (const env of log.readAll()) held.push(env);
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
  disposeSyncService();
  setOracleHostHooks({});
  clearIdentitySnapshot();
});

describe("the version of an entry's item", () => {
  it("is the item with the person's change over it, and the host keeps nothing of the fold", async () => {
    await refuse(renamed(STAGING, 'Renamed'));
    const kept = entriesIn();
    const heldBefore = (await rows()).length;
    const revisionBefore = oracle.revision;

    expect(await readNotAcceptedVersion(WS, anEnvironment(STAGING))).toMatchObject(found(STAGING, 'Renamed'));

    expect(nameOf(STAGING)).toBe('Staging');
    expect(oracle.materializeOne(ENVIRONMENT_ENTITY_TYPE, STAGING)?.data).toMatchObject({ name: 'Staging' });
    expect(entriesIn()).toEqual(kept);
    expect(await rows()).toHaveLength(heldBefore);
    expect(oracle.revision).toBe(revisionBefore);
  });

  it("puts the person's field over what another person wrote there since", async () => {
    await refuse(renamed(STAGING, 'Renamed'));
    expect((await oracle.apply(renamed(STAGING, 'Pre-production'), 'inbound')).ok).toBe(true);
    expect(nameOf(STAGING)).toBe('Pre-production');

    expect(await readNotAcceptedVersion(WS, anEnvironment(STAGING))).toMatchObject(found(STAGING, 'Renamed'));
    expect(nameOf(STAGING)).toBe('Pre-production');
  });

  it("folds the writes of an entry two refusals made, in the person's order", async () => {
    await refuse(renamed(STAGING, 'Renamed'));
    await refuse(renamed(STAGING, 'Renamed again'));
    expect(entriesIn()).toHaveLength(1);
    expect(entriesIn()[0].writes).toHaveLength(2);

    expect(await readNotAcceptedVersion(WS, anEnvironment(STAGING))).toMatchObject(found(STAGING, 'Renamed again'));
  });

  it('is the whole item where its creation was refused', async () => {
    await refuse(made(PRODUCTION, 'Production'));
    expect(oracle.materializeOne(ENVIRONMENT_ENTITY_TYPE, PRODUCTION)).toBeNull();

    expect(await readNotAcceptedVersion(WS, anEnvironment(PRODUCTION))).toMatchObject(found(PRODUCTION, 'Production'));
    expect(oracle.materializeOne(ENVIRONMENT_ENTITY_TYPE, PRODUCTION)).toBeNull();
  });

  it('is the writes over the item as it last showed where the item was deleted since, and says so', async () => {
    await refuse(renamed(STAGING, 'Renamed'));
    expect((await oracle.apply(deleted(STAGING), 'inbound')).ok).toBe(true);

    expect(await readNotAcceptedVersion(WS, anEnvironment(STAGING))).toMatchObject(found(STAGING, 'Renamed', true));

    expect(oracle.isTombstoned(ENVIRONMENT_ENTITY_TYPE, STAGING)).toBe(true);
    expect(nameOf(STAGING)).toBeUndefined();
  });

  it('is a rule with its place and its rows as the rule holds them, the change over them', async () => {
    const rule = v.parse(RuleSchema, {
      ...buildEmptyRule('header', 'Team header'),
      schemaVersion: 5,
      uid: TEAM_HEADER,
      path: `rules/team/team-header-${TEAM_HEADER}`,
      conditions: [{ uid: 'cnd00001', type: 'request-domains', values: ['openheaders.io'] }],
    });
    expect((await oracle.apply(seedRule(rule, ctx()), 'inbound')).ok).toBe(true);
    await refuse(toggleEnabled(ctx(), { ruleUid: TEAM_HEADER, enabled: false }).batch);
    expect(oracle.materializeOne(RULE_ENTITY_TYPE, TEAM_HEADER)?.data).toMatchObject({ enabled: true });

    expect(await readNotAcceptedVersion(WS, { itemType: RULE_ENTITY_TYPE, itemId: TEAM_HEADER })).toEqual({
      found: true,
      deletedSince: false,
      version: { itemType: RULE_ENTITY_TYPE, item: { ...rule, enabled: false } },
    });
    expect(oracle.materializeOne(RULE_ENTITY_TYPE, TEAM_HEADER)?.data).toMatchObject({ enabled: true });
  });

  it('is none where the last of the writes deletes the item', async () => {
    await refuse(deleted(STAGING));

    expect(await readNotAcceptedVersion(WS, anEnvironment(STAGING))).toEqual({ found: false, reason: 'no-version' });
    expect(nameOf(STAGING)).toBe('Staging');
  });

  it('is none for an entry of a kind no page shows whole', async () => {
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

    expect(await readNotAcceptedVersion(WS, { itemType: EXTENSION_WORKSPACE_ENTITY_TYPE, itemId: WS })).toEqual({
      found: false,
      reason: 'no-version',
    });
  });

  it('is not listed for an item the record holds no entry of', async () => {
    await refuse(renamed(STAGING, 'Renamed'));

    expect(await readNotAcceptedVersion(WS, anEnvironment('env00009'))).toEqual({
      found: false,
      reason: 'not-listed',
    });
  });
});

describe('the channel', () => {
  const frame = (item: Record<string, unknown>) => ({
    type: 'oh.sync.readNotAcceptedVersion',
    workspaceId: WS,
    ...item,
  });

  async function answerOf(message: Record<string, unknown>): Promise<unknown> {
    const routed = dispatchSyncRpc(message);
    if (routed?.kind !== 'async') throw new Error('expected an async result');
    return routed.promise;
  }

  it('answers a page of this host whose person only reads the workspace', async () => {
    await refuse(renamed(STAGING, 'Renamed'));

    expect(await answerOf(frame(anEnvironment(STAGING)))).toMatchObject(found(STAGING, 'Renamed'));
    expect(nameOf(STAGING)).toBe('Staging');
  });

  it('answers a frame that names no item it can read as an item not listed', async () => {
    await refuse(renamed(STAGING, 'Renamed'));

    for (const item of [{}, { itemType: ENVIRONMENT_ENTITY_TYPE }, { itemType: ENVIRONMENT_ENTITY_TYPE, itemId: 7 }]) {
      expect(await answerOf(frame(item))).toEqual({ found: false, reason: 'not-listed' });
    }
    expect(await answerOf({ type: 'oh.sync.readNotAcceptedVersion', ...anEnvironment(STAGING) })).toEqual({
      found: false,
      reason: 'not-listed',
    });
  });

  it('is not answered to a peer a hub serves', async () => {
    await refuse(renamed(STAGING, 'Renamed'));

    expect(dispatchSyncRpc(frame(anEnvironment(STAGING)), { userId: person.user.id })).toBeNull();
  });
});
