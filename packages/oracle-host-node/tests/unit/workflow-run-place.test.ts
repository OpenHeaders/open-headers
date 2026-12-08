/**
 * A workflow's run at its place, on the desktop app's main process (the
 * workflow runs plan, "Run workflow on" — a run opens its connections at
 * its place).
 *
 * The real chain runner, the real reader of a run's place over the real
 * backend, identity and sync-status registries, and the real delegating
 * transports. The server is a stand-in on the far end of the two wires:
 * it sends a delegated Call itself and bridges a delegated Listen's bytes
 * to the loopback broker, counting what it was handed. So a step that
 * went through the server is one the wire saw, and the backend and the
 * broker saw exactly once.
 */

import 'reflect-metadata';
import { createServer as createHttpServer, type Server as HttpServer } from 'node:http';
import * as net from 'node:net';
import { __clearBackendsForTests, refreshBackendsFromHostStorage } from '@openheaders/core/backends';
import type { ExecutionPlaceMarkers } from '@openheaders/core/execution-place';
import {
  clearIdentitySnapshot,
  ensureSyntheticIdentity,
  refreshIdentitySnapshotFromHostStorage,
} from '@openheaders/core/identity';
import { setHostLogger } from '@openheaders/core/logger';
import {
  createMqttStreamDecoder,
  encodeMqttPacket,
  MQTT_PROTOCOL_VERSIONS,
  type MqttPacket,
  topicMatchesFilter,
} from '@openheaders/core/mqtt';
import {
  DELEGATE_MQTT_END_CHANNEL,
  DELEGATE_MQTT_OPEN_CHANNEL,
  DELEGATE_MQTT_WRITE_CHANNEL,
  DELEGATE_SOCKET_ABORT_CHANNEL,
  type DelegatedSocketEvent,
} from '@openheaders/core/protocol';
import { hostStorage, OH, setHostStorage, wsKeys } from '@openheaders/core/storage';
import { buildAddLiveWorkflowBatch } from '@openheaders/core/sync-builders/mutations/live-workflow-mutations';
import { buildMqttAddBatch } from '@openheaders/core/sync-builders/mutations/mqtt-request-mutations';
import type {
  BackendConnection,
  ExecutionPlaceRole,
  ExtensionWorkspace,
  LiveWorkflow,
  MqttRequest,
  Org,
  WorkflowStep,
} from '@openheaders/core/types';
import { logger as consoleLogger } from '@openheaders/core/utils';
import type { DelegatedSocketWire } from '@openheaders/oracle/live/delegated-socket/wire';
import { getWorkflowRunCache } from '@openheaders/oracle/live/live-cache-store';
import { parseDelegatedRequestFrame } from '@openheaders/oracle/live/request-exec/delegated-wire';
import type { DelegatedWire } from '@openheaders/oracle/live/request-exec/delegating-transport';
import {
  __configureRateLimiterForTests,
  __resetRateLimiterForTests,
} from '@openheaders/oracle/live/request-exec/rate-limiter';
import { readStoredPlaceSettings } from '@openheaders/oracle/live/workflow-run-place';
import {
  __resetSyncStatusAggregateForTests,
  reportBackendSyncStatus,
} from '@openheaders/oracle/sync/client/sync-status-aggregate';
import { __initSyncServiceForTests, dispose as disposeSyncService } from '@openheaders/oracle/sync/service';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const wsId = 'ws-devices';
const WORKFLOW_UID = 'wfdevice';
let CTX: AgentsToken;
const VERSION = MQTT_PROTOCOL_VERSIONS.v311;
const NOW = '2026-12-01T00:00:00.000Z';
const SERVER = 'backend-server';
const ACME: Org = { id: '01900000-0000-7000-8000-0000000000ac', name: 'Acme', hostKind: 'daemon', isPrivate: false };

// ── The stand-in server, on the far end of the two wires ────────────

const placed = vi.hoisted(() => ({
  /** Each Call the server was handed, as `<backend id> <workspace id> <method> <url>`. */
  calls: [] as string[],
  /** Each stream the server was asked to open, as `<backend id> <workspace id> <url>`. */
  opens: [] as string[],
  requestWire: null as ((backendId: string) => unknown) | null,
  socketWire: null as ((backendId: string) => unknown) | null,
  /** The team workspace's row, once the suite binds it to the server's Org. */
  workspace: null as unknown,
}));

vi.mock('@openheaders/oracle/sync/client/delegated-wire-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@openheaders/oracle/sync/client/delegated-wire-client')>()),
  delegatedWireFor: (backendId: string) => placed.requestWire?.(backendId),
  delegatedSocketWireFor: (backendId: string) => placed.socketWire?.(backendId),
}));

vi.mock('@openheaders/oracle/workspace/extension-workspace-store', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/oracle/workspace/extension-workspace-store')>();
  return {
    ...actual,
    getWorkspace: (id: string) => (id === 'ws-devices' && placed.workspace !== null ? placed.workspace : null),
  };
});

import {
  runRegisteredWorkflowRefresh,
  runWorkflowRefresh,
  setWorkflowRunPlaces,
} from '../../src/daemon/live/chain-runner';
import { installWorkflowRunPlaces } from '../../src/daemon/live/workflow-run-places';
import { createNodeRequestTransport } from '../../src/live/node-request-transport';
import type { McpToolDefinition } from '../../src/mcp/registry';
import { applyMcpMutation, mintMcpContext } from '../../src/mcp/tools/common';
import { createWriteToolDefinitions } from '../../src/mcp/tools/write-tools';
import { createHostStorageFake } from './_host-storage-fake';
import { type AgentsToken, anAgentOfTheOperator } from './_operators-token';

const serverTransport = createNodeRequestTransport();
const STAMP = { kind: 'backend' as const, name: 'Acme' };

function serverRequestWire(backendId: string): DelegatedWire {
  return {
    call: async (frame) => {
      const parsed = parseDelegatedRequestFrame(frame);
      if (!parsed.ok) throw new Error(parsed.error);
      const { workspaceId, request } = parsed.frame;
      placed.calls.push(`${backendId} ${workspaceId} ${request.method} ${request.url}`);
      return { success: true, response: await serverTransport.send(request), executedOn: STAMP };
    },
    abort: () => {},
    subscribeFrames: () => () => {},
  };
}

function serverSocketWire(backendId: string): DelegatedSocketWire {
  const listeners = new Map<string, (event: DelegatedSocketEvent) => void>();
  const sockets = new Map<string, net.Socket>();
  return {
    subscribe: (socketId, onEvent) => {
      listeners.set(socketId, onEvent);
      return () => listeners.delete(socketId);
    },
    call: async (frame) => {
      const { socketId } = frame;
      if (frame.type === DELEGATE_MQTT_OPEN_CHANNEL) {
        placed.opens.push(`${backendId} ${frame.workspaceId} ${frame.request.url}`);
        const { hostname, port } = new URL(frame.request.url);
        const socket = net.connect(Number(port), hostname);
        let seq = 0;
        const tell = (event: { kind: 'connect' } | { kind: 'data'; dataBase64: string } | { kind: 'end' }): void => {
          seq += 1;
          listeners.get(socketId)?.({ socketId, seq, ...event });
        };
        sockets.set(socketId, socket);
        socket.on('connect', () => tell({ kind: 'connect' }));
        socket.on('data', (chunk) => tell({ kind: 'data', dataBase64: chunk.toString('base64') }));
        socket.on('error', () => {});
        socket.on('close', () => tell({ kind: 'end' }));
        return { success: true, executedOn: STAMP };
      }
      const socket = sockets.get(socketId);
      if (frame.type === DELEGATE_MQTT_WRITE_CHANNEL) socket?.write(Buffer.from(frame.bytesBase64, 'base64'));
      if (frame.type === DELEGATE_MQTT_END_CHANNEL) socket?.end();
      if (frame.type === DELEGATE_SOCKET_ABORT_CHANNEL) socket?.destroy();
      return { success: true };
    },
  };
}

// ── The backend, its broker and its one device ──────────────────────

let http: HttpServer;
let broker: net.Server;
let httpPort = 0;
let brokerPort = 0;
/** What the broker saw of its clients, in order. */
let seen: string[] = [];
/** What the backend was sent, in order. */
let hits: string[] = [];
const subscribers = new Map<net.Socket, string[]>();

function write(socket: net.Socket, packet: MqttPacket): void {
  const encoded = encodeMqttPacket(packet, VERSION);
  if (!encoded.ok) throw new Error(encoded.error);
  socket.write(encoded.bytes);
}

function publishFromBackend(topic: string, body: Record<string, string>): void {
  const payload = new TextEncoder().encode(JSON.stringify(body));
  for (const [socket, filters] of subscribers) {
    if (!filters.some((filter) => topicMatchesFilter(topic, filter))) continue;
    write(socket, { type: 'publish', topic, payload, qos: 0, retain: false, dup: false, packetId: null });
  }
}

function brokerAnswer(socket: net.Socket, packet: MqttPacket): void {
  switch (packet.type) {
    case 'connect':
      seen.push('connect');
      write(socket, { type: 'connack', sessionPresent: false, reasonCode: 0 });
      return;
    case 'subscribe': {
      const filters = packet.subscriptions.map((subscription) => subscription.topicFilter);
      seen.push(`subscribe ${filters.join(',')}`);
      subscribers.set(socket, filters);
      write(socket, { type: 'suback', packetId: packet.packetId, reasonCodes: filters.map(() => 0) });
      return;
    }
    case 'disconnect':
      seen.push('disconnect');
      subscribers.delete(socket);
      socket.end();
      return;
    default:
      return;
  }
}

beforeAll(async () => {
  broker = net.createServer((socket) => {
    const decoder = createMqttStreamDecoder(VERSION);
    socket.on('error', () => {});
    socket.on('close', () => subscribers.delete(socket));
    socket.on('data', (chunk) => {
      for (const event of decoder.push(new Uint8Array(chunk))) {
        if (!event.ok) throw new Error(`broker saw a malformed packet: ${event.error}`);
        brokerAnswer(socket, event.packet);
      }
    });
  });
  await new Promise<void>((resolve) => broker.listen(0, '127.0.0.1', () => resolve()));
  brokerPort = (broker.address() as net.AddressInfo).port;

  http = createHttpServer((req, res) => {
    hits.push(`${req.method} ${req.url}`);
    res.setHeader('content-type', 'application/json');
    setTimeout(() => publishFromBackend('devices/dev-1/status', { state: 'rebooting', command: 'reboot' }), 30);
    res.statusCode = 202;
    res.end(JSON.stringify({ id: 'dev-1', command: 'reboot' }));
  });
  await new Promise<void>((resolve) => http.listen(0, '127.0.0.1', () => resolve()));
  httpPort = (http.address() as net.AddressInfo).port;
});

afterAll(async () => {
  await new Promise<void>((resolve) => http.close(() => resolve()));
  await new Promise<void>((resolve) => broker.close(() => resolve()));
});

// ── The workspace, its server and this device's settings ────────────

const tools = new Map<string, McpToolDefinition>(createWriteToolDefinitions().map((tool) => [tool.name, tool]));

/** The desktop app's main: every kind runs here, and a send, a session and an invoke honour a place. */
const MAIN: ExecutionPlaceMarkers = {
  requestRuntime: 'node',
  remoteRequestDispatch: null,
  wsPageSession: false,
  mqttPageSession: false,
  delegatedRequestDispatch: true,
  delegatedSessionDispatch: true,
  delegatedGrpcDispatch: true,
};

const TEAM_WORKSPACE: ExtensionWorkspace = {
  schemaVersion: 5,
  id: wsId,
  kind: 'personal',
  name: 'Devices',
  sortIndex: 0,
  createdAt: NOW,
  updatedAt: NOW,
  orgId: ACME.id,
};

const serverRecord: BackendConnection = {
  id: SERVER,
  label: '',
  url: 'wss://sync.openheaders.io',
  authToken: 'oh_token',
  autoConnect: true,
  enabled: true,
  addedAt: NOW,
  lastConnectedAt: null,
};

/** The device joined the server, and the workspace's Org is the server's. */
async function joinServer(wire: 'up' | 'down'): Promise<void> {
  await hostStorage.set(OH.backends, [serverRecord]);
  await hostStorage.set(OH.joinedOrgs, [{ org: ACME, backendId: SERVER }]);
  await refreshBackendsFromHostStorage();
  await refreshIdentitySnapshotFromHostStorage();
  placed.workspace = TEAM_WORKSPACE;
  reportBackendSyncStatus(
    SERVER,
    wire === 'up' ? { state: 'green', message: 'Connected' } : { state: 'red', message: 'Disconnected' },
  );
}

const pick = (role: ExecutionPlaceRole): Promise<void> =>
  hostStorage.set(wsKeys(wsId).executionPlaces, { [WORKFLOW_UID]: role });

const settings = (rows: Record<string, unknown>): Promise<void> => hostStorage.set(OH.settingsUser, rows);

const PROBE_URL = (): string => `mqtt://127.0.0.1:${brokerPort}`;
const REBOOT_URL = (): string => `http://127.0.0.1:${httpPort}/api/devices/dev-1/reboot`;

async function seedDeviceWorkflow(): Promise<LiveWorkflow> {
  const probe: MqttRequest = {
    schemaVersion: 5,
    uid: 'mqttprob',
    path: 'requests/probe-mqtt-mqttprob',
    name: 'Probe MQTT',
    url: PROBE_URL(),
    protocolVersion: '3.1.1',
    topic: '',
    payload: '',
    topics: [{ uid: 'rowdevc1', topicFilter: 'devices/dev-1/#' }],
    savedMessages: [],
    userProperties: [],
  };
  await applyMcpMutation(buildMqttAddBatch(probe, mintMcpContext(wsId, CTX), null), CTX);
  const save = tools.get('requests_save');
  if (!save) throw new Error('missing tool requests_save');
  const saved = (await save.handler(
    { workspaceId: wsId, request: { name: 'Reboot dev-1', method: 'POST', url: REBOOT_URL() } },
    CTX,
  )) as { request: { uid: string } };
  const steps: WorkflowStep[] = [
    { uid: 'stplistn', id: 'probe', action: 'listen', sessionRequestUid: 'mqttprob', timeoutMs: 5_000, captures: [] },
    {
      uid: 'stpreboo',
      id: 'reboot',
      requestUid: saved.request.uid,
      captures: [{ uid: 'capcmd00', name: 'command', extractor: { kind: 'json-path', path: '$.command' } }],
    },
    {
      uid: 'stpexpct',
      id: 'status',
      action: 'expect',
      on: 'probe',
      after: 'reboot',
      address: 'devices/dev-1/status',
      match: [
        { kind: 'equals', uid: 'crtstate', extractor: { kind: 'json-path', path: '$.state' }, value: 'rebooting' },
      ],
      timeoutMs: 5_000,
      captures: [{ uid: 'capstate', name: 'state', extractor: { kind: 'json-path', path: '$.state' } }],
    },
  ];
  const workflow: LiveWorkflow = {
    schemaVersion: 5,
    uid: WORKFLOW_UID,
    path: `live-workflows/device-${WORKFLOW_UID}`,
    name: 'Device',
    steps,
    refresh: { kind: 'manual' },
    enabled: true,
    published: true,
  };
  await applyMcpMutation(buildAddLiveWorkflowBatch(workflow, mintMcpContext(wsId, CTX)), CTX);
  return workflow;
}

const run = (workflow: LiveWorkflow) => runWorkflowRefresh({ workspaceId: wsId, workflow, environmentId: null });

const PASSED = { ok: true, skippedStepIds: [] };
/** A run the server answered names it on the Listen and the Call; the Wait rides the Listen's session and says nothing. */
const PASSED_ON_SERVER = { ...PASSED, stepExecutedOn: { probe: STAMP, reboot: STAMP } };
const ONE_SESSION = ['connect', 'subscribe devices/dev-1/#', 'disconnect'];
const ONE_CALL = ['POST /api/devices/dev-1/reboot'];

beforeEach(async () => {
  setHostLogger(consoleLogger);
  setHostStorage(createHostStorageFake());
  __initSyncServiceForTests(wsId);
  __resetRateLimiterForTests();
  __configureRateLimiterForTests({ maxConcurrent: 8, maxPerMinute: 1_000 });
  __clearBackendsForTests();
  __resetSyncStatusAggregateForTests();
  clearIdentitySnapshot();
  await ensureSyntheticIdentity({ hostKind: 'desktop', now: NOW });
  CTX = await anAgentOfTheOperator();
  placed.calls.length = 0;
  placed.opens.length = 0;
  placed.requestWire = serverRequestWire;
  placed.socketWire = serverSocketWire;
  placed.workspace = null;
  seen = [];
  hits = [];
  installWorkflowRunPlaces({ host: 'desktop', markers: MAIN, readSettings: readStoredPlaceSettings });
});

afterEach(() => {
  setWorkflowRunPlaces(null);
  __resetRateLimiterForTests();
  disposeSyncService();
});

// ── The runs ────────────────────────────────────────────────────────

describe('no pick, and Settings at Automatic', () => {
  it('sends the Call and opens the Listen from here, the server joined or not', async () => {
    const workflow = await seedDeviceWorkflow();

    expect(await run(workflow)).toEqual(PASSED);
    await joinServer('up');
    expect(await run(workflow)).toEqual(PASSED);

    expect(placed.calls).toEqual([]);
    expect(placed.opens).toEqual([]);
    expect(hits).toEqual([...ONE_CALL, ...ONE_CALL]);
    expect(seen).toEqual([...ONE_SESSION, ...ONE_SESSION]);
  });
});

describe("the workspace's server picked for the workflow", () => {
  it('sends the Call and opens the Listen through the server, each once, under the workspace', async () => {
    const workflow = await seedDeviceWorkflow();
    await joinServer('up');
    await pick('workspace-server');

    expect(await run(workflow)).toEqual(PASSED_ON_SERVER);

    expect(placed.calls).toEqual([`${SERVER} ${wsId} POST ${REBOOT_URL()}`]);
    expect(placed.opens).toEqual([`${SERVER} ${wsId} ${PROBE_URL()}`]);
    expect(hits).toEqual(ONE_CALL);
    expect(seen).toEqual(ONE_SESSION);
    const cache = await getWorkflowRunCache(WORKFLOW_UID, null, wsId);
    expect(cache?.stepCaptures).toEqual({ probe: {}, reboot: { command: 'reboot' }, status: { state: 'rebooting' } });
  });

  it('is followed by a run a schedule or an agent started', async () => {
    const workflow = await seedDeviceWorkflow();
    await joinServer('up');
    await pick('workspace-server');

    expect(await runRegisteredWorkflowRefresh({ workspaceId: wsId, workflow, environmentId: null })).toEqual(
      PASSED_ON_SERVER,
    );

    expect(placed.calls).toHaveLength(1);
    expect(placed.opens).toHaveLength(1);
    expect(hits).toEqual(ONE_CALL);
  });

  it('refuses the run before its first step while the server is not connected, and sends nothing from here', async () => {
    const workflow = await seedDeviceWorkflow();
    await joinServer('down');
    await pick('workspace-server');

    expect(await run(workflow)).toEqual({
      ok: false,
      failedStepId: 'probe',
      failedPhase: 'unsupported',
      message: "This workflow is set to run on the workspace's server, and none is connected.",
    });

    expect(placed.calls).toEqual([]);
    expect(placed.opens).toEqual([]);
    expect(hits).toEqual([]);
    expect(seen).toEqual([]);
    const cache = await getWorkflowRunCache(WORKFLOW_UID, null, wsId);
    expect(cache?.lastErrorStepId).toBe('probe');
    expect(cache?.lastErrorMessage).toBe(
      "This workflow is set to run on the workspace's server, and none is connected.",
    );
  });

  it("refuses the run where this device's settings keep requests off a server", async () => {
    const workflow = await seedDeviceWorkflow();
    await joinServer('up');
    await pick('workspace-server');
    await settings({ 'requests.allowServerExecution': false });

    expect(await run(workflow)).toMatchObject({
      ok: false,
      message: "This workflow is set to run on the workspace's server, which this device's settings keep requests off.",
    });

    expect(placed.calls).toEqual([]);
    expect(hits).toEqual([]);
    expect(seen).toEqual([]);
  });
});

describe('the Settings row "Execution place"', () => {
  it('is followed by a workflow with no pick of its own', async () => {
    const workflow = await seedDeviceWorkflow();
    await joinServer('up');
    await settings({ 'requests.executionPlace': 'workspace-server' });

    expect(await run(workflow)).toEqual(PASSED_ON_SERVER);

    expect(placed.calls).toHaveLength(1);
    expect(placed.opens).toHaveLength(1);
  });

  it("gives way to the workflow's own pick", async () => {
    const workflow = await seedDeviceWorkflow();
    await joinServer('up');
    await settings({ 'requests.executionPlace': 'workspace-server' });
    await pick('here');

    expect(await run(workflow)).toEqual(PASSED);

    expect(placed.calls).toEqual([]);
    expect(placed.opens).toEqual([]);
    expect(hits).toEqual(ONE_CALL);
  });
});

describe('a host that reads no place — a headless server', () => {
  it('runs every step over its own transports, whatever is saved', async () => {
    setWorkflowRunPlaces(null);
    const workflow = await seedDeviceWorkflow();
    await joinServer('up');
    await pick('workspace-server');

    expect(await run(workflow)).toEqual(PASSED);

    expect(placed.calls).toEqual([]);
    expect(placed.opens).toEqual([]);
    expect(hits).toEqual(ONE_CALL);
    expect(seen).toEqual(ONE_SESSION);
  });
});
