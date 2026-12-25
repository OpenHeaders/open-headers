/**
 * The person's version of a "Not accepted" entry's item (the Permissions
 * plan, section 5), against a real sync service and entries the host's
 * own undo kept: the item reads with the entry's writes over it as the
 * kind's own item, whatever the kind, the engine and its log keep
 * nothing of the fold, an item deleted since is read as it last showed,
 * a workspace that is not resident is replayed for the read and let go,
 * and the channel answers a page of this host whose person reads the
 * workspace, and no peer.
 */

import {
  clearIdentitySnapshot,
  ensureSyntheticIdentity,
  installIdentitySnapshot,
  type WorkspaceAct,
} from '@openheaders/core/identity';
import type { NotAcceptedVersion } from '@openheaders/core/protocol';
import { MockSchema, RuleSchema } from '@openheaders/core/schemas';
import {
  COLLECTION_ENTITY_TYPE,
  ENVIRONMENT_ENTITY_TYPE,
  ENVIRONMENT_MUTATOR_VERSION,
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  EXTENSION_WORKSPACE_ID,
  EXTENSION_WORKSPACES_SET_PATH,
  FOLDER_ENTITY_TYPE,
  folderChild,
  GRAPHQL_REQUEST_ENTITY_TYPE,
  GRPC_REQUEST_ENTITY_TYPE,
  keepNotAccepted,
  LIVE_VARIABLE_ENTITY_TYPE,
  LIVE_WORKFLOW_ENTITY_TYPE,
  MOCK_ENTITY_TYPE,
  MQTT_REQUEST_ENTITY_TYPE,
  type MutationBatch,
  type MutationEnvelope,
  type MutatorContext,
  mintBatch,
  NOT_ACCEPTED_ENTITY_TYPE,
  NOT_ACCEPTED_ENTRIES_PATH,
  NOT_ACCEPTED_ID,
  type NotAcceptedEntry,
  notAcceptedEntriesOf,
  REQUEST_COLLECTION_ENTITY_TYPE,
  REQUEST_ENTITY_TYPE,
  REQUEST_FOLDER_ENTITY_TYPE,
  RULE_ENTITY_TYPE,
  renameEnvironment,
  requestFolderChild,
  SPEC_ENTITY_TYPE,
  TEMPLATE_COLLECTION_ENTITY_TYPE,
  TEMPLATE_ENTITY_TYPE,
  TEMPLATE_FOLDER_ENTITY_TYPE,
  templateFolderChild,
  toggleEnabled,
  WEBSOCKET_REQUEST_ENTITY_TYPE,
  WORKSPACE_VARIABLES_ENTITY_TYPE,
  WORKSPACE_VARIABLES_ID,
} from '@openheaders/core/sync';
import { seedCollection } from '@openheaders/core/sync-builders/projections/collection-projection';
import { seedEnvironment } from '@openheaders/core/sync-builders/projections/env-projection';
import { seedFolder } from '@openheaders/core/sync-builders/projections/folder-projection';
import { seedGraphqlRequest } from '@openheaders/core/sync-builders/projections/graphql-request-projection';
import { seedGrpcRequest } from '@openheaders/core/sync-builders/projections/grpc-request-projection';
import { seedLiveVariable } from '@openheaders/core/sync-builders/projections/live-variable-projection';
import { seedLiveWorkflow } from '@openheaders/core/sync-builders/projections/live-workflow-projection';
import { seedMock } from '@openheaders/core/sync-builders/projections/mock-projection';
import { seedMqttRequest } from '@openheaders/core/sync-builders/projections/mqtt-request-projection';
import { seedRequestCollection } from '@openheaders/core/sync-builders/projections/request-collection-projection';
import { seedRequestFolder } from '@openheaders/core/sync-builders/projections/request-folder-projection';
import { seedRequest } from '@openheaders/core/sync-builders/projections/request-projection';
import { seedRule } from '@openheaders/core/sync-builders/projections/rule-projection';
import { seedSpec } from '@openheaders/core/sync-builders/projections/spec-projection';
import { seedTemplateCollection } from '@openheaders/core/sync-builders/projections/template-collection-projection';
import { seedTemplateFolder } from '@openheaders/core/sync-builders/projections/template-folder-projection';
import { seedTemplate } from '@openheaders/core/sync-builders/projections/template-projection';
import { seedWebSocketRequest } from '@openheaders/core/sync-builders/projections/websocket-request-projection';
import { seedWorkspaceVariables } from '@openheaders/core/sync-builders/projections/workspace-variables-projection';
import type {
  Collection,
  Environment,
  Folder,
  LiveVariable,
  LiveWorkflow,
  Spec,
  SyntheticIdentityRecord,
  Template,
  WorkspaceVariables,
} from '@openheaders/core/types';
import {
  buildEmptyGraphqlRequest,
  buildEmptyGrpcRequest,
  buildEmptyMqttRequest,
  buildEmptyRequest,
  buildEmptyRule,
  buildEmptyWebSocketRequest,
} from '@openheaders/core/utils';
import { getEnvironmentsForWorkspace } from '@openheaders/oracle/entity/environment-store';
import { dispatchSyncRpc, PermissionDeniedError } from '@openheaders/oracle/rpc';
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
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

const collection = (uid: string, name: string): Collection => ({
  schemaVersion: 5,
  uid,
  path: `${name.toLowerCase()}-${uid}`,
  name,
  variables: [],
  pinnedEnvironmentIds: [],
  defaultEnvironmentId: null,
});

const folderOf = (parent: Collection, uid: string): Folder => ({
  schemaVersion: 5,
  uid,
  path: `${parent.path}/sign-in-${uid}`,
  name: 'Sign-in',
});

/** An item as its kind's version, the seed that makes it, and what its reader needs seated beside it. */
interface Seeded {
  version: NotAcceptedVersion;
  itemId: string;
  seed: MutationBatch;
  beside?: MutationBatch[];
}

/**
 * One item of every kind with a version but an environment and a rule.
 * A folder reads through its parent's slot, so each has its collection's;
 * a request or a template reads its path off the collection it is under.
 */
function oneOfEveryOtherKind(): Seeded[] {
  const rules = collection('col00001', 'Team');
  const rulesFolder = folderOf(rules, 'fld00001');
  const requests = collection('rqc00001', 'Payments');
  const requestsFolder = folderOf(requests, 'rqf00001');
  const templates = collection('tpc00001', 'Shared');
  const templatesFolder = folderOf(templates, 'tpf00001');
  const request = buildEmptyRequest({ uid: 'rq000001', path: `${requests.path}/login-rq000001`, name: 'Login' });
  const call = buildEmptyGrpcRequest({ uid: 'gr000001', path: `${requests.path}/greet-gr000001`, name: 'Greet' });
  const socket = buildEmptyWebSocketRequest({
    uid: 'wsrq0001',
    path: `${requests.path}/events-wsrq0001`,
    name: 'Events',
    flavor: 'raw',
  });
  const broker = buildEmptyMqttRequest({ uid: 'mq000001', path: `${requests.path}/feed-mq000001`, name: 'Feed' });
  const query = buildEmptyGraphqlRequest({ uid: 'gql00001', path: `${requests.path}/notes-gql00001`, name: 'Notes' });
  const template: Template = {
    schemaVersion: 5,
    uid: 'tpl00001',
    path: `${templates.path}/bearer-tpl00001`,
    name: 'Bearer',
    ruleType: 'header',
    icon: 'shield',
    description: '',
    includes: { conditions: true, formValues: true },
    conditions: [],
    formValues: {},
    createdAt: '2026-12-10T00:00:00.000Z',
    updatedAt: '2026-12-10T00:00:00.000Z',
  };
  const variables: WorkspaceVariables = { schemaVersion: 5, variables: [] };
  const workflow: LiveWorkflow = {
    schemaVersion: 5,
    uid: 'wf000001',
    path: 'live-workflows/refresh-token-wf000001',
    name: 'Refresh token',
    enabled: true,
    steps: [{ uid: 'stp00001', id: 's1', requestUid: request.uid, captures: [] }],
    refresh: { kind: 'manual' },
  };
  const variable: LiveVariable = {
    schemaVersion: 5,
    uid: 'lv000001',
    path: 'live-variables/token-lv000001',
    name: 'TOKEN',
    enabled: true,
    workflowUid: workflow.uid,
    stepId: 's1',
    captureName: 'token',
  };
  const spec: Spec = {
    schemaVersion: 5,
    uid: 'spc00001',
    path: 'specs/openheaders-api-spc00001',
    name: 'OpenHeaders API',
    format: 'openapi-3.1',
    rootFileUid: 'fil00001',
    files: [{ uid: 'fil00001', fileName: 'index.yaml', content: 'openapi: 3.1.0\n' }],
  };
  const mock = v.parse(MockSchema, {
    schemaVersion: 5,
    uid: 'mock0001',
    path: 'mocks/notes-mock0001',
    name: 'Notes',
    key: 'notes',
    port: 8141,
    allowedOrigins: ['https://app.openheaders.io'],
    routes: [{ uid: 'list0001', kind: 'list', path: '/notes', seedRows: '[]' }],
  });

  return [
    {
      version: { itemType: COLLECTION_ENTITY_TYPE, item: rules },
      itemId: rules.uid,
      seed: seedCollection(rules, ctx()),
    },
    {
      version: { itemType: FOLDER_ENTITY_TYPE, item: rulesFolder },
      itemId: rulesFolder.uid,
      seed: seedFolder(rulesFolder, ctx()),
      beside: [
        mintBatch(ctx(), [folderChild.slotAdd(rulesFolder.uid, { type: COLLECTION_ENTITY_TYPE, uid: rules.uid })]),
      ],
    },
    {
      version: { itemType: REQUEST_ENTITY_TYPE, item: request },
      itemId: request.uid,
      seed: seedRequest(request, ctx()),
    },
    {
      version: { itemType: GRPC_REQUEST_ENTITY_TYPE, item: call },
      itemId: call.uid,
      seed: seedGrpcRequest(call, ctx()),
    },
    {
      version: { itemType: WEBSOCKET_REQUEST_ENTITY_TYPE, item: socket },
      itemId: socket.uid,
      seed: seedWebSocketRequest(socket, ctx()),
    },
    {
      version: { itemType: MQTT_REQUEST_ENTITY_TYPE, item: broker },
      itemId: broker.uid,
      seed: seedMqttRequest(broker, ctx()),
    },
    {
      version: { itemType: GRAPHQL_REQUEST_ENTITY_TYPE, item: query },
      itemId: query.uid,
      seed: seedGraphqlRequest(query, ctx()),
    },
    {
      version: { itemType: REQUEST_COLLECTION_ENTITY_TYPE, item: requests },
      itemId: requests.uid,
      seed: seedRequestCollection(requests, ctx()),
    },
    {
      version: { itemType: REQUEST_FOLDER_ENTITY_TYPE, item: requestsFolder },
      itemId: requestsFolder.uid,
      seed: seedRequestFolder(requestsFolder, ctx()),
      beside: [
        mintBatch(ctx(), [
          requestFolderChild.slotAdd(requestsFolder.uid, { type: REQUEST_COLLECTION_ENTITY_TYPE, uid: requests.uid }),
        ]),
      ],
    },
    {
      version: { itemType: TEMPLATE_ENTITY_TYPE, item: template },
      itemId: template.uid,
      seed: seedTemplate(template, ctx()),
    },
    {
      version: { itemType: TEMPLATE_COLLECTION_ENTITY_TYPE, item: templates },
      itemId: templates.uid,
      seed: seedTemplateCollection(templates, ctx()),
    },
    {
      version: { itemType: TEMPLATE_FOLDER_ENTITY_TYPE, item: templatesFolder },
      itemId: templatesFolder.uid,
      seed: seedTemplateFolder(templatesFolder, ctx()),
      beside: [
        mintBatch(ctx(), [
          templateFolderChild.slotAdd(templatesFolder.uid, {
            type: TEMPLATE_COLLECTION_ENTITY_TYPE,
            uid: templates.uid,
          }),
        ]),
      ],
    },
    {
      version: { itemType: WORKSPACE_VARIABLES_ENTITY_TYPE, item: variables },
      itemId: WORKSPACE_VARIABLES_ID,
      seed: seedWorkspaceVariables(variables, ctx()),
    },
    {
      version: { itemType: LIVE_WORKFLOW_ENTITY_TYPE, item: workflow },
      itemId: workflow.uid,
      seed: seedLiveWorkflow(workflow, ctx()),
    },
    {
      version: { itemType: LIVE_VARIABLE_ENTITY_TYPE, item: variable },
      itemId: variable.uid,
      seed: seedLiveVariable(variable, ctx()),
    },
    { version: { itemType: SPEC_ENTITY_TYPE, item: spec }, itemId: spec.uid, seed: seedSpec(spec, ctx()) },
    { version: { itemType: MOCK_ENTITY_TYPE, item: mock }, itemId: mock.uid, seed: seedMock(mock, ctx()) },
  ];
}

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
  vi.restoreAllMocks();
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
    expect(oracle.readsWith(ENVIRONMENT_ENTITY_TYPE, STAGING, []).revision).toBe(revisionBefore);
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

  it('is the item of its own kind for every other kind a page shows whole', async () => {
    const kinds = oneOfEveryOtherKind();
    for (const { seed, beside = [] } of kinds) {
      for (const batch of [seed, ...beside]) expect((await oracle.apply(batch, 'inbound')).ok).toBe(true);
    }
    for (const { version, itemId, seed } of kinds) {
      const entry: NotAcceptedEntry = { itemType: version.itemType, itemId, writes: seed.mutations, refusedAt: AT };
      expect((await oracle.apply(keepNotAccepted(ctx(), { entry }).batch, 'host')).ok).toBe(true);
    }

    for (const { version, itemId } of kinds) {
      const read = await readNotAcceptedVersion(WS, { itemType: version.itemType, itemId });
      expect(read, version.itemType).toMatchObject({ found: true, deletedSince: false, version });
    }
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

  it('is read of a workspace that is not resident, replayed first, and lets its scope go', async () => {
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
    expect(getOracleForWorkspace(OTHER)).toBeNull();

    expect(await readNotAcceptedVersion(OTHER, anEnvironment(PRODUCTION))).toMatchObject(found(PRODUCTION, 'Live'));
    expect(getOracleForWorkspace(OTHER)).toBeNull();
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

  it('is refused to a person who does not hold the read of the workspace, and where nobody is signed in', async () => {
    await refuse(renamed(STAGING, 'Renamed'));
    const asked = frame(anEnvironment(STAGING));

    seat([]);
    expect(() => dispatchSyncRpc(asked)).toThrow(PermissionDeniedError);

    clearIdentitySnapshot();
    expect(() => dispatchSyncRpc(asked)).toThrow(PermissionDeniedError);
  });

  it('answers an item with no version where the read itself fails', async () => {
    await refuse(renamed(STAGING, 'Renamed'));
    vi.spyOn(oracle, 'readsWith').mockImplementation(() => {
      throw new Error('the engine failed');
    });

    expect(await answerOf(frame(anEnvironment(STAGING)))).toEqual({ found: false, reason: 'no-version' });
  });
});
