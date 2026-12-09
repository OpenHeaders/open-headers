/**
 * A script's own send on a node host, over the REAL composition: the
 * `oh.*` servicing, the door a script asks through and the shared Send
 * route, with only the entity-store leaves and the transport held by the
 * suite. A send that ran answers its response; a send that failed
 * unexpectedly under the route is let through as the very value thrown,
 * so the caller words it — a broker writes its message into a refusal, a
 * host whose scripts run in rooms notes it in its log and lets none of
 * its words cross. It is never answered as a refusal in the failure's
 * own words.
 */

import type { ScriptHostRequest } from '@openheaders/core/scripts';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  requestCollections: vi.fn((): unknown[] => []),
  transportSend: vi.fn(async (_request: unknown): Promise<unknown> => null),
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
  getRequestCollections: () => h.requestCollections(),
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
  createNodeRequestTransport: () => ({ send: (request: unknown) => h.transportSend(request) }),
}));

import { setHostStorage } from '@openheaders/core/storage';
import { __resetRateLimiterForTests } from '@openheaders/oracle/live/request-exec/rate-limiter';
import { handleScriptHostRequest } from '../../../src/daemon/script-host-rpc';
import { createHostStorageFake } from '../_host-storage-fake';

/** What a store that broke under a send throws: nothing a script may read. */
const ACCIDENT = new Error('SQLITE_BUSY: /var/lib/openheaders/oracle.db is locked');

const send: ScriptHostRequest = {
  op: 'sendRequest',
  executionId: 'e1',
  rpcId: 'r1',
  request: {
    method: 'GET',
    url: 'https://api.openheaders.io/ping',
    headers: [],
    params: [],
    pathParams: [],
    body: { type: 'none' },
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  __resetRateLimiterForTests();
  setHostStorage(createHostStorageFake());
  h.requestCollections.mockReturnValue([]);
  h.transportSend.mockResolvedValue({
    status: 200,
    statusText: 'OK',
    url: 'https://api.openheaders.io/ping',
    headers: [],
    body: '{"ok":true}',
    bodyTruncated: false,
    bodyBytes: 11,
  });
});

describe("a script's own send on a node host, over the real Send route", () => {
  it('answers the response of a send that ran', async () => {
    await expect(handleScriptHostRequest(send)).resolves.toMatchObject({
      ok: true,
      value: { status: 200, body: '{"ok":true}' },
    });
    expect(h.transportSend).toHaveBeenCalledOnce();
  });

  it('lets a send that failed unexpectedly under the route through as it was thrown, and answers no refusal', async () => {
    h.requestCollections.mockImplementation(() => {
      throw ACCIDENT;
    });
    await expect(handleScriptHostRequest(send)).rejects.toBe(ACCIDENT);
    expect(h.transportSend).not.toHaveBeenCalled();
  });
});
