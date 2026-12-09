/**
 * A script's own send that this host's egress rule refused, over the
 * REAL composition (the `oh.*` servicing, the door a script asks
 * through, the shared Send route, the executor), with only the
 * entity-store leaves and the transport held by the suite. The rule's
 * refusal is a send the host means not to run: the script reads the
 * rule's own sentence as its call's failure. A wire that merely failed
 * stays the status-0 answer it always was.
 */

import type { ScriptHostRequest } from '@openheaders/core/scripts';
import type { TransportRequest, TransportResponse } from '@openheaders/oracle/live/request-exec/transport';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  transportSend: vi.fn(async (_request: TransportRequest): Promise<TransportResponse> => {
    throw new Error('the case sets what the transport does');
  }),
}));

vi.mock('@openheaders/oracle/entity/environment-store', () => ({
  getActiveEnvironmentId: () => null,
  getDefaultEnvironmentId: () => null,
  getActiveEnvironmentIdForWorkspace: async () => null,
  getDefaultEnvironmentIdForWorkspace: async () => null,
  getEnvironments: () => [],
  getEnvironmentsForWorkspace: () => [],
  getVault: () => ({ schemaVersion: 5, secrets: [] }),
  getVaultForWorkspace: () => ({ schemaVersion: 5, secrets: [] }),
  getWorkspaceVariables: () => ({ schemaVersion: 5, variables: [] }),
  getWorkspaceVariablesForWorkspace: () => ({ schemaVersion: 5, variables: [] }),
}));
vi.mock('@openheaders/oracle/entity/request-store', () => ({
  getRequest: () => null,
  getRequestInWorkspace: () => null,
  getRequestCollections: () => [],
  getRequestCollectionsForWorkspace: () => [],
  getRequestFolders: () => [],
  getRequestFoldersForWorkspace: () => [],
}));
vi.mock('@openheaders/oracle/entity/rule-store', () => ({
  getCollections: () => [],
  getCollectionsForWorkspace: () => [],
}));
vi.mock('@openheaders/oracle/entity/template-store', () => ({
  getTemplateCollections: () => [],
  getTemplateCollectionsForWorkspace: () => [],
}));
vi.mock('@openheaders/oracle/entity/files-store', () => ({
  getFileBlob: async () => null,
  listFiles: async () => [],
}));
vi.mock('@openheaders/oracle/rule-engine/variables-resolver', () => ({
  getLiveRegistrySnapshot: () => new Map(),
  getLiveRegistrySnapshotForWorkspace: () => new Map(),
}));
vi.mock('@openheaders/oracle/entity/oauth-token-store', () => ({
  getTokenBundle: async () => null,
  getRefreshConfig: async () => null,
  putTokenBundle: async () => {},
}));
vi.mock('@openheaders/oracle/entity/totp-cooldown-store', () => ({
  checkCooldown: () => ({ inCooldown: false }),
  recordUsage: () => {},
}));
vi.mock('@openheaders/oracle/workspace/extension-workspace-store', () => ({
  getActiveWorkspaceId: () => 'ws-active',
  peekActiveWorkspaceId: () => 'ws-active',
}));
vi.mock('@openheaders/oracle/sync', () => ({
  makeOracleInverseAccess: () => ({}),
  rememberPriorForMutation: () => {},
}));
vi.mock('@openheaders/oracle/sync/service', () => ({
  applySyncRequest: async () => ({ ok: true }),
  getOracleForWorkspace: () => null,
  nextSwMutatorContext: () => null,
}));
vi.mock('@openheaders/oracle/sync/client/delegated-wire-client', () => ({
  delegatedWireFor: () => {
    throw new Error("a script's send names no place");
  },
}));
vi.mock('../../../src/live/node-request-transport', () => ({
  createNodeRequestTransport: () => ({ send: (request: TransportRequest) => h.transportSend(request) }),
}));

import { setHostStorage } from '@openheaders/core/storage';
import { __resetRateLimiterForTests } from '@openheaders/oracle/live/request-exec/rate-limiter';
import { runExecuteRequestThroughDoor } from '../../../src/daemon/execute-request-rpc';
import { handleScriptHostRequest } from '../../../src/daemon/script-host-rpc';
import { EgressRefusedError } from '../../../src/live/egress-rule/refusal';
import type { EgressRefusalKind } from '../../../src/live/egress-rule/rule';
import { classifiedWireError, WireExchangeError } from '../../../src/live/request-transport/classify-error';
import { createHostStorageFake } from '../_host-storage-fake';

const send: ScriptHostRequest = {
  op: 'sendRequest',
  executionId: 'e1',
  rpcId: 'r1',
  request: {
    method: 'GET',
    url: 'http://127.0.0.1:8137/healthz',
    headers: [],
    params: [],
    pathParams: [],
    body: { type: 'none' },
  },
};

/** The draft a script's send becomes, as the door's run takes it. */
const draft = {
  schemaVersion: 5,
  uid: 'script-draft',
  path: 'scripts/ad-hoc',
  name: 'script ad-hoc',
  method: 'GET',
  url: 'http://127.0.0.1:8137/healthz',
  headers: [],
  params: [],
  auth: { type: 'none' },
  body: { type: 'none' },
};

/** The transport, failing as the node transport fails a send whose raw
 *  failure was `raw`: the classified wire error of that hop. */
function failsWith(raw: unknown): void {
  h.transportSend.mockImplementation(async (request) => {
    throw classifiedWireError(request.url, raw, request);
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  __resetRateLimiterForTests();
  setHostStorage(createHostStorageFake());
});

describe("a script's own send the egress rule refused", () => {
  it.each([
    ['own-machine', '127.0.0.1', 'This server does not send to its own machine (127.0.0.1).'],
    [
      'metadata',
      '169.254.169.254',
      'This server does not send to a link-local or cloud metadata address (169.254.169.254).',
    ],
    [
      'private',
      '10.1.2.3',
      'This server does not send to the private address 10.1.2.3 — its administrator has not allowed it.',
    ],
  ] as const)('%s: the script reads the rule’s sentence as its call’s failure', async (kind, address, sentence) => {
    failsWith(new EgressRefusedError(kind, address));
    await expect(handleScriptHostRequest(send)).resolves.toEqual({
      executionId: 'e1',
      rpcId: 'r1',
      ok: false,
      error: sentence,
    });
    expect(h.transportSend).toHaveBeenCalledOnce();
  });

  it('a refusal the dial met inside the library, wrapped on its way out, reads the same', async () => {
    const kind: EgressRefusalKind = 'own-machine';
    failsWith(
      new TypeError('fetch failed', {
        cause: new Error('connect failed', { cause: new EgressRefusedError(kind, '::1') }),
      }),
    );
    await expect(handleScriptHostRequest(send)).resolves.toMatchObject({
      ok: false,
      error: 'This server does not send to its own machine (::1).',
    });
  });

  it('the run answers it as a send that was not run, in the rule’s sentence and with no snapshot', async () => {
    failsWith(new EgressRefusedError('own-machine', '127.0.0.1'));
    await expect(runExecuteRequestThroughDoor({ draft }, { asker: 'script' })).resolves.toEqual({
      success: false,
      error: 'This server does not send to its own machine (127.0.0.1).',
    });
  });

  it('a door that hands in a transport of its own is sent through it, and its refusal answered the same', async () => {
    const own = vi.fn(async (request: TransportRequest): Promise<TransportResponse> => {
      throw classifiedWireError(request.url, new EgressRefusedError('private', '10.1.2.3'), request);
    });
    await expect(
      runExecuteRequestThroughDoor({ draft }, { asker: 'script', ownTransport: { send: own } }),
    ).resolves.toEqual({
      success: false,
      error: 'This server does not send to the private address 10.1.2.3 — its administrator has not allowed it.',
    });
    expect(own).toHaveBeenCalledOnce();
    expect(h.transportSend).not.toHaveBeenCalled();
  });
});

describe("a script's own send whose wire merely failed, as before", () => {
  it('a refused connection answers status 0 and no words: no refusal, no throw', async () => {
    failsWith(
      Object.assign(new TypeError('fetch failed'), {
        cause: Object.assign(new Error('connect'), { code: 'ECONNREFUSED' }),
      }),
    );
    const reply = await handleScriptHostRequest(send);
    expect(reply).toMatchObject({ ok: true, value: { status: 0 } });
    expect(JSON.stringify(reply)).not.toContain('refused');
  });

  it('the run keeps the wire’s own words in its snapshot: the failure it noted is thrown on as it was', async () => {
    failsWith(
      Object.assign(new TypeError('fetch failed'), {
        cause: Object.assign(new Error('connect'), { code: 'ECONNREFUSED' }),
      }),
    );
    await expect(runExecuteRequestThroughDoor({ draft }, { asker: 'script' })).resolves.toMatchObject({
      success: true,
      snapshot: { status: 0, error: 'Connection refused by 127.0.0.1.' },
    });
  });

  it('a transport’s own failure that is no classified wire error answers status 0 too', async () => {
    h.transportSend.mockRejectedValue(new Error('the socket hung up'));
    await expect(handleScriptHostRequest(send)).resolves.toMatchObject({ ok: true, value: { status: 0 } });
  });

  it('a send that ran answers its response through the door’s transport', async () => {
    h.transportSend.mockResolvedValue({
      status: 200,
      statusText: 'OK',
      url: 'http://127.0.0.1:8137/healthz',
      headers: [],
      body: '{"ok":true}',
      bodyTruncated: false,
      bodyBytes: 11,
    });
    await expect(handleScriptHostRequest(send)).resolves.toMatchObject({
      ok: true,
      value: { status: 200, body: '{"ok":true}' },
    });
  });
});

describe('the classified wire error', () => {
  const request: TransportRequest = {
    method: 'GET',
    url: 'http://127.0.0.1:8137/healthz',
    headers: [],
    body: { kind: 'none' },
    redirect: 'follow',
    credentials: 'omit',
    maxBodyBytes: 1024,
  };

  it('carries the refusal that failed its exchange, wherever it sat on the cause chain', () => {
    const refusal = new EgressRefusedError('metadata', '169.254.169.254');
    const direct = classifiedWireError(request.url, refusal, request);
    const wrapped = classifiedWireError(request.url, new TypeError('fetch failed', { cause: refusal }), request);
    expect(direct).toBeInstanceOf(WireExchangeError);
    expect(direct.egressRefusal).toBe(refusal);
    expect(wrapped.egressRefusal).toBe(refusal);
    expect(direct.message).toBe(refusal.message);
  });

  it('carries none for any other failure', () => {
    const failure = classifiedWireError(
      request.url,
      Object.assign(new Error('connect'), { code: 'ECONNREFUSED' }),
      request,
    );
    expect(failure.egressRefusal).toBeUndefined();
  });
});
