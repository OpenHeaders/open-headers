/**
 * A write an agent's tool makes on this host names its caller: the user
 * the call's token acts as reaches the write's context, every envelope
 * of the batch carries it, and the store keeps it as the author of each
 * field the write wins. Handlers run against the real sync service
 * (in-memory persistence); the author is read off the materialized
 * entity. The engine is told the same: the write is that caller's,
 * never the host's own person's.
 */

import { setHostLogger } from '@openheaders/core/logger';
import { setHostStorage } from '@openheaders/core/storage';
import {
  COLLECTION_ENTITY_TYPE,
  ENVIRONMENT_ENTITY_TYPE,
  LIVE_VARIABLE_ENTITY_TYPE,
  LIVE_WORKFLOW_ENTITY_TYPE,
  REQUEST_ENTITY_TYPE,
  RULE_ENTITY_TYPE,
} from '@openheaders/core/sync';
import { logger as consoleLogger } from '@openheaders/core/utils';
import {
  __initSyncServiceForTests,
  dispose as disposeSyncService,
  getOracleForCurrentWorkspace,
  snapshotCollectionPostStates,
  snapshotLiveVariablePostStates,
} from '@openheaders/oracle/sync/service';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { McpToolCallContext, McpToolDefinition } from '../../src/mcp/registry';
import { createImportToolDefinitions } from '../../src/mcp/tools/import-tools';
import { createWriteToolDefinitions } from '../../src/mcp/tools/write-tools';
import { createHostStorageFake } from './_host-storage-fake';
import { anAgentOfAnEditor, anAgentOfTheOperator } from './_operators-token';

const wsId = 'ws-mcp-author';
let JOHN: McpToolCallContext;
let JANE: McpToolCallContext;

const tools = new Map<string, McpToolDefinition>(
  [...createWriteToolDefinitions(), ...createImportToolDefinitions()].map((t) => [t.name, t]),
);

function call(name: string, args: Record<string, unknown>, caller: McpToolCallContext): Promise<unknown> {
  const tool = tools.get(name);
  if (!tool) throw new Error(`missing tool ${name}`);
  return tool.handler({ workspaceId: wsId, ...args }, caller);
}

/** The author the store keeps for each field of an entity. */
function authorsOf(type: string, id: string): Record<string, string> {
  const entity = getOracleForCurrentWorkspace()?.materializeOne(type, id);
  if (!entity) throw new Error(`no ${type} ${id}`);
  return entity.fieldAuthors ?? {};
}

const HEADER_RULE_INPUT = {
  name: 'API key header',
  type: 'header',
  enabled: true,
  conditions: [{ type: 'url-filter', values: ['https://api.openheaders.io/*'] }],
  action: {
    requestHeaders: [{ operation: 'override', headerName: 'X-Api-Key', value: 'abc' }],
    responseHeaders: [],
  },
};

async function createRule(caller: McpToolCallContext): Promise<string> {
  const result = (await call('rules_create', { rule: HEADER_RULE_INPUT }, caller)) as { rule: { uid: string } };
  return result.rule.uid;
}

async function saveRequest(caller: McpToolCallContext): Promise<string> {
  const result = (await call(
    'requests_save',
    { request: { name: 'Token source', url: 'https://api.openheaders.io/token' } },
    caller,
  )) as { request: { uid: string } };
  return result.request.uid;
}

beforeEach(async () => {
  setHostLogger(consoleLogger);
  setHostStorage(createHostStorageFake());
  JOHN = await anAgentOfTheOperator();
  JANE = await anAgentOfAnEditor('Jane Doe', wsId);
  __initSyncServiceForTests(wsId);
});

afterEach(() => {
  disposeSyncService();
});

describe("a tool's write names its caller", () => {
  it('on every field of a created rule, and on the collection minted to hold it', async () => {
    const uid = await createRule(JOHN);

    const authors = authorsOf(RULE_ENTITY_TYPE, uid);
    expect(authors.name).toBe(JOHN.userId);
    expect(new Set(Object.values(authors))).toEqual(new Set([JOHN.userId]));

    const [minted] = snapshotCollectionPostStates(wsId);
    expect(authorsOf(COLLECTION_ENTITY_TYPE, minted.collection.uid).name).toBe(JOHN.userId);
  });

  it("on the fields another caller's patch wrote, and on no other", async () => {
    const uid = await createRule(JOHN);

    await call('rules_toggle', { uid, enabled: false }, JANE);
    expect(authorsOf(RULE_ENTITY_TYPE, uid).enabled).toBe(JANE.userId);
    expect(authorsOf(RULE_ENTITY_TYPE, uid).name).toBe(JOHN.userId);

    await call('rules_update', { uid, updates: { name: 'Renamed' } }, JANE);
    expect(authorsOf(RULE_ENTITY_TYPE, uid).name).toBe(JANE.userId);
  });

  it('on a batch the tool builds body by body', async () => {
    const created = (await call('environments_create', { name: 'Staging' }, JOHN)) as { environment: { uid: string } };
    const { uid } = created.environment;
    expect(authorsOf(ENVIRONMENT_ENTITY_TYPE, uid).name).toBe(JOHN.userId);

    await call('environments_edit', { uid, name: 'Production' }, JANE);
    expect(authorsOf(ENVIRONMENT_ENTITY_TYPE, uid).name).toBe(JANE.userId);
  });

  it('on a saved request and on its patch', async () => {
    const uid = await saveRequest(JOHN);
    expect(authorsOf(REQUEST_ENTITY_TYPE, uid).url).toBe(JOHN.userId);

    await call('requests_save', { uid, request: { url: 'https://api.openheaders.io/v2/token' } }, JANE);
    expect(authorsOf(REQUEST_ENTITY_TYPE, uid).url).toBe(JANE.userId);
    expect(authorsOf(REQUEST_ENTITY_TYPE, uid).name).toBe(JOHN.userId);
  });

  it('on a saved workflow, on the live variable it exposes, and on its patch', async () => {
    const requestUid = await saveRequest(JOHN);
    const saved = (await call(
      'workflows_save',
      {
        workflow: {
          name: 'Token chain',
          steps: [{ id: 's1', requestUid, captures: [{ name: 'token', extractor: { kind: 'whole-body' } }] }],
        },
        exposes: [{ name: 'apiToken', stepId: 's1', captureName: 'token' }],
      },
      JOHN,
    )) as { workflow: { uid: string } };
    const { uid } = saved.workflow;

    expect(authorsOf(LIVE_WORKFLOW_ENTITY_TYPE, uid).name).toBe(JOHN.userId);
    const [exposed] = snapshotLiveVariablePostStates(wsId);
    expect(authorsOf(LIVE_VARIABLE_ENTITY_TYPE, exposed.liveVariable.uid).name).toBe(JOHN.userId);

    await call('workflows_save', { uid, workflow: { enabled: false } }, JANE);
    expect(authorsOf(LIVE_WORKFLOW_ENTITY_TYPE, uid).enabled).toBe(JANE.userId);
    expect(authorsOf(LIVE_WORKFLOW_ENTITY_TYPE, uid).name).toBe(JOHN.userId);
  });

  it('on an imported request', async () => {
    const result = (await call(
      'requests_import',
      { format: 'curl', content: 'curl https://api.openheaders.io/users' },
      JANE,
    )) as { created: Array<{ uid: string }> };

    expect(authorsOf(REQUEST_ENTITY_TYPE, result.created[0].uid).url).toBe(JANE.userId);
  });

  it("at the engine, where it is applied as that caller's write and not the host's own person's", async () => {
    const engine = getOracleForCurrentWorkspace();
    if (!engine) throw new Error('no engine for the workspace');
    const apply = vi.spyOn(engine, 'apply');

    await createRule(JANE);

    expect(apply).toHaveBeenCalled();
    for (const [, source] of apply.mock.calls) {
      expect(source).toEqual({
        person: {
          userId: JANE.userId,
          snapshot: expect.objectContaining({ user: expect.objectContaining({ id: JANE.userId }) }),
        },
      });
    }
  });
});
