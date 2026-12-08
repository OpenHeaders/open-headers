/**
 * A workflow's run at its place, in the extension's worker (the workflow
 * runs plan, "Run workflow on" — a run opens its connections at its
 * place).
 *
 * The real chain adapter and step executor, the real reader of a run's
 * place over the real backend, identity and sync-status registries and
 * the worker's own settings store, and the real delegating transport.
 * Two ends stand in: the place on the far end of the wire, and the
 * worker's own `fetch`. Each counts what it was handed, so a Call went
 * where exactly one of the two saw it.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const far = vi.hoisted(() => ({
  /** Each Call a place was handed, as `<backend id> <workspace id> <method> <url>`. */
  calls: [] as string[],
  /** The header names each such Call carried. */
  headerNames: [] as string[][],
  wire: null as ((backendId: string) => unknown) | null,
  /** The team workspace's row, once the suite binds it to the server's Org. */
  workspace: null as unknown,
}));

vi.mock('@utils/logger', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

vi.mock('@/background/modules/live-refresh-scheduler', () => ({
  __setLiveRefreshAdapter: vi.fn(),
}));

vi.mock('@/background/modules/observability-log', () => ({
  recordLog: vi.fn(),
}));

vi.mock('@openheaders/oracle/sync/client/delegated-wire-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@openheaders/oracle/sync/client/delegated-wire-client')>()),
  delegatedWireFor: (backendId: string) => far.wire?.(backendId),
}));

vi.mock('@openheaders/oracle/workspace/extension-workspace-store', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/oracle/workspace/extension-workspace-store')>();
  return {
    ...actual,
    getWorkspace: (id: string) => (id === 'ws-tokens' && far.workspace !== null ? far.workspace : null),
  };
});

import { __clearBackendsForTests, refreshBackendsFromHostStorage } from '@openheaders/core/backends';
import type { WorkflowRunPlace } from '@openheaders/core/execution-place';
import {
  clearIdentitySnapshot,
  ensureSyntheticIdentity,
  refreshIdentitySnapshotFromHostStorage,
} from '@openheaders/core/identity';
import { hostStorage, OH, wsKeys } from '@openheaders/core/storage';
import { buildAddBatch } from '@openheaders/core/sync-builders/mutations/request-mutations';
import type {
  BackendConnection,
  CallWorkflowStep,
  ExecutionPlaceRole,
  ExtensionWorkspace,
  LiveWorkflow,
  Org,
  Request,
  WorkflowStep,
} from '@openheaders/core/types';
import { getWorkflowRunCache } from '@openheaders/oracle/live/live-cache-store';
import { parseDelegatedRequestFrame } from '@openheaders/oracle/live/request-exec/delegated-wire';
import {
  createDelegatingRequestTransport,
  type DelegatedWire,
} from '@openheaders/oracle/live/request-exec/delegating-transport';
import {
  __resetSyncStatusAggregateForTests,
  reportBackendSyncStatus,
} from '@openheaders/oracle/sync/client/sync-status-aggregate';
import {
  __initSyncServiceForTests,
  applySyncRequest,
  dispose as disposeSyncService,
  nextSwMutatorContextForWorkspace,
} from '@openheaders/oracle/sync/service';
import { reset as resetSetting, set as setSetting } from '@openheaders/ui/workbench/settings/store';
import { bootstrapSettings } from '@utils/settings-bootstrap';
import { liveChainAdapter, setWorkflowRunPlaces } from '@/background/modules/live-chain-adapter';
import { ackPageRunStepLeave, callPageRunStep } from '@/background/modules/live-page-run';
import { installWorkflowRunPlaces } from '@/background/modules/live-workflow-run-places';
import { LIVE_BYPASS_HEADER } from '@/background/modules/request-executor/live-chain';
import { installBackingStorage } from '../helpers/chrome-storage-backing';

const WORKSPACE = 'ws-tokens';
const WORKFLOW_UID = 'wftokens';
const NOW = '2026-12-01T00:00:00.000Z';
const APP = 'backend-app';
const SERVER = 'backend-server';
const ACME: Org = { id: '01900000-0000-7000-8000-0000000000ac', name: 'Acme', hostKind: 'daemon', isPrivate: false };

const TOKEN_URL = 'https://auth.openheaders.io/oauth/token';
const PROFILE_URL = 'https://api.openheaders.io/me';
const BODIES: Record<string, string> = {
  [TOKEN_URL]: '{"access_token":"t-1"}',
  [PROFILE_URL]: '{"name":"John Doe"}',
};

const DESKTOP_DOWN = 'This workflow is set to run on the desktop app, and it is not connected.';
const SERVER_DOWN = "This workflow is set to run on the workspace's server, and none is connected.";
const SERVER_OFF =
  "This workflow is set to run on the workspace's server, which this device's settings keep requests off.";

// ── The two ends: a place on the wire, and the worker's own fetch ───

function placeWire(backendId: string): DelegatedWire {
  return {
    call: async (frame) => {
      const parsed = parseDelegatedRequestFrame(frame);
      if (!parsed.ok) throw new Error(parsed.error);
      const { workspaceId, request } = parsed.frame;
      far.calls.push(`${backendId} ${workspaceId} ${request.method} ${request.url}`);
      far.headerNames.push(request.headers.map((header) => header.key.toLowerCase()));
      const body = BODIES[request.url] ?? '{}';
      return {
        success: true,
        response: {
          status: 200,
          statusText: 'OK',
          url: request.url,
          headers: [{ key: 'content-type', value: 'application/json' }],
          body,
          bodyBytes: new TextEncoder().encode(body).byteLength,
          bodyTruncated: false,
        },
        executedOn: { kind: 'backend', name: backendId },
      };
    },
    abort: () => {},
    subscribeFrames: () => () => {},
  };
}

/** What the worker's own fetch was handed, as `<method> <url>`, and each one's mark. */
let fetched: string[] = [];
let marks: Array<string | null> = [];

async function ownFetch(url: string, init: RequestInit): Promise<Response> {
  fetched.push(`${init.method} ${url}`);
  marks.push(new Headers(init.headers).get(LIVE_BYPASS_HEADER));
  return new Response(BODIES[url] ?? '{}', {
    status: 200,
    statusText: 'OK',
    headers: { 'content-type': 'application/json' },
  });
}

// ── The workspace, its two requests and its workflow ────────────────

function makeRequest(uid: string, name: string, method: Request['method'], url: string): Request {
  return {
    schemaVersion: 5,
    uid,
    path: `requests/${name}-${uid}`,
    name,
    method,
    url,
    headers: [],
    params: [],
    body: { type: 'none' },
    auth: { type: 'none' },
  };
}

const TOKEN_STEP: CallWorkflowStep = {
  uid: 'stptoken',
  id: 'token',
  requestUid: 'reqtoken',
  captures: [{ uid: 'capacces', name: 'access', extractor: { kind: 'json-path', path: '$.access_token' } }],
};

const PROFILE_STEP: WorkflowStep = {
  uid: 'stpprofl',
  id: 'profile',
  requestUid: 'reqprofl',
  dependsOn: ['token'],
  captures: [{ uid: 'capname0', name: 'name', extractor: { kind: 'json-path', path: '$.name' } }],
};

function makeWorkflow(steps: WorkflowStep[]): LiveWorkflow {
  return {
    schemaVersion: 5,
    uid: WORKFLOW_UID,
    path: `live-workflows/tokens-${WORKFLOW_UID}`,
    name: 'Tokens',
    steps,
    refresh: { kind: 'manual' },
    enabled: true,
    published: true,
  };
}

const WORKFLOW = makeWorkflow([TOKEN_STEP, PROFILE_STEP]);

async function seedRequests(): Promise<void> {
  for (const request of [
    makeRequest('reqtoken', 'token', 'POST', TOKEN_URL),
    makeRequest('reqprofl', 'profile', 'GET', PROFILE_URL),
  ]) {
    const ctx = nextSwMutatorContextForWorkspace(WORKSPACE);
    if (!ctx) throw new Error('no sync service for the workspace');
    await applySyncRequest({ type: 'oh.sync.apply', batch: buildAddBatch(request, ctx, null).batch }, 'person');
  }
}

// ── This device: the desktop app's record, the server's, the settings ─

const TEAM_WORKSPACE: ExtensionWorkspace = {
  schemaVersion: 5,
  id: WORKSPACE,
  kind: 'personal',
  name: 'Tokens',
  sortIndex: 0,
  createdAt: NOW,
  updatedAt: NOW,
  orgId: ACME.id,
};

function backend(id: string, url: string): BackendConnection {
  return {
    id,
    label: '',
    url,
    authToken: 'oh_token',
    autoConnect: true,
    enabled: true,
    addedAt: NOW,
    lastConnectedAt: null,
  };
}

type Wire = 'up' | 'down';

function report(backendId: string, wire: Wire): void {
  reportBackendSyncStatus(
    backendId,
    wire === 'up' ? { state: 'green', message: 'Connected' } : { state: 'red', message: 'Disconnected' },
  );
}

/** The device paired with the desktop app and joined to the server, the workspace's Org the server's. */
async function joinBoth(wires: { app: Wire; server: Wire }): Promise<void> {
  await hostStorage.set(OH.backends, [
    backend(APP, 'ws://127.0.0.1:8137'),
    backend(SERVER, 'wss://sync.openheaders.io'),
  ]);
  await hostStorage.set(OH.joinedOrgs, [{ org: ACME, backendId: SERVER }]);
  await refreshBackendsFromHostStorage();
  await refreshIdentitySnapshotFromHostStorage();
  far.workspace = TEAM_WORKSPACE;
  report(APP, wires.app);
  report(SERVER, wires.server);
}

const BOTH_UP = { app: 'up', server: 'up' } as const;

const pick = (role: ExecutionPlaceRole): Promise<void> =>
  hostStorage.set(wsKeys(WORKSPACE).executionPlaces, { [WORKFLOW_UID]: role });

const run = (workflow: LiveWorkflow = WORKFLOW): Promise<void> =>
  liveChainAdapter.refreshWorkflow({ workspaceId: WORKSPACE, workflow, environmentId: null, trigger: 'schedule' });

const cache = () => getWorkflowRunCache(WORKFLOW_UID, null, WORKSPACE);

const BOTH_CALLS = [`POST ${TOKEN_URL}`, `GET ${PROFILE_URL}`];
const through = (backendId: string): string[] => BOTH_CALLS.map((call) => `${backendId} ${WORKSPACE} ${call}`);
const BOTH_CAPTURES = { token: { access: 't-1' }, profile: { name: 'John Doe' } };

beforeEach(async () => {
  installBackingStorage();
  __initSyncServiceForTests(WORKSPACE);
  __clearBackendsForTests();
  __resetSyncStatusAggregateForTests();
  clearIdentitySnapshot();
  await ensureSyntheticIdentity({ hostKind: 'browser', now: NOW });
  // Signed in: a case seeds its requests as the host's own person, and the door refuses nobody's write.
  await refreshIdentitySnapshotFromHostStorage();
  far.calls.length = 0;
  far.headerNames.length = 0;
  far.wire = placeWire;
  far.workspace = null;
  fetched = [];
  marks = [];
  vi.stubGlobal('fetch', ownFetch);
  await bootstrapSettings();
  await seedRequests();
  installWorkflowRunPlaces();
});

afterEach(() => {
  setWorkflowRunPlaces(null);
  resetSetting('requests.executionPlace');
  resetSetting('requests.allowServerExecution');
  disposeSyncService();
});

// ── The runs ────────────────────────────────────────────────────────

describe('no pick, and Settings at Automatic', () => {
  it("sends every Call by the worker's own fetch, each marked, whatever is connected", async () => {
    await run();
    await joinBoth(BOTH_UP);
    await run();

    expect(far.calls).toEqual([]);
    expect(fetched).toEqual([...BOTH_CALLS, ...BOTH_CALLS]);
    expect(marks).toEqual([WORKFLOW_UID, WORKFLOW_UID, WORKFLOW_UID, WORKFLOW_UID]);
    expect((await cache())?.stepCaptures).toEqual(BOTH_CAPTURES);
  });
});

describe('the desktop app picked for the workflow', () => {
  it("sends every Call through the app's record, under the workspace, unmarked, and commits the run", async () => {
    await joinBoth(BOTH_UP);
    await pick('desktop-app');

    await run();

    expect(far.calls).toEqual(through(APP));
    expect(fetched).toEqual([]);
    expect(far.headerNames.flat()).not.toContain(LIVE_BYPASS_HEADER.toLowerCase());
    expect((await cache())?.stepCaptures).toEqual(BOTH_CAPTURES);
  });

  it('refuses the run before its first step while the app is not connected, and sends nothing from here', async () => {
    await joinBoth({ app: 'down', server: 'up' });
    await pick('desktop-app');

    await expect(run()).rejects.toMatchObject({
      name: 'ChainRefreshError',
      message: DESKTOP_DOWN,
      failedStepId: 'token',
      failedPhase: 'unsupported',
    });

    expect(far.calls).toEqual([]);
    expect(fetched).toEqual([]);
    const row = await cache();
    expect(row?.lastErrorStepId).toBe('token');
    expect(row?.lastErrorMessage).toBe(DESKTOP_DOWN);
  });
});

describe("the workspace's server picked for the workflow", () => {
  it("sends every Call through the server's record, under the workspace", async () => {
    await joinBoth(BOTH_UP);
    await pick('workspace-server');

    await run();

    expect(far.calls).toEqual(through(SERVER));
    expect(fetched).toEqual([]);
    expect((await cache())?.stepCaptures).toEqual(BOTH_CAPTURES);
  });

  it('refuses the run while the server is not connected', async () => {
    await joinBoth({ app: 'up', server: 'down' });
    await pick('workspace-server');

    await expect(run()).rejects.toMatchObject({ message: SERVER_DOWN, failedStepId: 'token' });

    expect(far.calls).toEqual([]);
    expect(fetched).toEqual([]);
  });

  it("refuses the run where this device's settings keep requests off a server", async () => {
    await joinBoth(BOTH_UP);
    await pick('workspace-server');
    setSetting('requests.allowServerExecution', false);

    await expect(run()).rejects.toMatchObject({ message: SERVER_OFF, failedStepId: 'token' });

    expect(far.calls).toEqual([]);
    expect(fetched).toEqual([]);
  });
});

describe('the Settings row "Execution place"', () => {
  it('is followed by a workflow with no pick of its own', async () => {
    await joinBoth(BOTH_UP);
    setSetting('requests.executionPlace', 'desktop-app');

    await run();

    expect(far.calls).toEqual(through(APP));
    expect(fetched).toEqual([]);
  });

  it('refuses that workflow while the place it names is not connected', async () => {
    await joinBoth({ app: 'down', server: 'up' });
    setSetting('requests.executionPlace', 'desktop-app');

    await expect(run()).rejects.toMatchObject({ message: DESKTOP_DOWN });

    expect(far.calls).toEqual([]);
    expect(fetched).toEqual([]);
  });

  it("gives way to the workflow's own pick", async () => {
    await joinBoth(BOTH_UP);
    setSetting('requests.executionPlace', 'workspace-server');
    await pick('here');

    await run();

    expect(far.calls).toEqual([]);
    expect(fetched).toEqual(BOTH_CALLS);
  });
});

describe('a run and its place', () => {
  const AT_APP: WorkflowRunPlace = {
    place: 'desktop-app',
    placeName: null,
    state: 'ready',
    reason: { kind: 'delegated', role: 'desktop-app', knobs: [], secretManagers: 0 },
    target: { backendId: APP },
  };

  function installCounted() {
    const placeFor = vi.fn(async () => AT_APP);
    const requestTransportAt = vi.fn((backendId: string, workspaceId: string) =>
      createDelegatingRequestTransport({ wire: placeWire(backendId), workspaceId }),
    );
    setWorkflowRunPlaces({ placeFor, requestTransportAt });
    return { placeFor, requestTransportAt };
  }

  it('asks its place once, and one transport for all of its Calls', async () => {
    const { placeFor, requestTransportAt } = installCounted();

    await run();

    expect(placeFor).toHaveBeenCalledExactlyOnceWith(WORKSPACE, WORKFLOW);
    expect(requestTransportAt).toHaveBeenCalledExactlyOnceWith(APP, WORKSPACE);
    expect(far.calls).toEqual(through(APP));
  });

  it('asks no place again where a fire hands its own read in, and answers a fire the place it would run at', async () => {
    const { placeFor, requestTransportAt } = installCounted();

    expect(await liveChainAdapter.runPlaceFor?.(WORKSPACE, WORKFLOW)).toBe(AT_APP);
    placeFor.mockClear();
    await liveChainAdapter.refreshWorkflow({
      workspaceId: WORKSPACE,
      workflow: WORKFLOW,
      environmentId: null,
      trigger: 'schedule',
      place: AT_APP,
    });

    expect(placeFor).not.toHaveBeenCalled();
    expect(requestTransportAt).toHaveBeenCalledExactlyOnceWith(APP, WORKSPACE);
    expect(far.calls).toEqual(through(APP));
  });

  it('asks no place for a workflow that holds a session step: it is refused here as before', async () => {
    const { placeFor } = installCounted();
    const listen: WorkflowStep = {
      uid: 'stplistn',
      id: 'probe',
      action: 'listen',
      sessionRequestUid: 'mqttprob',
      timeoutMs: 5_000,
      captures: [],
    };

    await expect(run(makeWorkflow([listen, TOKEN_STEP]))).rejects.toMatchObject({
      message: 'Step "probe" needs a newer version of OpenHeaders (action "listen").',
      failedStepId: 'probe',
    });

    expect(placeFor).not.toHaveBeenCalled();
    expect(far.calls).toEqual([]);
    expect(fetched).toEqual([]);
  });

  it("sends by the worker's own fetch where no reader is installed, whatever is saved", async () => {
    setWorkflowRunPlaces(null);
    await joinBoth(BOTH_UP);
    await pick('workspace-server');

    await run();

    expect(far.calls).toEqual([]);
    expect(fetched).toEqual(BOTH_CALLS);
  });
});

describe('a Call of a run that lives in the workbench page', () => {
  /** One Call as the page hands it over, sent once the page noted its leave. */
  async function pageCall(callId: string, backendId?: string) {
    const calling = callPageRunStep({
      callId,
      workspaceId: WORKSPACE,
      workflowUid: WORKFLOW_UID,
      environmentId: null,
      step: TOKEN_STEP,
      stepCaptures: {},
      ...(backendId !== undefined ? { executionPlace: { backendId } } : {}),
    });
    await vi.waitFor(() => expect(ackPageRunStepLeave(callId)).toBe(true));
    return calling;
  }

  it('goes through the backend the page named, under the workspace, unmarked — the page resolved the place, not this worker', async () => {
    await joinBoth(BOTH_UP);
    await pick('here');

    expect(await pageCall('call-1', SERVER)).toMatchObject({ success: true, response: { status: 200 } });

    expect(far.calls).toEqual([`${SERVER} ${WORKSPACE} POST ${TOKEN_URL}`]);
    expect(far.headerNames.flat()).not.toContain(LIVE_BYPASS_HEADER.toLowerCase());
    expect(fetched).toEqual([]);
  });

  it("goes by the worker's own fetch, marked, when the page named no place — whatever is saved here", async () => {
    await joinBoth(BOTH_UP);
    await pick('workspace-server');

    expect(await pageCall('call-1')).toMatchObject({ success: true, response: { status: 200 } });

    expect(far.calls).toEqual([]);
    expect(fetched).toEqual([`POST ${TOKEN_URL}`]);
    expect(marks).toEqual([WORKFLOW_UID]);
  });
});
