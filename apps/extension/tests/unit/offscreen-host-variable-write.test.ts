/**
 * A script reads its own write — the worker's script host over the real
 * script scope: `oh.variables.set` writes the workspace's row through
 * the oracle, the execution's scope takes that row, and the script's
 * next `oh.variables.get` resolves with it. A higher scope of the same
 * name still answers first, a refused write is taken nowhere, and a
 * run dispatched without a scope writes all the same.
 */

import type {
  ScriptExecutionResult,
  ScriptHostRequest,
  ScriptHostResponse,
  ScriptVariableScope,
} from '@openheaders/core/scripts';
import type { MutationBatch, MutatorContext } from '@openheaders/core/sync';
import { initialHlc } from '@openheaders/core/sync';
import type { Vault } from '@openheaders/core/types';
import { VariableResolver } from '@openheaders/core/variables';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  apply: vi.fn(async (_batch: MutationBatch): Promise<unknown> => ({ ok: true, outcomes: [] })),
}));

vi.mock('@openheaders/oracle/entity/environment-store', () => ({
  getActiveEnvironmentId: () => null,
  getDefaultEnvironmentId: () => null,
  getEnvironments: () => [],
  getVault: () => ({ schemaVersion: 5, secrets: [] }),
  getWorkspaceVariables: () => ({
    schemaVersion: 5,
    variables: [{ uid: 'var00001', name: 'region', value: 'eu', type: 'secret' }],
  }),
}));
vi.mock('@openheaders/oracle/entity/oauth-token-store', () => ({ getTokenBundle: async () => null }));
vi.mock('@openheaders/oracle/entity/request-store', () => ({ getRequestCollections: () => [] }));
vi.mock('@openheaders/oracle/entity/rule-store', () => ({ getCollections: () => [] }));
vi.mock('@openheaders/oracle/entity/template-store', () => ({ getTemplateCollections: () => [] }));
vi.mock('@openheaders/oracle/entity/files-store', () => ({ listFiles: async () => [] }));
vi.mock('@openheaders/oracle/rule-engine/variables-resolver', () => ({ getLiveRegistrySnapshot: () => new Map() }));
vi.mock('@openheaders/oracle/sync/service/accessors', () => ({
  getActiveCacheForRegistration: () => null,
  getOracleForCurrentWorkspace: () => ({ apply: (batch: MutationBatch) => h.apply(batch) }),
  nextSwMutatorContext: (): MutatorContext => ({
    workspaceId: 'ws-1',
    hlc: initialHlc('sw-test', 0),
    surfaceId: 'sw-script-host',
    deviceId: 'sw-test',
  }),
}));
vi.mock('@/background/modules/observability-log', () => ({ recordLog: vi.fn() }));

import { scriptScopeOverResolver } from '@openheaders/oracle/live/request-exec/script-scope';
import { handleScriptHostRequest, runScript } from '@/background/modules/offscreen-host';

const vault: Vault = { schemaVersion: 5, secrets: [] };

/** The host calls the fake sandbox makes mid-run, in order, under the run's own id. */
let midRun: Array<(executionId: string) => ScriptHostRequest>;
let replies: ScriptHostResponse[];

const set =
  (name: string, value: string) =>
  (executionId: string): ScriptHostRequest => ({ executionId, rpcId: `set-${name}`, op: 'variables.set', name, value });
const get =
  (name: string) =>
  (executionId: string): ScriptHostRequest => ({ executionId, rpcId: `get-${name}`, op: 'variables.get', name });

const valuesOf = (answers: ScriptHostResponse[]): unknown[] =>
  answers.map((reply) => (reply.ok ? reply.value : reply.error));

/** The scope a send resolves with: the workspace's rows as the send read them, an environment above them. */
function sendScope(): ScriptVariableScope {
  const resolver = new VariableResolver();
  resolver.setWorkspaceVariables({
    schemaVersion: 5,
    variables: [{ uid: 'var00001', name: 'region', value: 'eu', type: 'secret' }],
  });
  resolver.setEnvironments([
    {
      schemaVersion: 5,
      uid: 'env00001',
      name: 'Staging',
      variables: [{ uid: 'var00002', name: 'HOST', value: 'staging.openheaders.io', type: 'default' }],
    },
  ]);
  resolver.setActiveEnvironmentId('env00001');
  return scriptScopeOverResolver(resolver, {}, vault);
}

const scriptInput = {
  kind: 'pre-request' as const,
  source: 'await oh.variables.set(...)',
  request: {
    method: 'GET' as const,
    url: 'https://api.openheaders.io/ping',
    headers: [],
    params: [],
    pathParams: [],
    body: { type: 'none' as const },
  },
};

beforeEach(() => {
  h.apply.mockClear();
  h.apply.mockResolvedValue({ ok: true, outcomes: [] });
  midRun = [];
  replies = [];
  vi.stubGlobal('chrome', {
    offscreen: {
      createDocument: vi.fn(async () => {}),
      closeDocument: vi.fn(async () => {}),
      hasDocument: vi.fn(async () => true),
    },
    runtime: {
      sendMessage: vi.fn(async (msg: { type: string; request: { executionId: string } }) => {
        if (msg.type !== 'script.execute') throw new Error(`unexpected message ${msg.type}`);
        for (const call of midRun) replies.push(await handleScriptHostRequest(call(msg.request.executionId)));
        const result: ScriptExecutionResult = {
          executionId: msg.request.executionId,
          succeeded: true,
          assertions: [],
          consoleLog: [],
          durationMs: 1,
        };
        return result;
      }),
    },
  });
});

describe("the worker's script host — a script reads its own write", () => {
  it('a set then a get of a new name answers the value just written', async () => {
    midRun = [get('e2e_script_var'), set('e2e_script_var', 'set-by-script'), get('e2e_script_var')];
    await runScript({ ...scriptInput, scope: sendScope() });
    expect(valuesOf(replies)).toEqual([null, null, 'set-by-script']);
    expect(h.apply).toHaveBeenCalledOnce();
  });

  it("an existing row is written under its own uid and type, and the scope's next read carries the new value", async () => {
    midRun = [get('region'), set('region', 'us'), get('region'), get('workspace.region')];
    await runScript({ ...scriptInput, scope: sendScope() });
    expect(valuesOf(replies)).toEqual(['eu', null, 'us', 'us']);
    const written = JSON.stringify(h.apply.mock.calls[0][0]);
    expect(written).toContain('var00001');
    expect(written).toContain('"type":"secret"');
  });

  it("an environment's variable of the written name still answers first", async () => {
    midRun = [set('HOST', 'written.openheaders.io'), get('HOST'), get('workspace.HOST')];
    await runScript({ ...scriptInput, scope: sendScope() });
    expect(valuesOf(replies)).toEqual([null, 'staging.openheaders.io', 'written.openheaders.io']);
  });

  it('a later script of the same send reads what the earlier one wrote', async () => {
    const scope = sendScope();
    midRun = [set('token', 'from-pre-request')];
    await runScript({ ...scriptInput, scope });
    midRun = [get('token')];
    replies = [];
    await runScript({ ...scriptInput, kind: 'post-response', scope });
    expect(valuesOf(replies)).toEqual(['from-pre-request']);
  });

  it('a refused write is taken nowhere: the next read answers what it did before', async () => {
    h.apply.mockResolvedValue({ ok: false, failure: { status: 'rejected', detail: 'read-only workspace' } });
    midRun = [set('region', 'us'), get('region')];
    await runScript({ ...scriptInput, scope: sendScope() });
    expect(replies[0]).toMatchObject({ ok: false });
    expect(valuesOf(replies)[1]).toBe('eu');
  });

  it('a run dispatched without a scope writes all the same', async () => {
    midRun = [set('token', 'x')];
    await runScript(scriptInput);
    expect(replies).toMatchObject([{ ok: true, value: null }]);
    expect(h.apply).toHaveBeenCalledOnce();
  });
});
