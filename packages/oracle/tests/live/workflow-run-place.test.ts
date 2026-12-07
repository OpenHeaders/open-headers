/**
 * Where a workflow's run opens its connections, answered outside a page:
 * the pick saved on this device, the two Settings rows, the backend
 * records with their wires and the workspace's Org, gathered by the
 * engine and read by core's one reader.
 *
 * The backend registry, the sync slots and the identity registry run for
 * real on a host-storage fake; the workspace list and the MQTT requests
 * are stubbed.
 */

import {
  __clearBackendsForTests,
  applyBackendActsMessage,
  refreshBackendsFromHostStorage,
} from '@openheaders/core/backends';
import type { ExecutionPlaceMarkers, PlaceSettings } from '@openheaders/core/execution-place';
import {
  clearIdentitySnapshot,
  ensureSyntheticIdentity,
  KNOWN_ACTS,
  refreshIdentitySnapshotFromHostStorage,
  setWorkspaceOrgsProvider,
  type WorkspaceAct,
  wholeActsMessage,
} from '@openheaders/core/identity';
import { hostStorage, OH, setHostStorage, wsKeys } from '@openheaders/core/storage';
import type { BackendConnection, ExecutionPlaceRole, LiveWorkflow, Org } from '@openheaders/core/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const stubs = vi.hoisted(() => ({
  workspaceOrgs: new Map<string, string>(),
  mqttRequests: [] as Array<{ uid: string; url: string }>,
}));

vi.mock('../../src/workspace/extension-workspace-store', () => ({
  getWorkspace: (id: string) => {
    const orgId = stubs.workspaceOrgs.get(id);
    return orgId === undefined ? null : { id, orgId };
  },
}));
vi.mock('../../src/sync/service', () => ({
  snapshotMqttRequestPostStates: () => stubs.mqttRequests.map((mqttRequest) => ({ mqttRequest })),
}));

import {
  readStoredPlaceSettings,
  resolveWorkflowRunPlace,
  type WorkflowRunPlaceHost,
} from '../../src/live/workflow-run-place';
import {
  __resetSyncStatusAggregateForTests,
  reportBackendSyncStatus,
} from '../../src/sync/client/sync-status-aggregate';

const NOW = '2026-12-01T00:00:00.000Z';
const WORKSPACE = 'ws-team';
const HOME_WORKSPACE = 'ws-home';
const APP = 'backend-app';
const SERVER = 'backend-server';
const ACME: Org = { id: '01900000-0000-7000-8000-0000000000ac', name: 'Acme', hostKind: 'daemon', isPrivate: false };

/** The extension's worker: it sends HTTP alone, and its send honours a place. */
const WORKER: ExecutionPlaceMarkers = {
  requestRuntime: 'browser',
  remoteRequestDispatch: null,
  wsPageSession: false,
  mqttPageSession: false,
  delegatedRequestDispatch: true,
  delegatedSessionDispatch: false,
  delegatedGrpcDispatch: false,
};
/** The desktop app's main: every kind runs here, and a send or a session honours a place. */
const MAIN: ExecutionPlaceMarkers = {
  requestRuntime: 'node',
  remoteRequestDispatch: null,
  wsPageSession: false,
  mqttPageSession: false,
  delegatedRequestDispatch: true,
  delegatedSessionDispatch: true,
  delegatedGrpcDispatch: false,
};

const HTTP_ONLY: Pick<LiveWorkflow, 'uid' | 'steps'> = {
  uid: 'wftokens',
  steps: [
    { uid: 'stptoken', id: 'token', requestUid: 'reqtoken', captures: [] },
    { uid: 'stpprofi', id: 'profile', requestUid: 'reqprofi', captures: [] },
  ],
};
const REBOOT_AND_CONFIRM: Pick<LiveWorkflow, 'uid' | 'steps'> = {
  uid: 'wfreboot',
  steps: [
    { uid: 'stpreboo', id: 'reboot', requestUid: 'reqreboo', captures: [] },
    { uid: 'stplistn', id: 'probe', action: 'listen', sessionRequestUid: 'mqttprob', timeoutMs: 5_000, captures: [] },
  ],
};

function backend(id: string, url: string, overrides: Partial<BackendConnection> = {}): BackendConnection {
  return {
    id,
    label: '',
    url,
    authToken: 'oh_token',
    autoConnect: true,
    enabled: true,
    addedAt: NOW,
    lastConnectedAt: null,
    ...overrides,
  };
}

const desktopApp = (overrides: Partial<BackendConnection> = {}): BackendConnection =>
  backend(APP, 'ws://127.0.0.1:8137', overrides);
const server = (overrides: Partial<BackendConnection> = {}): BackendConnection =>
  backend(SERVER, 'wss://sync.openheaders.io', overrides);

function createHostStorageFake(): Parameters<typeof setHostStorage>[0] {
  const map = new Map<string, unknown>();
  return {
    get: async (spec) => map.get(spec.key) as never,
    getMany: async (specs) => {
      const out: Record<string, unknown> = {};
      for (const [k, spec] of Object.entries(specs)) out[k] = map.get(spec.key);
      return out as never;
    },
    set: async (spec, value) => {
      map.set(spec.key, value);
    },
    setMany: async (writes) => {
      for (const [spec, value] of writes) map.set(spec.key, value);
    },
    remove: async (specs) => {
      const list = Array.isArray(specs) ? specs : [specs];
      for (const spec of list) map.delete(spec.key);
    },
    getValidated: async () => null,
    getValidatedArray: async () => [],
    subscribe: () => () => undefined,
  };
}

/** The device's records, with the team workspace's Org bound to the server's. */
async function seedBackends(records: BackendConnection[]): Promise<void> {
  await hostStorage.set(OH.backends, records);
  await hostStorage.set(OH.joinedOrgs, [{ org: ACME, backendId: SERVER }]);
  await refreshBackendsFromHostStorage();
  await refreshIdentitySnapshotFromHostStorage();
}

function up(backendId: string): void {
  reportBackendSyncStatus(backendId, { state: 'green', message: 'Connected' });
}

function down(backendId: string): void {
  reportBackendSyncStatus(backendId, { state: 'red', message: 'Disconnected' });
}

function pick(workflowUid: string, role: ExecutionPlaceRole, workspaceId: string = WORKSPACE): Promise<void> {
  return hostStorage.set(wsKeys(workspaceId).executionPlaces, { [workflowUid]: role });
}

function worker(settings: Partial<PlaceSettings> = {}): WorkflowRunPlaceHost {
  return runner('extension', WORKER, settings);
}

function main(settings: Partial<PlaceSettings> = {}): WorkflowRunPlaceHost {
  return runner('desktop', MAIN, settings);
}

function runner(
  host: WorkflowRunPlaceHost['host'],
  markers: ExecutionPlaceMarkers,
  { executionPlace = 'auto', allowServerExecution = true }: Partial<PlaceSettings>,
): WorkflowRunPlaceHost {
  return { host, markers, readSettings: async () => ({ executionPlace, allowServerExecution }) };
}

beforeEach(async () => {
  __clearBackendsForTests();
  __resetSyncStatusAggregateForTests();
  clearIdentitySnapshot();
  setWorkspaceOrgsProvider(null);
  stubs.workspaceOrgs.clear();
  stubs.mqttRequests.length = 0;
  setHostStorage(createHostStorageFake());
  const identity = await ensureSyntheticIdentity({ hostKind: 'browser', now: NOW });
  stubs.workspaceOrgs.set(WORKSPACE, ACME.id);
  stubs.workspaceOrgs.set(HOME_WORKSPACE, identity.org.id);
});

describe('no pick, and Settings at Automatic', () => {
  it('a workflow of HTTP calls opens its connections here on the extension, whatever is connected', async () => {
    await seedBackends([desktopApp(), server()]);
    up(APP);
    up(SERVER);

    const place = await resolveWorkflowRunPlace(worker(), WORKSPACE, HTTP_ONLY);

    expect(place).toEqual({
      place: 'here',
      placeName: null,
      state: 'ready',
      reason: { kind: 'runs-here-browser' },
      target: null,
    });
  });

  it('and here on the desktop app', async () => {
    await seedBackends([server()]);
    up(SERVER);

    const place = await resolveWorkflowRunPlace(main(), WORKSPACE, HTTP_ONLY);

    expect(place).toEqual({
      place: 'here',
      placeName: null,
      state: 'ready',
      reason: { kind: 'runs-here' },
      target: null,
    });
  });

  it('with nothing joined at all', async () => {
    const place = await resolveWorkflowRunPlace(worker(), HOME_WORKSPACE, HTTP_ONLY);

    expect(place).toMatchObject({ place: 'here', state: 'ready', target: null });
  });
});

describe("the workflow's pick saved on this device", () => {
  it("names the desktop app's record as the target", async () => {
    await seedBackends([desktopApp(), server()]);
    up(APP);
    await pick(HTTP_ONLY.uid, 'desktop-app');

    const place = await resolveWorkflowRunPlace(worker(), WORKSPACE, HTTP_ONLY);

    expect(place).toMatchObject({
      place: 'desktop-app',
      state: 'ready',
      reason: { kind: 'delegated', role: 'desktop-app' },
      target: { backendId: APP },
    });
  });

  it("names the workspace's server by its record and its Org's name", async () => {
    await seedBackends([desktopApp(), server()]);
    up(SERVER);
    await pick(HTTP_ONLY.uid, 'workspace-server');

    const place = await resolveWorkflowRunPlace(worker(), WORKSPACE, HTTP_ONLY);

    expect(place).toMatchObject({
      place: 'workspace-server',
      placeName: 'Acme',
      state: 'ready',
      target: { backendId: SERVER },
    });
  });

  it('is read under its own uid and its own workspace alone', async () => {
    await seedBackends([desktopApp()]);
    up(APP);
    await pick(REBOOT_AND_CONFIRM.uid, 'desktop-app');
    await pick(HTTP_ONLY.uid, 'desktop-app', HOME_WORKSPACE);

    const place = await resolveWorkflowRunPlace(worker(), WORKSPACE, HTTP_ONLY);

    expect(place).toMatchObject({ place: 'here', state: 'ready', target: null });
  });

  it('is followed on the desktop app toward its server', async () => {
    await seedBackends([server()]);
    up(SERVER);
    await pick(HTTP_ONLY.uid, 'workspace-server');

    const place = await resolveWorkflowRunPlace(main(), WORKSPACE, HTTP_ONLY);

    expect(place).toMatchObject({ place: 'workspace-server', state: 'ready', target: { backendId: SERVER } });
  });
});

describe('the two Settings rows', () => {
  it('a workflow with no pick follows the Execution place row', async () => {
    await seedBackends([desktopApp()]);
    up(APP);

    const place = await resolveWorkflowRunPlace(worker({ executionPlace: 'desktop-app' }), WORKSPACE, HTTP_ONLY);

    expect(place).toMatchObject({ place: 'desktop-app', state: 'ready', target: { backendId: APP } });
  });

  it("the workflow's own pick comes before the row", async () => {
    await seedBackends([desktopApp()]);
    up(APP);
    await pick(HTTP_ONLY.uid, 'here');

    const place = await resolveWorkflowRunPlace(worker({ executionPlace: 'desktop-app' }), WORKSPACE, HTTP_ONLY);

    expect(place).toMatchObject({ place: 'here', state: 'ready', target: null });
  });

  it('the server switch off keeps a picked server unused, and says the switch did', async () => {
    await seedBackends([server()]);
    up(SERVER);
    await pick(HTTP_ONLY.uid, 'workspace-server');

    const place = await resolveWorkflowRunPlace(worker({ allowServerExecution: false }), WORKSPACE, HTTP_ONLY);

    expect(place).toMatchObject({
      place: 'workspace-server',
      state: 'unsupported',
      reason: { kind: 'server-off' },
      target: null,
    });
  });

  it('the server switch off leaves a workflow with no pick as it was', async () => {
    await seedBackends([server()]);
    up(SERVER);

    const place = await resolveWorkflowRunPlace(worker({ allowServerExecution: false }), WORKSPACE, HTTP_ONLY);

    expect(place).toMatchObject({ place: 'here', state: 'ready', target: null });
  });

  it('a host with no settings store reads both rows off the stored record, the defaults where nothing is stored', async () => {
    expect(await readStoredPlaceSettings()).toEqual({ executionPlace: 'auto', allowServerExecution: true });

    await hostStorage.set(OH.settingsUser, {
      'requests.executionPlace': 'workspace-server',
      'requests.allowServerExecution': false,
    });

    expect(await readStoredPlaceSettings()).toEqual({
      executionPlace: 'workspace-server',
      allowServerExecution: false,
    });
  });

  it('and a run on that host follows them', async () => {
    await seedBackends([server()]);
    up(SERVER);
    await hostStorage.set(OH.settingsUser, { 'requests.executionPlace': 'workspace-server' });

    const place = await resolveWorkflowRunPlace(
      { host: 'desktop', markers: MAIN, readSettings: readStoredPlaceSettings },
      WORKSPACE,
      HTTP_ONLY,
    );

    expect(place).toMatchObject({ place: 'workspace-server', state: 'ready', target: { backendId: SERVER } });
  });
});

describe('a picked place that is not ready is named, never replaced by here', () => {
  it('a server whose wire is down', async () => {
    await seedBackends([server()]);
    down(SERVER);
    await pick(HTTP_ONLY.uid, 'workspace-server');

    const place = await resolveWorkflowRunPlace(worker(), WORKSPACE, HTTP_ONLY);

    expect(place).toMatchObject({
      place: 'workspace-server',
      state: 'unsupported',
      reason: { kind: 'preference-unavailable', preferred: 'workspace-server' },
      target: null,
    });
  });

  it('a server whose record is switched off, its last slot still green', async () => {
    await seedBackends([server({ enabled: false })]);
    up(SERVER);
    await pick(HTTP_ONLY.uid, 'workspace-server');

    const place = await resolveWorkflowRunPlace(worker(), WORKSPACE, HTTP_ONLY);

    expect(place).toMatchObject({ place: 'workspace-server', state: 'unsupported', target: null });
  });

  it('a workspace of the home Org has no server to pick', async () => {
    await seedBackends([server()]);
    up(SERVER);
    await pick(HTTP_ONLY.uid, 'workspace-server', HOME_WORKSPACE);

    const place = await resolveWorkflowRunPlace(worker(), HOME_WORKSPACE, HTTP_ONLY);

    expect(place).toMatchObject({
      place: 'workspace-server',
      state: 'unsupported',
      reason: { kind: 'preference-unavailable', preferred: 'workspace-server' },
      target: null,
    });
  });
});

describe('the desktop app, picked from the extension', () => {
  async function picked() {
    await pick(HTTP_ONLY.uid, 'desktop-app');
    return resolveWorkflowRunPlace(worker(), WORKSPACE, HTTP_ONLY);
  }

  it('connected: the run goes through it', async () => {
    await seedBackends([desktopApp()]);
    up(APP);

    expect(await picked()).toMatchObject({ place: 'desktop-app', state: 'ready', target: { backendId: APP } });
  });

  it.each<[string, () => Promise<void>]>([
    ['its wire still opening, no slot yet', () => seedBackends([desktopApp()])],
    [
      'not running, its slot red',
      async () => {
        await seedBackends([desktopApp()]);
        down(APP);
      },
    ],
    ['its record switched off', () => seedBackends([desktopApp({ enabled: false })])],
    ['no record of it on this device', () => seedBackends([server()])],
  ])('%s: named as not ready, nothing sent here instead', async (_state, seed) => {
    await seed();

    expect(await picked()).toEqual({
      place: 'desktop-app',
      placeName: null,
      state: 'unsupported',
      reason: { kind: 'preference-unavailable', preferred: 'desktop-app' },
      target: null,
    });
  });
});

describe('a workflow with a Listen, on the desktop app', () => {
  beforeEach(() => {
    stubs.mqttRequests.push({ uid: 'mqttprob', url: 'mqtts://broker.openheaders.io:8883' });
  });

  it('opens the call and the raw TCP session here', async () => {
    await seedBackends([server()]);
    up(SERVER);

    const place = await resolveWorkflowRunPlace(main(), WORKSPACE, REBOOT_AND_CONFIRM);

    expect(place).toMatchObject({ place: 'here', state: 'ready', reason: { kind: 'runs-here' }, target: null });
  });

  it('opens both at the picked server', async () => {
    await seedBackends([server()]);
    up(SERVER);
    await pick(REBOOT_AND_CONFIRM.uid, 'workspace-server');

    const place = await resolveWorkflowRunPlace(main(), WORKSPACE, REBOOT_AND_CONFIRM);

    expect(place).toMatchObject({ place: 'workspace-server', state: 'ready', target: { backendId: SERVER } });
  });
});

describe('the acts the person holds on the workspace', () => {
  /** The workspace's server tells this host what its person holds there, as a whole message. */
  async function theServerSays(acts: readonly WorkspaceAct[]): Promise<void> {
    setWorkspaceOrgsProvider(() => new Map([[WORKSPACE, ACME.id]]));
    await applyBackendActsMessage(
      SERVER,
      wholeActsMessage({ known: KNOWN_ACTS, server: [], lists: [acts], workspaces: { [WORKSPACE]: 0 } }),
    );
    await refreshIdentitySnapshotFromHostStorage();
  }

  beforeEach(async () => {
    await seedBackends([server()]);
    up(SERVER);
  });

  it('who only reads has no server to send from: a picked one is named as not ready', async () => {
    await theServerSays(['workspace:read']);
    await pick(HTTP_ONLY.uid, 'workspace-server');

    for (const host of [worker(), main()]) {
      expect(await resolveWorkflowRunPlace(host, WORKSPACE, HTTP_ONLY)).toEqual({
        place: 'workspace-server',
        placeName: null,
        state: 'unsupported',
        reason: { kind: 'preference-unavailable', preferred: 'workspace-server' },
        target: null,
      });
    }
  });

  it('and with no pick their calls open here, as before', async () => {
    await theServerSays(['workspace:read']);

    expect(await resolveWorkflowRunPlace(worker(), WORKSPACE, HTTP_ONLY)).toMatchObject({
      place: 'here',
      state: 'ready',
      target: null,
    });
  });

  it('who may run a request there is sent to the picked server', async () => {
    await theServerSays(['workspace:read', 'request:run']);
    await pick(HTTP_ONLY.uid, 'workspace-server');

    expect(await resolveWorkflowRunPlace(worker(), WORKSPACE, HTTP_ONLY)).toMatchObject({
      place: 'workspace-server',
      placeName: 'Acme',
      state: 'ready',
      target: { backendId: SERVER },
    });
  });
});
