/**
 * What a host holds before a write lands: a set member read from the
 * engine of the scope the write names, each set read once a batch, and
 * the workspace list read where the list really keeps its slots.
 */

import {
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  EXTENSION_WORKSPACE_ID,
  EXTENSION_WORKSPACES_SET_PATH,
  type MutatorContext,
  PEOPLE_ENTITY_TYPE,
  PEOPLE_ROWS_PATH,
  setPerson,
} from '@openheaders/core/sync';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { InMemoryBroadcast } from '../../src/sync/broadcast';
import { getActiveExtensionWorkspaceCache } from '../../src/sync/caches/extension-workspace-cache';
import { buildLocalWriteValidator, buildSchemaRegistry, WORKSPACE_REGISTRY } from '../../src/sync/entity-registry';
import { __initGlobalSyncServiceForTests, disposeGlobal } from '../../src/sync/global-service';
import { InMemoryMutationLog } from '../../src/sync/mutation-log';
import { EntityOracle } from '../../src/sync/oracle';
import { InMemoryPendingIntents } from '../../src/sync/pending-intents';
import { priorHeldBy, priorHeldHere } from '../../src/sync/prior-of-write';

const WORKSPACE = 'ws-1';
const JOHN = '0190a000-0000-7000-8000-00000000000a';
const JANE = '0190a000-0000-7000-8000-00000000000b';
const NOW = '2026-12-01T00:00:00.000Z';

let clock = 1_000;
const ctx = (): MutatorContext => ({
  workspaceId: WORKSPACE,
  orgId: 'org-test',
  hlc: { physicalMs: clock++, logical: 0, nodeId: 'node-server' },
  surfaceId: 'server',
  deviceId: 'device-server',
});

function makeEngine(): EntityOracle {
  return new EntityOracle({
    workspaceId: WORKSPACE,
    lock: async (_ws, _type, _id, fn) => fn(),
    log: new InMemoryMutationLog(),
    intents: new InMemoryPendingIntents(),
    broadcast: new InMemoryBroadcast(),
    schemas: buildSchemaRegistry(WORKSPACE_REGISTRY),
    validateLocalWrite: buildLocalWriteValidator(WORKSPACE_REGISTRY),
  });
}

/** An engine that holds one person's row, and the set that row is a member of. */
async function engineHoldingJohn() {
  const engine = makeEngine();
  const { batch } = setPerson(ctx(), { person: { id: JOHN, name: 'John Doe', kind: 'user' } });
  await engine.apply(batch, 'inbound');
  const peopleRows = {
    workspaceId: WORKSPACE,
    type: PEOPLE_ENTITY_TYPE,
    id: batch.mutations[0].body.id,
    path: PEOPLE_ROWS_PATH,
  };
  return { engine, peopleRows };
}

describe('what a host holds before a write lands', () => {
  it('reads a set member the engine holds, and none it does not', async () => {
    const { engine, peopleRows } = await engineHoldingJohn();
    const prior = priorHeldBy(() => engine);

    expect(prior.setMember({ ...peopleRows, itemId: JOHN })).toEqual({ id: JOHN, name: 'John Doe', kind: 'user' });
    expect(prior.setMember({ ...peopleRows, itemId: JANE })).toBeUndefined();
    expect(prior.setMember({ ...peopleRows, path: 'guests', itemId: JOHN })).toBeUndefined();
  });

  it('asks for the engine of the scope the write names, and holds nothing where there is none', async () => {
    const { engine, peopleRows } = await engineHoldingJohn();
    const scopes: string[] = [];
    const prior = priorHeldBy((scope) => {
      scopes.push(scope);
      return scope === WORKSPACE ? engine : null;
    });

    expect(prior.setMember({ ...peopleRows, itemId: JOHN })).toBeDefined();
    expect(prior.setMember({ ...peopleRows, workspaceId: 'ws-not-loaded', itemId: JOHN })).toBeUndefined();
    expect(scopes).toEqual([WORKSPACE, 'ws-not-loaded']);
  });

  it('reads each set once a batch, and again for the next batch', async () => {
    const { engine, peopleRows } = await engineHoldingJohn();
    let reads = 0;
    const engineOf = () => {
      reads++;
      return engine;
    };

    const prior = priorHeldBy(engineOf);
    prior.setMember({ ...peopleRows, itemId: JOHN });
    prior.setMember({ ...peopleRows, itemId: JANE });
    expect(reads).toBe(1);

    await engine.apply(setPerson(ctx(), { person: { id: JANE, name: 'Jane Doe', kind: 'user' } }).batch, 'inbound');
    expect(prior.setMember({ ...peopleRows, itemId: JANE })).toBeUndefined();
    expect(priorHeldBy(engineOf).setMember({ ...peopleRows, itemId: JANE })).toBeDefined();
  });
});

describe("this host's own engines", () => {
  beforeEach(() => {
    __initGlobalSyncServiceForTests();
  });

  afterEach(() => {
    disposeGlobal();
  });

  it("reads a workspace's slot from the list's own engine, with what the slot says", async () => {
    await getActiveExtensionWorkspaceCache()?.seedFromPersistedState({
      workspaces: [
        {
          schemaVersion: 5,
          id: 'ws-team',
          kind: 'team',
          name: 'Team',
          sortIndex: 0,
          createdAt: NOW,
          updatedAt: NOW,
          orgId: 'org-test',
          visibility: 'internal',
        },
      ],
      activeWorkspaceId: 'ws-team',
    });
    const slots = {
      workspaceId: EXTENSION_WORKSPACE_GLOBAL_SCOPE,
      type: EXTENSION_WORKSPACE_ENTITY_TYPE,
      id: EXTENSION_WORKSPACE_ID,
      path: EXTENSION_WORKSPACES_SET_PATH,
    };

    expect(priorHeldHere().setMember({ ...slots, itemId: 'ws-team' })).toMatchObject({
      id: 'ws-team',
      visibility: 'internal',
    });
    expect(priorHeldHere().setMember({ ...slots, itemId: 'ws-not-made' })).toBeUndefined();
  });

  it('holds nothing of a workspace whose engine is not loaded', () => {
    expect(
      priorHeldHere().setMember({
        workspaceId: 'ws-not-loaded',
        type: PEOPLE_ENTITY_TYPE,
        id: 'people',
        path: PEOPLE_ROWS_PATH,
        itemId: JOHN,
      }),
    ).toBeUndefined();
  });
});
