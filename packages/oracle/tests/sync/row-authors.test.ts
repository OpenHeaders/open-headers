/**
 * Who a row's fields are by, on every row that leaves the engine: the
 * row a page is handed on a change, and the rows it loads at mount and a
 * snapshot holds — one projection a kind, read here through the real
 * registry. A flat kind, a singleton and a folder each pass the one
 * place that attaches the authors; a row no write names a person on is
 * what it was before.
 */

import { CollectionSchema, LiveWorkflowSchema } from '@openheaders/core/schemas';
import {
  COLLECTION_ENTITY_TYPE,
  createFolder,
  FOLDER_ENTITY_TYPE,
  LAYOUT_STATE_ENTITY_TYPE,
  LAYOUT_STATE_ID,
  LIVE_WORKFLOW_ENTITY_TYPE,
  type MutatorContext,
  type RowAuthors,
  renameFolder,
  rowFieldAuthor,
  setLiveWorkflowField,
} from '@openheaders/core/sync';
import { seedCollection } from '@openheaders/core/sync-builders/projections/collection-projection';
import { seedLayoutState } from '@openheaders/core/sync-builders/projections/layout-state-projection';
import { seedLiveWorkflow } from '@openheaders/core/sync-builders/projections/live-workflow-projection';
import type { Collection, LiveWorkflow } from '@openheaders/core/types';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { InMemoryBroadcast } from '../../src/sync/broadcast';
import {
  buildProjectorPipeline,
  buildSchemaRegistry,
  COLLECTION_REGISTRATION,
  FOLDER_REGISTRATION,
  flatSnapshot,
  LAYOUT_STATE_REGISTRATION,
  LIVE_WORKFLOW_REGISTRATION,
  singletonSnapshot,
  WORKSPACE_REGISTRY,
} from '../../src/sync/entity-registry';
import { InMemoryMutationLog } from '../../src/sync/mutation-log';
import { EntityOracle } from '../../src/sync/oracle';
import { InMemoryPendingIntents } from '../../src/sync/pending-intents';

const JOHN = 'user-john-doe';
const JANE = 'user-jane-doe';
const PAUSED_AT = 1_733_133_600_000;

const workflow: LiveWorkflow = v.parse(LiveWorkflowSchema, {
  schemaVersion: 5,
  uid: 'wforders',
  path: 'live-workflows/orders-wforders',
  name: 'Orders',
  steps: [{ uid: 'stpcall0', id: 'list', requestUid: 'httpreq1', captures: [] }],
  refresh: { kind: 'interval', seconds: 300 },
  enabled: true,
  published: true,
});

const collection: Collection = v.parse(CollectionSchema, {
  schemaVersion: 5,
  uid: 'colauth1',
  path: 'rules/auth-colauth1',
  name: 'auth',
  variables: [],
});

let clock = 1_000;
const ctx = (userId?: string): MutatorContext => {
  const base: MutatorContext = {
    workspaceId: 'ws-1',
    orgId: 'org-test',
    hlc: { physicalMs: clock++, logical: 0, nodeId: 'node-x' },
    surfaceId: 'workbench',
    deviceId: 'device-a',
  };
  return userId === undefined ? base : { ...base, userId };
};

function makeEngine(): EntityOracle {
  return new EntityOracle({
    workspaceId: 'ws-1',
    lock: async (_ws, _type, _id, fn) => fn(),
    log: new InMemoryMutationLog(),
    intents: new InMemoryPendingIntents(),
    broadcast: new InMemoryBroadcast(),
    schemas: buildSchemaRegistry(WORKSPACE_REGISTRY),
  });
}

/** Every field the entity shows reads the same off the row as off the store. */
function expectRowAgreesWithStore(oracle: EntityOracle, type: string, id: string, authors: RowAuthors | undefined) {
  const materialized = oracle.materializeOne(type, id);
  if (materialized === null) throw new Error(`${type} ${id} does not show`);
  const paths = Object.keys(materialized.fieldOrigins);
  expect(paths.length).toBeGreaterThan(0);
  for (const path of paths) {
    const kept = materialized.fieldAuthors !== undefined && Object.hasOwn(materialized.fieldAuthors, path);
    expect(rowFieldAuthor(authors, path)).toBe(kept ? materialized.fieldAuthors?.[path] : undefined);
  }
}

describe('a row no write names a person on', () => {
  it('is the row it was: no authors key on a change, at mount or in a snapshot', async () => {
    const oracle = makeEngine();
    const seed = seedLiveWorkflow(workflow, ctx());
    await oracle.apply(seed, 'inbound');
    const pause = setLiveWorkflowField(ctx(), {
      workflowUid: workflow.uid,
      path: 'schedulePausedAt',
      value: PAUSED_AT,
    });
    await oracle.apply(pause.batch, 'person');

    const onChange = buildProjectorPipeline(oracle, WORKSPACE_REGISTRY)(pause.batch.mutations[0]);
    expect(onChange?.liveWorkflowPostState).toStrictEqual({ workflow: { ...workflow, schedulePausedAt: PAUSED_AT } });

    const rows = flatSnapshot(oracle, LIVE_WORKFLOW_REGISTRATION);
    expect(rows).toStrictEqual([{ workflow: { ...workflow, schedulePausedAt: PAUSED_AT } }]);
  });
});

describe("a flat kind's row", () => {
  it('names who wrote it, and the one field another person wrote, on a change and at mount alike', async () => {
    const oracle = makeEngine();
    await oracle.apply(seedLiveWorkflow(workflow, ctx(JOHN)), 'inbound');
    const pause = setLiveWorkflowField(ctx(JANE), {
      workflowUid: workflow.uid,
      path: 'schedulePausedAt',
      value: PAUSED_AT,
    });
    await oracle.apply(pause.batch, 'inbound');

    const onChange = buildProjectorPipeline(oracle, WORKSPACE_REGISTRY)(pause.batch.mutations[0]);
    const row = onChange?.liveWorkflowPostState;
    expect(row?.authors).toStrictEqual({ by: JOHN, except: { schedulePausedAt: JANE } });
    expect(row?.workflow).toStrictEqual({ ...workflow, schedulePausedAt: PAUSED_AT });
    expect(rowFieldAuthor(row?.authors, 'schedulePausedAt')).toBe(JANE);
    expect(rowFieldAuthor(row?.authors, 'name')).toBe(JOHN);

    const rows = flatSnapshot(oracle, LIVE_WORKFLOW_REGISTRATION);
    expect(rows).toStrictEqual([row]);
    expectRowAgreesWithStore(oracle, LIVE_WORKFLOW_ENTITY_TYPE, workflow.uid, row?.authors);
  });

  it('names nobody for a field a later write that names nobody won', async () => {
    const oracle = makeEngine();
    await oracle.apply(seedLiveWorkflow(workflow, ctx(JOHN)), 'inbound');
    const rename = setLiveWorkflowField(ctx(), { workflowUid: workflow.uid, path: 'name', value: 'Orders, nightly' });
    await oracle.apply(rename.batch, 'person');

    const [row] = flatSnapshot(oracle, LIVE_WORKFLOW_REGISTRATION);
    expect(row.authors).toStrictEqual({ by: JOHN, except: { name: null } });
    expectRowAgreesWithStore(oracle, LIVE_WORKFLOW_ENTITY_TYPE, workflow.uid, row.authors);
  });

  it('keeps no author for a set member: a child added by a person names nobody on its parent', async () => {
    const oracle = makeEngine();
    await oracle.apply(seedCollection(collection, ctx()), 'inbound');
    const folder = createFolder(ctx(JOHN), {
      folderUid: 'fldlogin',
      parent: { type: COLLECTION_ENTITY_TYPE, uid: collection.uid },
      name: 'Login',
    });
    await oracle.apply(folder.batch, 'inbound');

    const [row] = flatSnapshot(oracle, COLLECTION_REGISTRATION);
    expect(row.setOrderKeys.folders).toHaveLength(1);
    expect(row).not.toHaveProperty('authors');
  });
});

describe("a singleton's row", () => {
  it('names who wrote it', async () => {
    const oracle = makeEngine();
    await oracle.apply(seedLayoutState({ sidebar: 280 }, ctx(JOHN)), 'inbound');

    const rows = singletonSnapshot(oracle, LAYOUT_STATE_REGISTRATION);
    expect(rows).toHaveLength(1);
    expect(rows[0].layout).toStrictEqual({ sidebar: 280 });
    expect(rows[0].authors?.by).toBe(JOHN);
    expectRowAgreesWithStore(oracle, LAYOUT_STATE_ENTITY_TYPE, LAYOUT_STATE_ID, rows[0].authors);
  });

  it('is the row it was where nobody is named', async () => {
    const oracle = makeEngine();
    await oracle.apply(seedLayoutState({ sidebar: 280 }, ctx()), 'inbound');
    expect(singletonSnapshot(oracle, LAYOUT_STATE_REGISTRATION)).toStrictEqual([{ layout: { sidebar: 280 } }]);
  });
});

describe("a folder's row", () => {
  it('names who made it and who renamed it, on a change and at mount alike', async () => {
    const oracle = makeEngine();
    await oracle.apply(seedCollection(collection, ctx()), 'inbound');
    const folder = createFolder(ctx(JOHN), {
      folderUid: 'fldlogin',
      parent: { type: COLLECTION_ENTITY_TYPE, uid: collection.uid },
      name: 'Login',
    });
    await oracle.apply(folder.batch, 'inbound');
    const rename = renameFolder(ctx(JANE), { folderUid: 'fldlogin', name: 'Sign in' });
    await oracle.apply(rename.batch, 'inbound');

    const [row] = flatSnapshot(oracle, FOLDER_REGISTRATION);
    expect(row.folder.name).toBe('Sign in');
    expect(rowFieldAuthor(row.authors, 'name')).toBe(JANE);
    expect(rowFieldAuthor(row.authors, 'schemaVersion')).toBe(JOHN);
    expectRowAgreesWithStore(oracle, FOLDER_ENTITY_TYPE, 'fldlogin', row.authors);

    const onChange = buildProjectorPipeline(oracle, WORKSPACE_REGISTRY)(rename.batch.mutations[0]);
    expect(onChange?.folderPostState).toStrictEqual(row);
  });

  it('is the row it was where nobody is named', async () => {
    const oracle = makeEngine();
    await oracle.apply(seedCollection(collection, ctx()), 'inbound');
    const folder = createFolder(ctx(), {
      folderUid: 'fldlogin',
      parent: { type: COLLECTION_ENTITY_TYPE, uid: collection.uid },
      name: 'Login',
    });
    await oracle.apply(folder.batch, 'inbound');

    const [row] = flatSnapshot(oracle, FOLDER_REGISTRATION);
    expect(row).not.toHaveProperty('authors');
  });
});
