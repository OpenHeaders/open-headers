/**
 * The worker's script host tells a refusal it means from an accident
 * inside it. A refusal it means — an empty name, no sync service, a
 * write the oracle rejected — is answered in its own words. Whatever
 * else is thrown under a call — by the execution's scope, the token
 * store, the oracle, an executor that is not wired — is let through as
 * it was thrown, the very value: what a script reads of it is the rule
 * of the door the call came through.
 */

import type {
  ScriptExecutionResult,
  ScriptHostRequest,
  ScriptHostResponse,
  ScriptVariableScope,
} from '@openheaders/core/scripts';
import type { MutationBatch, MutatorContext } from '@openheaders/core/sync';
import { initialHlc } from '@openheaders/core/sync';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  sync: { there: true },
  apply: vi.fn(async (_batch: MutationBatch): Promise<unknown> => ({ ok: true, outcomes: [] })),
  tokenBundle: vi.fn(async (..._args: unknown[]): Promise<unknown> => null),
}));

vi.mock('@openheaders/oracle/entity/environment-store', () => ({
  getActiveEnvironmentId: () => null,
  getDefaultEnvironmentId: () => null,
  getEnvironments: () => [],
  getVault: () => ({ schemaVersion: 5, secrets: [] }),
  getWorkspaceVariables: () => ({ schemaVersion: 5, variables: [] }),
}));
vi.mock('@openheaders/oracle/entity/oauth-token-store', () => ({
  getTokenBundle: (...args: unknown[]) => h.tokenBundle(...args),
}));
vi.mock('@openheaders/oracle/entity/request-store', () => ({ getRequestCollections: () => [] }));
vi.mock('@openheaders/oracle/entity/rule-store', () => ({ getCollections: () => [] }));
vi.mock('@openheaders/oracle/entity/template-store', () => ({ getTemplateCollections: () => [] }));
vi.mock('@openheaders/oracle/entity/files-store', () => ({ listFiles: async () => [] }));
vi.mock('@openheaders/oracle/rule-engine/variables-resolver', () => ({ getLiveRegistrySnapshot: () => new Map() }));
vi.mock('@openheaders/oracle/sync/service/accessors', () => ({
  getActiveCacheForRegistration: () => null,
  getOracleForCurrentWorkspace: () => (h.sync.there ? { apply: (batch: MutationBatch) => h.apply(batch) } : null),
  nextSwMutatorContext: (): MutatorContext | null =>
    h.sync.there
      ? { workspaceId: 'ws-1', hlc: initialHlc('sw-test', 0), surfaceId: 'sw-script-host', deviceId: 'sw-test' }
      : null,
}));
vi.mock('@/background/modules/observability-log', () => ({ recordLog: vi.fn() }));

import { handleScriptHostRequest, runScript } from '@/background/modules/offscreen-host';

/** What a store that broke under a call throws: nothing a script may read. */
const ACCIDENT = new Error('the workspace database connection is closing');

/** A scope that reads nothing and takes any row. */
const quietScope: ScriptVariableScope = { readVariable: async () => null, takeWorkspaceVariable: () => {} };

type Call = (executionId: string) => ScriptHostRequest;

/** What the host made of the call the fake sandbox fired mid-run: its reply, or what it threw. */
type Came = { reply: ScriptHostResponse } | { thrown: unknown };

let midRun: Call;
let came: Came | undefined;

const set =
  (name: string): Call =>
  (executionId) => ({ executionId, rpcId: 'rpc-1', op: 'variables.set', name, value: 'x' });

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

/** Runs a script whose one call is `call`, under `scope`, and answers what the host made of that call. */
async function madeOf(call: Call, scope: ScriptVariableScope = quietScope): Promise<Came> {
  midRun = call;
  came = undefined;
  await runScript({ ...scriptInput, scope });
  if (came === undefined) throw new Error('the fake sandbox made no call');
  return came;
}

beforeEach(() => {
  h.sync.there = true;
  h.apply.mockReset();
  h.apply.mockResolvedValue({ ok: true, outcomes: [] });
  h.tokenBundle.mockReset();
  h.tokenBundle.mockResolvedValue(null);
  vi.stubGlobal('chrome', {
    offscreen: {
      createDocument: vi.fn(async () => {}),
      closeDocument: vi.fn(async () => {}),
      hasDocument: vi.fn(async () => true),
    },
    runtime: {
      // The fake sandbox makes its one call mid-run, under the run's own id.
      sendMessage: vi.fn(async (msg: { type: string; request: { executionId: string } }) => {
        if (msg.type !== 'script.execute') throw new Error(`unexpected message ${msg.type}`);
        try {
          came = { reply: await handleScriptHostRequest(midRun(msg.request.executionId)) };
        } catch (thrown) {
          came = { thrown };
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

describe("the worker's script host — a refusal it means", () => {
  it('answers an empty name in its own words, and writes nothing', async () => {
    expect(await madeOf(set(' \t'))).toMatchObject({
      reply: { ok: false, error: 'oh.variables.set: empty variable name' },
    });
    expect(h.apply).not.toHaveBeenCalled();
  });

  it('answers a workspace with no sync service in its own words, and writes nothing', async () => {
    h.sync.there = false;
    expect(await madeOf(set('token'))).toMatchObject({
      reply: { ok: false, error: 'oh.variables.set: sync service not initialized' },
    });
    expect(h.apply).not.toHaveBeenCalled();
  });

  it("answers a write the oracle rejected with the oracle's status and detail", async () => {
    h.apply.mockResolvedValue({ ok: false, failure: { status: 'rejected', detail: 'read-only workspace' } });
    expect(await madeOf(set('token'))).toMatchObject({
      reply: { ok: false, error: 'oh.variables.set: oracle rejected batch (rejected — read-only workspace)' },
    });
  });
});

describe("the worker's script host — an accident inside the host", () => {
  const accidents: Array<[string, () => Promise<Came>]> = [
    [
      "a read whose scope's resolution throws",
      () =>
        madeOf((executionId) => ({ executionId, rpcId: 'rpc-1', op: 'variables.get', name: 'region' }), {
          ...quietScope,
          readVariable: () => Promise.reject(ACCIDENT),
        }),
    ],
    [
      'a vault read whose token store throws',
      () => {
        h.tokenBundle.mockRejectedValue(ACCIDENT);
        return madeOf((executionId) => ({ executionId, rpcId: 'rpc-1', op: 'vault.get', ref: 'github-oauth' }));
      },
    ],
    [
      'a write whose oracle throws',
      () => {
        h.apply.mockRejectedValue(ACCIDENT);
        return madeOf(set('token'));
      },
    ],
    [
      'a write whose scope cannot take the row it wrote',
      () =>
        madeOf(set('token'), {
          ...quietScope,
          takeWorkspaceVariable: () => {
            throw ACCIDENT;
          },
        }),
    ],
  ];

  it.each(accidents)('lets %s through as it was thrown, and answers nothing', async (_what, call) => {
    expect(await call()).toEqual({ thrown: ACCIDENT });
  });

  it('lets a send with no executor wired through as an accident, and answers nothing', async () => {
    const made = await madeOf((executionId) => ({
      executionId,
      rpcId: 'rpc-1',
      op: 'sendRequest',
      request: scriptInput.request,
    }));
    expect(made).toEqual({ thrown: expect.any(Error) });
    expect(String('thrown' in made ? made.thrown : '')).toMatch(/request executor not wired/);
  });
});
