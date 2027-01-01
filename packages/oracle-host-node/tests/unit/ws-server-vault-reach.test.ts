/**
 * The vault's reach at a hub, over real loopback sockets.
 *
 * Every peer here sits on the hub's own device, so the device's half of
 * the reach holds for all of them; what differs is the person. An
 * editor writes a vault secret to the hub. The catch-up, the live
 * fan-out and the vault's own read channel then hand its plaintext to
 * who holds the workspace's vault — the editor — and never to a viewer,
 * who reads the workspace and is still caught up on everything else.
 */

import { createServer } from 'node:net';
import {
  clearIdentitySnapshot,
  createDaemonUser,
  ensureSyntheticIdentity,
  grantWorkspaceRole,
  mintDaemonAuthToken,
  refreshIdentitySnapshotFromHostStorage,
  resetAuditSink,
  setAuditSink,
} from '@openheaders/core/identity';
import { setHostLogger } from '@openheaders/core/logger';
import {
  PROTOCOL_VERSION,
  SYNC_HELLO_TYPE,
  SYNC_MUTATION_BATCH_TYPE,
  SYNC_MUTATION_TYPE,
  SYNC_STATE_VECTOR_TYPE,
  SYNC_SYNCED_TYPE,
  SYNC_WELCOME_TYPE,
} from '@openheaders/core/protocol';
import { setHostStorage } from '@openheaders/core/storage';
import {
  type MutationBatch,
  type MutationEnvelope,
  type MutatorContext,
  setVaultSecret,
  VAULT_ENTITY_TYPE,
} from '@openheaders/core/sync';
import { seedRule } from '@openheaders/core/sync-builders/projections/rule-projection';
import type { DaemonUserRecord, Rule } from '@openheaders/core/types';
import { __resetMutationStreamBridgeForTests } from '@openheaders/oracle/sync';
import { __initSyncServiceForTests, dispose as disposeSyncService } from '@openheaders/oracle/sync/service';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { forwardMutationToWsPeers, setMutationForwarderWsServer } from '../../src/daemon/mutation-forwarder';
import { type OracleWsServer, startOracleWsServer } from '../../src/host-runtime/ws-server';
import { createHostStorageFake } from './_host-storage-fake';

const IDENTITY = { role: 'desktop' as const, nodeId: 'host-node-1', agent: '@openheaders/desktop@test' };
const WS_ID = 'ws-vault-reach';
const SECRET_PLAINTEXT = 'plaintext-of-the-vault-secret';
const RULE_UID = 'rule0001';

let server: OracleWsServer | null = null;
const clients: WebSocket[] = [];
let daemonOrgId = '';

async function freePort(): Promise<number> {
  return new Promise<number>((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const addr = probe.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      probe.close(() => resolve(port));
    });
  });
}

async function addUserWithGrant(name: string, role: 'editor' | 'viewer'): Promise<DaemonUserRecord> {
  const created = await createDaemonUser({ displayName: name });
  if (!created.ok) throw new Error('directory create failed');
  await grantWorkspaceRole({ principalId: created.record.principal.id, workspaceId: WS_ID, role });
  return created.record;
}

async function connectAs(port: number, record: DaemonUserRecord, nodeId: string): Promise<WebSocket> {
  const bound = await mintDaemonAuthToken({ label: `${record.user.displayName} device`, userId: record.user.id });
  const client = new WebSocket(`ws://127.0.0.1:${port}`);
  clients.push(client);
  await new Promise<void>((resolve, reject) => {
    client.once('open', () => resolve());
    client.once('error', reject);
  });
  const welcome = new Promise<{ accepted: boolean }>((resolve) => {
    client.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === SYNC_WELCOME_TYPE) resolve(msg);
    });
  });
  client.send(
    JSON.stringify({
      type: SYNC_HELLO_TYPE,
      protocolVersion: PROTOCOL_VERSION,
      role: 'extension',
      nodeId,
      workspaceId: WS_ID,
      agent: '@openheaders/extension@test',
      authToken: bound.secret,
    }),
  );
  expect((await welcome).accepted).toBe(true);
  return client;
}

function contextAt(ms: number, nodeId: string): MutatorContext {
  return {
    workspaceId: WS_ID,
    orgId: daemonOrgId,
    hlc: { physicalMs: ms, logical: 0, nodeId },
    surfaceId: 's',
    deviceId: 'peer-device',
  };
}

function vaultBatch(ms: number, nodeId: string): MutationBatch {
  return setVaultSecret(contextAt(ms, nodeId), {
    secret: { uid: 'vlt00001', kind: 'string', name: 'API_KEY', value: SECRET_PLAINTEXT },
  }).batch;
}

function ruleBatch(ms: number, nodeId: string): MutationBatch {
  const rule = {
    schemaVersion: 5,
    uid: RULE_UID,
    path: `rules/x/${RULE_UID}`,
    type: 'header',
    name: 'r',
    enabled: true,
    conditions: [{ uid: 'cnd00001', kind: 'url-pattern', urlPattern: 'https://openheaders.io/*' }],
    action: {
      requestHeaders: [{ uid: 'hmd00001', headerName: 'X-A', operation: 'set', value: '1' }],
      responseHeaders: [],
    },
  } as unknown as Rule;
  return seedRule(rule, contextAt(ms, nodeId));
}

/** Send a batch and await its reply. */
async function sendBatch(client: WebSocket, batch: MutationBatch): Promise<unknown> {
  const responded = new Promise<unknown>((resolve) => {
    client.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === `${SYNC_MUTATION_BATCH_TYPE}:response`) resolve(msg.payload);
    });
  });
  client.send(JSON.stringify({ type: SYNC_MUTATION_BATCH_TYPE, workspaceId: WS_ID, batch }));
  return responded;
}

/** Everything a peer is sent for one catch-up of the workspace from nothing, as its text on the wire. */
async function caughtUpWith(client: WebSocket): Promise<string> {
  const sent: string[] = [];
  const synced = new Promise<void>((resolve) => {
    client.on('message', (raw) => {
      const text = raw.toString();
      const msg = JSON.parse(text);
      if (msg.workspaceId !== WS_ID) return;
      sent.push(text);
      if (msg.type === SYNC_SYNCED_TYPE) resolve();
    });
  });
  client.send(JSON.stringify({ type: SYNC_STATE_VECTOR_TYPE, workspaceId: WS_ID, perNodeMaxHlc: {} }));
  await synced;
  return sent.join('\n');
}

beforeAll(() => {
  setHostLogger({ error() {}, warn() {}, info() {}, debug() {} });
});

beforeEach(async () => {
  server = null;
  clients.length = 0;
  setAuditSink(() => {});
  setHostStorage(createHostStorageFake());
  const record = await ensureSyntheticIdentity({ hostKind: 'daemon', now: '2026-12-01T00:00:00.000Z' });
  daemonOrgId = record.org.id;
  await refreshIdentitySnapshotFromHostStorage();
  __initSyncServiceForTests(WS_ID);
  __resetMutationStreamBridgeForTests();
});

afterEach(async () => {
  for (const client of clients) {
    try {
      client.close();
    } catch {
      // ignore
    }
  }
  clients.length = 0;
  setMutationForwarderWsServer(null);
  await server?.close();
  server = null;
  __resetMutationStreamBridgeForTests();
  disposeSyncService();
  resetAuditSink();
  clearIdentitySnapshot();
});

describe("a workspace's vault at a hub, for peers on the hub's own device", () => {
  it('rides a catch-up to the editor who holds it, and never to a viewer — who is caught up on the rest', async () => {
    const editor = await addUserWithGrant('John Doe', 'editor');
    const viewer = await addUserWithGrant('Jane Doe', 'viewer');
    const port = await freePort();
    server = await startOracleWsServer({ host: '127.0.0.1', port, handshakeIdentity: IDENTITY });
    const editorClient = await connectAs(port, editor, 'ext-editor');
    const viewerClient = await connectAs(port, viewer, 'ext-viewer');

    expect(await sendBatch(editorClient, ruleBatch(1_000, 'ext-editor'))).toEqual({ ok: true });
    expect(await sendBatch(editorClient, vaultBatch(2_000, 'ext-editor'))).toEqual({ ok: true });

    const editorWasSent = await caughtUpWith(editorClient);
    expect(editorWasSent).toContain(RULE_UID);
    expect(editorWasSent).toContain(SECRET_PLAINTEXT);

    const viewerWasSent = await caughtUpWith(viewerClient);
    expect(viewerWasSent).toContain(RULE_UID);
    expect(viewerWasSent).not.toContain(SECRET_PLAINTEXT);
  });

  it('is fanned live to the editor who holds it, and never to a viewer', async () => {
    const editor = await addUserWithGrant('John Doe', 'editor');
    const viewer = await addUserWithGrant('Jane Doe', 'viewer');
    const port = await freePort();
    server = await startOracleWsServer({ host: '127.0.0.1', port, handshakeIdentity: IDENTITY });
    setMutationForwarderWsServer(server);
    const editorClient = await connectAs(port, editor, 'ext-editor');
    const viewerClient = await connectAs(port, viewer, 'ext-viewer');

    const viewerGot: string[] = [];
    viewerClient.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === SYNC_MUTATION_TYPE || msg.type === 'test.sentinel') viewerGot.push(msg.type);
    });
    const editorGot = new Promise<{ envelope: MutationEnvelope }>((resolve) => {
      editorClient.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === SYNC_MUTATION_TYPE) resolve(msg);
      });
    });
    const viewerSentinel = new Promise<void>((resolve) => {
      viewerClient.on('message', (raw) => {
        if (JSON.parse(raw.toString()).type === 'test.sentinel') resolve();
      });
    });

    const [envelope] = vaultBatch(3_000, 'host-node-1').mutations;
    forwardMutationToWsPeers({ envelope, outcome: { status: 'applied' }, applyOrigin: 'local' });

    expect((await editorGot).envelope.body.type).toBe(VAULT_ENTITY_TYPE);
    server.broadcastFrame({ type: 'test.sentinel' });
    await viewerSentinel;
    expect(viewerGot).toEqual(['test.sentinel']);
  });

  it('is read on its own channel by no peer, the editor included', async () => {
    const editor = await addUserWithGrant('John Doe', 'editor');
    const port = await freePort();
    server = await startOracleWsServer({ host: '127.0.0.1', port, handshakeIdentity: IDENTITY });
    const editorClient = await connectAs(port, editor, 'ext-editor');
    expect(await sendBatch(editorClient, vaultBatch(1_000, 'ext-editor'))).toEqual({ ok: true });

    const answered: string[] = [];
    const rulesAnswered = new Promise<void>((resolve) => {
      editorClient.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (typeof msg.type === 'string' && msg.type.endsWith(':response')) answered.push(msg.type);
        if (msg.type === 'oh.sync.snapshotRules:response') resolve();
      });
    });
    editorClient.send(JSON.stringify({ type: 'oh.sync.snapshotVault', workspaceId: WS_ID }));
    editorClient.send(JSON.stringify({ type: 'oh.sync.snapshotRules', workspaceId: WS_ID }));
    await rulesAnswered;
    expect(answered).toEqual(['oh.sync.snapshotRules:response']);
  });
});
