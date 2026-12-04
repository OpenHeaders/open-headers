/**
 * Chain-context host-RPC gate — a script running for a workflow step
 * (`hostContext: 'chain'`) gets a READ-ONLY `oh.*` surface: the host
 * refuses `sendRequest` + `variables.set` while that execution is in
 * flight, and the gate is scoped to the execution id (interactive runs
 * are untouched). The read ops answer off the execution's variable
 * scope when the run carries one, else off the active workspace's
 * mirrors. Once the run settles its id is answered nothing, and neither
 * is an id the host never started.
 */

import type {
  ScriptExecutionResult,
  ScriptHostRequest,
  ScriptHostResponse,
  ScriptVariableScope,
} from '@openheaders/core/scripts';
import { EXECUTION_ENDED_MESSAGE } from '@openheaders/core/scripts/execution-ledger';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@openheaders/oracle/entity/environment-store', () => ({
  getActiveEnvironmentId: () => null,
  getDefaultEnvironmentId: () => null,
  getEnvironments: () => [],
  getVault: () => ({ schemaVersion: 5, secrets: [] }),
  getWorkspaceVariables: () => ({ schemaVersion: 5, variables: [] }),
}));
vi.mock('@openheaders/oracle/entity/oauth-token-store', () => ({
  getTokenBundle: async () => null,
}));
vi.mock('@openheaders/oracle/entity/request-store', () => ({
  getRequestCollections: () => [],
}));
vi.mock('@openheaders/oracle/entity/rule-store', () => ({
  getCollections: () => [],
}));
vi.mock('@openheaders/oracle/entity/template-store', () => ({
  getTemplateCollections: () => [],
}));
vi.mock('@openheaders/oracle/entity/files-store', () => ({
  listFiles: async () => [],
}));
vi.mock('@openheaders/oracle/rule-engine/variables-resolver', () => ({
  getLiveRegistrySnapshot: () => new Map(),
}));
vi.mock('@openheaders/oracle/sync/service', () => ({
  getActiveCacheForRegistration: () => null,
  getOracleForCurrentWorkspace: () => null,
  nextSwMutatorContext: () => null,
}));
vi.mock('@/background/modules/observability-log', () => ({
  recordLog: vi.fn(),
}));

import { handleScriptHostRequest, runScript } from '@/background/modules/offscreen-host';

/** Replies collected by the fake sandbox while its script is running. */
let midRunReplies: ScriptHostResponse[];

/** What the host threw under a call the fake sandbox fired mid-run, in place of a reply. */
let midRunAccidents: unknown[];

/** Execution id the last script.execute ran under. */
let lastExecutionId: string;

/** Host ops the fake sandbox fires mid-run, echoing the execution id. */
let midRunOps: Array<ScriptHostRequest['op']>;

function hostRequest(executionId: string, op: ScriptHostRequest['op']): ScriptHostRequest {
  switch (op) {
    case 'sendRequest':
      return {
        executionId,
        rpcId: 'rpc-1',
        op,
        request: {
          method: 'GET',
          url: 'https://api.openheaders.io/x',
          headers: [],
          params: [],
          pathParams: [],
          body: { type: 'none' },
        },
      };
    case 'variables.set':
      return { executionId, rpcId: 'rpc-2', op, name: 'X', value: '1' };
    case 'variables.get':
      return { executionId, rpcId: 'rpc-3', op, name: 'X' };
    case 'vault.get':
      return { executionId, rpcId: 'rpc-4', op, ref: 'X' };
    case 'session.send':
      return { executionId, rpcId: 'rpc-5', op, sessionId: 'send-1', messageText: 'x' };
    case 'session.publish':
      return { executionId, rpcId: 'rpc-6', op, sessionId: 'send-1', message: { topic: 'probe/echo', payload: 'x' } };
  }
}

beforeEach(() => {
  midRunReplies = [];
  midRunAccidents = [];
  midRunOps = [];
  vi.stubGlobal('chrome', {
    offscreen: {
      createDocument: vi.fn(async () => {}),
      closeDocument: vi.fn(async () => {}),
      hasDocument: vi.fn(async () => true),
    },
    runtime: {
      // Fake sandbox: on script.execute, fire the configured host RPCs
      // with the request's own execution id (exactly what the real
      // sandbox does mid-script), then reply with a success result.
      sendMessage: vi.fn(async (msg: { type: string; request: { executionId: string } }) => {
        if (msg.type !== 'script.execute') throw new Error(`unexpected message ${msg.type}`);
        lastExecutionId = msg.request.executionId;
        for (const op of midRunOps) {
          try {
            midRunReplies.push(await handleScriptHostRequest(hostRequest(msg.request.executionId, op)));
          } catch (accident) {
            midRunAccidents.push(accident);
          }
        }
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

const scriptInput = {
  kind: 'pre-request' as const,
  source: 'oh.sendRequest(...)',
  request: {
    method: 'GET' as const,
    url: 'https://api.openheaders.io/ping',
    headers: [],
    params: [],
    pathParams: [],
    body: { type: 'none' as const },
  },
};

describe('chain-context host-RPC gate', () => {
  it('refuses sendRequest + variables.set for a chain execution', async () => {
    midRunOps = ['sendRequest', 'variables.set'];
    await runScript({ ...scriptInput, hostContext: 'chain' });
    expect(midRunReplies).toHaveLength(2);
    for (const reply of midRunReplies) {
      expect(reply.ok).toBe(false);
      if (!reply.ok) expect(reply.error).toMatch(/not available in workflow runs/);
    }
  });

  it('still serves read ops (variables.get / vault.get) to a chain execution', async () => {
    midRunOps = ['variables.get', 'vault.get'];
    await runScript({ ...scriptInput, hostContext: 'chain' });
    expect(midRunReplies).toHaveLength(2);
    // Unknown names resolve to null — the point is the gate lets the
    // read op through to the resolver instead of refusing it.
    for (const reply of midRunReplies) {
      expect(reply.ok).toBe(true);
      if (reply.ok) expect(reply.value).toBeNull();
    }
  });

  it('does not gate interactive executions', async () => {
    midRunOps = ['sendRequest'];
    await runScript(scriptInput);
    // The gate refused nothing: the call went on to the servicing, which
    // has no executor wired in this harness — an accident inside the
    // host, thrown and not answered.
    expect(midRunReplies).toEqual([]);
    expect(midRunAccidents).toHaveLength(1);
    expect(String(midRunAccidents[0])).toMatch(/request executor not wired/);
  });

  it("serves the read ops off the run's variable scope while it is in flight, and forgets it after", async () => {
    midRunOps = ['variables.get', 'vault.get'];
    const scope: ScriptVariableScope = {
      readVariable: async (reference) =>
        reference === 'X' ? 'scoped-x' : reference === 'vault.X' ? 'scoped-vault' : null,
      takeWorkspaceVariable: () => {},
    };
    await runScript({ ...scriptInput, hostContext: 'chain', scope });
    expect(midRunReplies.map((reply) => (reply.ok ? reply.value : reply.error))).toEqual(['scoped-x', 'scoped-vault']);
    const after = await handleScriptHostRequest(hostRequest(lastExecutionId, 'variables.get'));
    expect(after).toMatchObject({ ok: false, error: EXECUTION_ENDED_MESSAGE });
  });

  it('answers nothing under the execution id once the chain run settled', async () => {
    midRunOps = [];
    await runScript({ ...scriptInput, hostContext: 'chain' });
    // A call made after the run is not served outside the run's tier:
    // the same id that was read-only mid-run is answered nothing at all.
    for (const op of ['sendRequest', 'variables.set', 'vault.get'] as const) {
      const reply = await handleScriptHostRequest(hostRequest(lastExecutionId, op));
      expect(reply).toMatchObject({ ok: false, error: EXECUTION_ENDED_MESSAGE });
    }
  });

  it('answers nothing under an id this host never started', async () => {
    const reply = await handleScriptHostRequest(hostRequest('forged-by-sibling', 'vault.get'));
    expect(reply).toMatchObject({ ok: false, error: EXECUTION_ENDED_MESSAGE });
  });
});
