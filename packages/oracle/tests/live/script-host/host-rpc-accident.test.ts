/**
 * The `oh.*` servicing tells a refusal it means from an accident inside
 * the host. A refusal it means — an empty name, a workspace with no
 * sync service, a write the sync plane rejected, a send the host's
 * pipeline did not run — is answered in its own words. Whatever else is
 * thrown under a call — by the execution's scope, the token store, the
 * apply path, the seam's Send, a session's write — is let through as it
 * was thrown, the very value: what a script reads of it is the caller's
 * rule (the core's broker words a throw, a host whose scripts run in
 * rooms lets none of it cross).
 */

import type { ScriptHostRequest, ScriptHostResponse, ScriptVariableScope } from '@openheaders/core/scripts';
import type { MutationBatch, MutatorContext } from '@openheaders/core/sync';
import { initialHlc } from '@openheaders/core/sync';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  sync: { there: true },
  tokenBundle: vi.fn(async (..._args: unknown[]): Promise<unknown> => null),
  apply: vi.fn(async (_request: { batch: MutationBatch }): Promise<unknown> => ({ ok: true })),
  sessionSend: vi.fn(async (..._args: unknown[]): Promise<unknown> => ({ success: true })),
}));

vi.mock('@openheaders/oracle/sync', () => ({
  makeOracleInverseAccess: () => ({}),
  rememberPriorForMutation: () => {},
}));
vi.mock('@openheaders/oracle/sync/service', () => ({
  applySyncRequest: (request: { batch: MutationBatch }) => h.apply(request),
  getOracleForWorkspace: () => null,
  nextSwMutatorContext: (): MutatorContext | null =>
    h.sync.there
      ? {
          workspaceId: 'ws-1',
          hlc: initialHlc('script-host-test', 0),
          surfaceId: 'script-host',
          deviceId: 'script-host-test',
        }
      : null,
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
  getRefreshConfig: async () => null,
}));
vi.mock('@openheaders/oracle/entity/request-store', () => ({ getRequestCollections: () => [] }));
vi.mock('@openheaders/oracle/entity/rule-store', () => ({ getCollections: () => [] }));
vi.mock('@openheaders/oracle/entity/template-store', () => ({ getTemplateCollections: () => [] }));
vi.mock('@openheaders/oracle/entity/files-store', () => ({ listFiles: async () => [] }));
vi.mock('@openheaders/oracle/rule-engine/variables-resolver', () => ({ getLiveRegistrySnapshot: () => new Map() }));
vi.mock('@openheaders/oracle/live/ws-exec/session-plane', () => ({
  sendActiveWsSessionMessage: (...args: unknown[]) => h.sessionSend(...args),
}));

import {
  createScriptHostRequestHandler,
  type ScriptHostSeam,
  type ScriptHostSendResult,
} from '../../../src/live/script-host/host-rpc';

const envelope = { executionId: 'e1', rpcId: 'r1' };

const snapshot = {
  method: 'GET' as const,
  url: 'https://api.openheaders.io/v1/items',
  headers: [],
  params: [],
  pathParams: [],
  body: { type: 'none' as const },
};

/** What a store that broke under a call throws: nothing a script may read. */
const ACCIDENT = new Error('SQLITE_BUSY: /var/lib/openheaders/oracle.db is locked');

/** A scope that reads nothing and takes any row. */
const quietScope: ScriptVariableScope = { readVariable: async () => null, takeWorkspaceVariable: () => {} };

function seamWhoseSend(sendRequest: () => Promise<ScriptHostSendResult>): ScriptHostSeam {
  return {
    refreshTransport: {
      send: async () => ({
        status: 0,
        statusText: '',
        url: '',
        headers: [],
        body: '',
        bodyTruncated: false,
        bodyBytes: 0,
      }),
    },
    sendRequest,
  };
}

/** The servicing over a seam whose Send was not asked for by the case. */
function servicing(seam: ScriptHostSeam = seamWhoseSend(async () => ({ success: false, error: 'not under test' }))) {
  return createScriptHostRequestHandler(seam);
}

beforeEach(() => {
  h.sync.there = true;
  h.tokenBundle.mockReset();
  h.tokenBundle.mockResolvedValue(null);
  h.apply.mockReset();
  h.apply.mockResolvedValue({ ok: true });
  h.sessionSend.mockReset();
  h.sessionSend.mockResolvedValue({ success: true });
});

describe('the servicing — an accident inside the host', () => {
  const accidents: Array<[string, () => Promise<ScriptHostResponse>]> = [
    [
      "a read whose scope's resolution throws",
      () =>
        servicing()(
          { ...envelope, op: 'variables.get', name: 'region' },
          { ...quietScope, readVariable: () => Promise.reject(ACCIDENT) },
        ),
    ],
    [
      'a vault read whose token store throws',
      () => {
        h.tokenBundle.mockRejectedValue(ACCIDENT);
        return servicing()({ ...envelope, op: 'vault.get', ref: 'github-oauth' }, quietScope);
      },
    ],
    [
      'a write whose apply path throws',
      () => {
        h.apply.mockRejectedValue(ACCIDENT);
        return servicing()({ ...envelope, op: 'variables.set', name: 'token', value: 'x' }, quietScope);
      },
    ],
    [
      'a write whose scope cannot take the row it wrote',
      () =>
        servicing()(
          { ...envelope, op: 'variables.set', name: 'token', value: 'x' },
          {
            ...quietScope,
            takeWorkspaceVariable: () => {
              throw ACCIDENT;
            },
          },
        ),
    ],
    [
      'a send whose pipeline throws',
      () =>
        servicing(seamWhoseSend(() => Promise.reject(ACCIDENT)))({ ...envelope, op: 'sendRequest', request: snapshot }),
    ],
    [
      'a write into a session whose plane throws',
      () => {
        h.sessionSend.mockRejectedValue(ACCIDENT);
        return servicing()({ ...envelope, op: 'session.send', sessionId: 'send-1', messageText: 'pong' });
      },
    ],
  ];

  it.each(accidents)('lets %s through as it was thrown, and answers nothing', async (_what, call) => {
    await expect(call()).rejects.toBe(ACCIDENT);
  });

  it('lets a thrown value that is no error through as it is', async () => {
    const call = servicing()(
      { ...envelope, op: 'variables.get', name: 'region' },
      { ...quietScope, readVariable: () => Promise.reject('the store is locked') },
    );
    await expect(call).rejects.toBe('the store is locked');
  });
});

describe('the servicing — a refusal it means', () => {
  const refused = (request: ScriptHostRequest, seam?: ScriptHostSeam) => servicing(seam)(request, quietScope);

  it('answers an empty name in its own words, and writes nothing', async () => {
    await expect(refused({ ...envelope, op: 'variables.set', name: ' \t', value: 'x' })).resolves.toEqual({
      ...envelope,
      ok: false,
      error: 'oh.variables.set: empty variable name',
    });
    expect(h.apply).not.toHaveBeenCalled();
  });

  it('answers a workspace with no sync service in its own words, and writes nothing', async () => {
    h.sync.there = false;
    await expect(refused({ ...envelope, op: 'variables.set', name: 'token', value: 'x' })).resolves.toEqual({
      ...envelope,
      ok: false,
      error: 'oh.variables.set: sync service not initialized',
    });
    expect(h.apply).not.toHaveBeenCalled();
  });

  it("answers a write the sync plane rejected with the plane's status and detail", async () => {
    h.apply.mockResolvedValue({ ok: false, failure: { status: 'rejected', detail: 'read-only workspace' } });
    await expect(refused({ ...envelope, op: 'variables.set', name: 'token', value: 'x' })).resolves.toEqual({
      ...envelope,
      ok: false,
      error: 'oh.variables.set: apply rejected (rejected — read-only workspace)',
    });
  });

  it("answers a send the host's pipeline did not run in the pipeline's words, or in its own when there are none", async () => {
    const worded = seamWhoseSend(async () => ({ success: false, error: 'No active workspace' }));
    await expect(refused({ ...envelope, op: 'sendRequest', request: snapshot }, worded)).resolves.toEqual({
      ...envelope,
      ok: false,
      error: 'No active workspace',
    });
    const wordless = seamWhoseSend(async () => ({ success: false }));
    await expect(refused({ ...envelope, op: 'sendRequest', request: snapshot }, wordless)).resolves.toEqual({
      ...envelope,
      ok: false,
      error: 'oh.sendRequest failed',
    });
  });
});
