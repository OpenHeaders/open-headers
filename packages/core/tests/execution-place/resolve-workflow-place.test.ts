/**
 * The place reader for a workflow: one place for every step's
 * connection, read as the meet of what each step's request would be
 * told. A one-step workflow is its request, case for case; the rest pins
 * the reboot scenario — an HTTP call, then a Listen on a raw TCP broker —
 * on each host.
 */

import { describe, expect, it } from 'vitest';
import {
  type DesktopCompanionState,
  type ExecutionPlaceFacts,
  type ExecutionPlaceMarkers,
  type ExecutionPlacePreference,
  resolveExecutionPlace,
  resolveExecutionPlaceRoster,
  resolveWorkflowExecutionPlace,
  resolveWorkflowExecutionPlaceRoster,
  resolveWorkflowPlaceFromFacts,
  type WorkflowPlaceInput,
  type WorkflowStepNeed,
  workflowStepNeeds,
} from '../../src/execution-place';
import type { WorkflowStep } from '../../src/types/live';

const EXTENSION: ExecutionPlaceMarkers = {
  requestRuntime: 'browser',
  remoteRequestDispatch: null,
  delegatedGrpcDispatch: true,
  wsPageSession: true,
  mqttPageSession: true,
  delegatedRequestDispatch: true,
  delegatedSessionDispatch: true,
};
/** The desktop app with its legs toward a server. */
const DESKTOP: ExecutionPlaceMarkers = {
  requestRuntime: 'node',
  remoteRequestDispatch: null,
  delegatedGrpcDispatch: true,
  wsPageSession: false,
  mqttPageSession: false,
  delegatedRequestDispatch: true,
  delegatedSessionDispatch: true,
};
const WEB: ExecutionPlaceMarkers = { ...DESKTOP, remoteRequestDispatch: 'Acme' };
/** A browser surface with no page-realm socket and no leg. */
const BARE_BROWSER: ExecutionPlaceMarkers = {
  ...EXTENSION,
  delegatedGrpcDispatch: false,
  wsPageSession: false,
  mqttPageSession: false,
  delegatedRequestDispatch: false,
  delegatedSessionDispatch: false,
};

const SERVER_UP = { workspaceServer: { name: 'Acme', connected: true } };
const SERVER_DOWN = { workspaceServer: { name: 'Acme', connected: false } };

const CALL: WorkflowStepNeed = { kind: 'http' };
const LISTEN_TCP: WorkflowStepNeed = { kind: 'mqtt', mqttTransport: 'tcp' };
const LISTEN_WS: WorkflowStepNeed = { kind: 'mqtt', mqttTransport: 'websocket' };
const REBOOT_AND_CONFIRM = [CALL, LISTEN_TCP];

type Device = Omit<WorkflowPlaceInput, 'needs'>;

function device(
  markers: ExecutionPlaceMarkers,
  desktopApp: DesktopCompanionState = 'not-connected',
  extra: Partial<Device> = {},
): Device {
  return { markers, desktopApp, desktopAppLaunchable: true, ...extra };
}

function resolve(needs: readonly WorkflowStepNeed[], on: Device) {
  return resolveWorkflowExecutionPlace({ needs, ...on });
}

function roster(needs: readonly WorkflowStepNeed[], on: Device) {
  return resolveWorkflowExecutionPlaceRoster({ needs, ...on });
}

describe('a workflow of one step', () => {
  it("resolves exactly as that step's request, on every host, connection and pick", () => {
    const hosts = [EXTENSION, DESKTOP, WEB, BARE_BROWSER];
    const apps: readonly DesktopCompanionState[] = [
      'connected',
      'connecting',
      'not-connected',
      'off',
      'installed-not-connected',
      'not-installed',
      'unknown',
    ];
    const servers = [{}, SERVER_UP, SERVER_DOWN];
    const switches = [{}, { serverAllowed: false }];
    const steps: readonly WorkflowStepNeed[] = [
      CALL,
      LISTEN_TCP,
      LISTEN_WS,
      { kind: 'mqtt', mqttTransport: 'unknown' },
      { kind: 'graphql-query' },
      { kind: 'graphql-subscription' },
      { kind: 'websocket' },
      { kind: 'grpc' },
    ];
    const picks: readonly (ExecutionPlacePreference | undefined)[] = [
      undefined,
      'auto',
      'here',
      'desktop-app',
      'workspace-server',
    ];
    let compared = 0;
    for (const markers of hosts) {
      for (const desktopApp of apps) {
        for (const desktopAppLaunchable of [true, false]) {
          for (const server of servers) {
            for (const serverSwitch of switches) {
              for (const step of steps) {
                for (const pick of picks) {
                  const on: Device = {
                    markers,
                    desktopApp,
                    desktopAppLaunchable,
                    ...server,
                    ...serverSwitch,
                    ...(pick !== undefined ? { preference: pick } : {}),
                  };
                  expect(resolve([step], on)).toEqual(resolveExecutionPlace({ ...on, ...step }));
                  expect(roster([step], on)).toEqual(resolveExecutionPlaceRoster({ ...on, ...step }));
                  compared += 1;
                }
              }
            }
          }
        }
      }
    }
    expect(compared).toBe(4 * 7 * 2 * 3 * 2 * 8 * 5);
  });

  it('a workflow of HTTP calls is one HTTP request, however many calls', () => {
    for (const on of [
      device(EXTENSION, 'connected', SERVER_UP),
      device(DESKTOP, 'unknown', SERVER_UP),
      device(WEB, 'unknown', SERVER_UP),
    ]) {
      expect(resolve([CALL, CALL, CALL], on)).toEqual(resolveExecutionPlace({ ...on, kind: 'http' }));
      expect(roster([CALL, CALL, CALL], on)).toEqual(resolveExecutionPlaceRoster({ ...on, kind: 'http' }));
    }
  });

  it('a workflow that opens no connection asks what a Call would', () => {
    const on = device(EXTENSION, 'connected', SERVER_UP);
    expect(resolve([], on)).toEqual(resolveExecutionPlace({ ...on, kind: 'http' }));
    expect(roster([], on)).toEqual(resolveExecutionPlaceRoster({ ...on, kind: 'http' }));
  });
});

describe('a call and a Listen on a raw TCP broker — the browser extension', () => {
  it('Automatic is the desktop app when it is connected, the server beside it', () => {
    expect(resolve(REBOOT_AND_CONFIRM, device(EXTENSION, 'connected', SERVER_UP))).toEqual({
      place: 'desktop-app',
      placeName: null,
      state: 'ready',
      reason: { kind: 'delegated', role: 'desktop-app', knobs: [], secretManagers: 0 },
      cta: null,
      alternatives: ['workspace-server'],
      serverName: 'Acme',
    });
  });

  it('Automatic is the server alone when the desktop app is not connected', () => {
    expect(resolve(REBOOT_AND_CONFIRM, device(EXTENSION, 'not-connected', SERVER_UP))).toEqual({
      place: 'workspace-server',
      placeName: 'Acme',
      state: 'ready',
      reason: { kind: 'delegated', role: 'workspace-server', knobs: [], secretManagers: 0 },
      cta: null,
      alternatives: [],
      serverName: 'Acme',
    });
  });

  it('with no place connected it needs the desktop app, with the ladder rung of its state', () => {
    const rungs: readonly [DesktopCompanionState, string | null][] = [
      ['not-installed', 'download-desktop-app'],
      ['installed-not-connected', 'connect-desktop-app'],
      ['not-connected', 'launch-desktop-app'],
      ['connecting', null],
    ];
    for (const [desktopApp, cta] of rungs) {
      expect(resolve(REBOOT_AND_CONFIRM, device(EXTENSION, desktopApp))).toEqual({
        place: 'desktop-app',
        placeName: null,
        state: 'needs-companion',
        reason: { kind: 'tcp-scheme' },
        cta,
        alternatives: [],
      });
    }
  });

  it('here is not a row: the Listen cannot open there, and the row says so in the reader own reason', () => {
    expect(roster(REBOOT_AND_CONFIRM, device(EXTENSION, 'connected', SERVER_UP))).toEqual([
      { role: 'here', available: false, reason: 'kind-not-here', cta: null },
      { role: 'desktop-app', available: true, reason: null, cta: null },
      { role: 'workspace-server', available: true, reason: null, cta: null },
    ]);
  });

  it('a pick of here is named as unavailable, never replaced', () => {
    expect(resolve(REBOOT_AND_CONFIRM, device(EXTENSION, 'connected', { ...SERVER_UP, preference: 'here' }))).toEqual({
      place: 'here',
      placeName: null,
      state: 'unsupported',
      reason: { kind: 'preference-unavailable', preferred: 'here' },
      cta: null,
      alternatives: ['desktop-app', 'workspace-server'],
      serverName: 'Acme',
    });
  });

  it('a pick of the desktop app while it is down keeps the pick and offers its rung', () => {
    expect(
      resolve(REBOOT_AND_CONFIRM, device(EXTENSION, 'not-connected', { ...SERVER_UP, preference: 'desktop-app' })),
    ).toEqual({
      place: 'desktop-app',
      placeName: null,
      state: 'unsupported',
      reason: { kind: 'preference-unavailable', preferred: 'desktop-app' },
      cta: 'launch-desktop-app',
      alternatives: ['workspace-server'],
      serverName: 'Acme',
    });
  });

  it('a pick every step honours is taken, with the other places on offer', () => {
    expect(
      resolve(REBOOT_AND_CONFIRM, device(EXTENSION, 'connected', { ...SERVER_UP, preference: 'workspace-server' })),
    ).toEqual({
      place: 'workspace-server',
      placeName: 'Acme',
      state: 'ready',
      reason: { kind: 'delegated', role: 'workspace-server', knobs: [], secretManagers: 0 },
      cta: null,
      alternatives: ['desktop-app'],
      serverName: 'Acme',
    });
  });

  it('a server that is down is not a place for any step', () => {
    const on = device(EXTENSION, 'connected', SERVER_DOWN);
    expect(resolve(REBOOT_AND_CONFIRM, on).alternatives).toEqual([]);
    expect(roster(REBOOT_AND_CONFIRM, on)[2]).toEqual({
      role: 'workspace-server',
      available: false,
      reason: 'server-not-connected',
      cta: null,
    });
  });
});

describe("this device's server switch", () => {
  const off = { ...SERVER_UP, serverAllowed: false };

  it('withholds the server from Automatic', () => {
    expect(resolve(REBOOT_AND_CONFIRM, device(EXTENSION, 'not-connected', off))).toEqual({
      place: 'desktop-app',
      placeName: null,
      state: 'needs-companion',
      reason: { kind: 'tcp-scheme' },
      cta: 'launch-desktop-app',
      alternatives: [],
      serverName: 'Acme',
    });
  });

  it('answers a pick of the server by naming the switch', () => {
    expect(
      resolve(REBOOT_AND_CONFIRM, device(EXTENSION, 'connected', { ...off, preference: 'workspace-server' })),
    ).toEqual({
      place: 'workspace-server',
      placeName: 'Acme',
      state: 'unsupported',
      reason: { kind: 'server-off' },
      cta: null,
      alternatives: ['desktop-app'],
      serverName: 'Acme',
    });
  });

  it('says so on the server row', () => {
    expect(roster(REBOOT_AND_CONFIRM, device(EXTENSION, 'not-connected', off))).toEqual([
      { role: 'here', available: false, reason: 'kind-not-here', cta: null },
      { role: 'desktop-app', available: false, reason: 'desktop-not-running', cta: 'launch-desktop-app' },
      { role: 'workspace-server', available: false, reason: 'server-off', cta: null },
    ]);
  });
});

describe('a Listen a page can open', () => {
  it('runs here with its call, every connected place on offer', () => {
    expect(resolve([CALL, LISTEN_WS], device(EXTENSION, 'connected', SERVER_UP))).toEqual({
      place: 'here',
      placeName: null,
      state: 'ready',
      reason: { kind: 'runs-here-browser' },
      cta: null,
      alternatives: ['desktop-app', 'workspace-server'],
      serverName: 'Acme',
    });
  });

  it("carries its first step's reason where every step runs", () => {
    expect(resolve([LISTEN_WS, CALL], device(EXTENSION, 'connected')).reason).toEqual({
      kind: 'runs-here-page-realm',
      knobs: [],
    });
  });

  it('on a browser surface with no socket of its own, no place runs it', () => {
    expect(resolve([CALL, LISTEN_WS], device(BARE_BROWSER, 'connected', SERVER_UP))).toEqual({
      place: 'desktop-app',
      placeName: null,
      state: 'unsupported',
      reason: { kind: 'no-runtime' },
      cta: null,
      alternatives: [],
      serverName: 'Acme',
    });
  });
});

describe('the desktop app', () => {
  it('runs every step here, the server beside it', () => {
    expect(resolve(REBOOT_AND_CONFIRM, device(DESKTOP, 'unknown', SERVER_UP))).toEqual({
      place: 'here',
      placeName: null,
      state: 'ready',
      reason: { kind: 'runs-here' },
      cta: null,
      alternatives: ['workspace-server'],
      serverName: 'Acme',
    });
    expect(roster(REBOOT_AND_CONFIRM, device(DESKTOP, 'unknown', SERVER_UP))).toEqual([
      { role: 'here', available: true, reason: null, cta: null },
      { role: 'workspace-server', available: true, reason: null, cta: null },
    ]);
  });
});

describe('a served tab', () => {
  it('has its one server, under the two discovery rows', () => {
    const on = device(WEB, 'unknown', SERVER_UP);
    expect(resolve(REBOOT_AND_CONFIRM, on)).toEqual({
      place: 'workspace-server',
      placeName: 'Acme',
      state: 'ready',
      reason: { kind: 'delegated', role: 'workspace-server', knobs: [], secretManagers: 0 },
      cta: null,
      alternatives: [],
      serverName: 'Acme',
    });
    expect(roster(REBOOT_AND_CONFIRM, on)).toEqual([
      { role: 'here', available: false, reason: 'in-extension', cta: 'install-extension' },
      { role: 'desktop-app', available: false, reason: 'in-desktop-app', cta: 'download-desktop-app' },
      { role: 'workspace-server', available: true, reason: null, cta: null },
    ]);
  });

  it('whose Connect honours no place cannot run a Listen, and its server row says so', () => {
    const on = device({ ...WEB, delegatedSessionDispatch: false }, 'unknown', SERVER_UP);
    expect(resolve(REBOOT_AND_CONFIRM, on)).toEqual({
      place: 'workspace-server',
      placeName: 'Acme',
      state: 'unsupported',
      reason: { kind: 'session-not-forwarded', name: 'Acme' },
      cta: null,
      alternatives: [],
      serverName: 'Acme',
    });
    expect(roster(REBOOT_AND_CONFIRM, on)[2]).toEqual({
      role: 'workspace-server',
      available: false,
      reason: 'not-forwarded',
      cta: null,
    });
  });
});

describe('steps that each run somewhere and nowhere together', () => {
  it('name the first step own place as the one another cannot honour', () => {
    // No host declares this today: a call this surface sends only from
    // here, and a Listen only the desktop app opens.
    const split: ExecutionPlaceMarkers = { ...EXTENSION, delegatedRequestDispatch: false };
    expect(resolve(REBOOT_AND_CONFIRM, device(split, 'connected'))).toEqual({
      place: 'here',
      placeName: null,
      state: 'unsupported',
      reason: { kind: 'preference-unavailable', preferred: 'here' },
      cta: null,
      alternatives: [],
    });
  });
});

describe('what a place away from here is handed', () => {
  const handed = { secretManagerReferences: 2, delegationKnobs: ['cookieJar'] as const };

  it('a picked server is named the secret-manager values and the cookie jar left behind', () => {
    const on = device(EXTENSION, 'connected', { ...SERVER_UP, ...handed, preference: 'workspace-server' });
    expect(resolve([CALL, CALL], on).reason).toEqual({
      kind: 'delegated',
      role: 'workspace-server',
      knobs: ['cookieJar'],
      secretManagers: 2,
    });
  });

  it('whichever step answers carries them: a Listen first, at Automatic', () => {
    const on = device(EXTENSION, 'connected', { ...SERVER_UP, ...handed });
    expect(resolve([LISTEN_TCP, CALL], on).reason).toEqual({
      kind: 'delegated',
      role: 'desktop-app',
      knobs: ['cookieJar'],
      secretManagers: 2,
    });
  });

  it('a workflow that runs here hands nothing to name', () => {
    const on = device(EXTENSION, 'connected', { ...SERVER_UP, ...handed });
    expect(resolve([CALL, LISTEN_WS], on).reason).toEqual({ kind: 'runs-here-browser' });
  });

  it('a served tab names them toward its one server', () => {
    const on = device(WEB, 'unknown', { ...SERVER_UP, ...handed });
    expect(resolve(REBOOT_AND_CONFIRM, on).reason).toEqual({
      kind: 'delegated',
      role: 'workspace-server',
      knobs: ['cookieJar'],
      secretManagers: 2,
    });
  });
});

describe('workflowStepNeeds', () => {
  const steps: WorkflowStep[] = [
    { uid: 'stplistn', id: 'probe', action: 'listen', sessionRequestUid: 'mqttprob', timeoutMs: 5_000, captures: [] },
    { uid: 'stpreboo', id: 'reboot', requestUid: 'reqreboo', captures: [] },
    { uid: 'stpsendx', id: 'tell', action: 'send', on: 'probe', captures: [] },
    {
      uid: 'stpexpct',
      id: 'status',
      action: 'expect',
      on: 'probe',
      after: 'reboot',
      match: [],
      timeoutMs: 5_000,
      captures: [],
    },
    { uid: 'stpfutur', id: 'later', action: 'not-known-yet' },
  ];

  it('a Call asks an HTTP send, a Listen its request scheme, the rest nothing', () => {
    const urls: Record<string, string> = { mqttprob: 'mqtts://broker.openheaders.io:8883' };
    expect(workflowStepNeeds({ steps }, (uid) => urls[uid])).toEqual([
      { kind: 'mqtt', mqttTransport: 'tcp' },
      { kind: 'http' },
    ]);
    expect(workflowStepNeeds({ steps }, () => 'wss://broker.openheaders.io/mqtt')[0]).toEqual({
      kind: 'mqtt',
      mqttTransport: 'websocket',
    });
  });

  it('a Listen whose request is gone reads as a URL that does not parse', () => {
    expect(workflowStepNeeds({ steps }, () => undefined)[0]).toEqual({ kind: 'mqtt', mqttTransport: 'unknown' });
  });
});

describe('resolveWorkflowPlaceFromFacts', () => {
  const facts: ExecutionPlaceFacts = {
    markers: EXTENSION,
    desktopApp: 'connected',
    desktopAppLaunchable: true,
    desktopAppBackendId: 'backend-app',
    server: { backendId: 'backend-acme', name: 'Acme', connected: true },
    serverAllowed: true,
    serverSendOffered: true,
  };

  it("names the place's backend by its id, and nothing where every step runs here", () => {
    expect(resolveWorkflowPlaceFromFacts(facts, { needs: REBOOT_AND_CONFIRM }).target).toEqual({
      backendId: 'backend-app',
    });
    expect(
      resolveWorkflowPlaceFromFacts(facts, { needs: REBOOT_AND_CONFIRM, preference: 'workspace-server' }).target,
    ).toEqual({ backendId: 'backend-acme' });
    expect(resolveWorkflowPlaceFromFacts(facts, { needs: [CALL] }).target).toBeNull();
  });

  it('names nothing for a pick no step can honour', () => {
    const resolved = resolveWorkflowPlaceFromFacts(
      { ...facts, desktopApp: 'not-connected' },
      { needs: REBOOT_AND_CONFIRM, preference: 'desktop-app' },
    );
    expect(resolved.state).toBe('unsupported');
    expect(resolved.target).toBeNull();
  });

  it('carries the workflow rows, the server switch read from the facts', () => {
    const resolved = resolveWorkflowPlaceFromFacts({ ...facts, serverAllowed: false }, { needs: REBOOT_AND_CONFIRM });
    expect(resolved.place).toBe('desktop-app');
    expect(resolved.roster.map((row) => [row.role, row.reason])).toEqual([
      ['here', 'kind-not-here'],
      ['desktop-app', null],
      ['workspace-server', 'server-off'],
    ]);
  });

  it('leaves the server out of every step where the person is not offered it for a send', () => {
    const notOffered = { ...facts, serverSendOffered: false };
    const resolved = resolveWorkflowPlaceFromFacts(notOffered, { needs: REBOOT_AND_CONFIRM });
    expect(resolved.place).toBe('desktop-app');
    expect(resolved.alternatives).toEqual([]);
    expect(resolved.roster.map((row) => [row.role, row.reason])).toEqual([
      ['here', 'kind-not-here'],
      ['desktop-app', null],
    ]);
    const picked = resolveWorkflowPlaceFromFacts(notOffered, { needs: [CALL], preference: 'workspace-server' });
    expect(picked.state).toBe('unsupported');
    expect(picked.reason).toEqual({ kind: 'preference-unavailable', preferred: 'workspace-server' });
    expect(picked.target).toBeNull();
  });

  it('hands the reader what the workflow sends: the count and the knobs', () => {
    const resolved = resolveWorkflowPlaceFromFacts(facts, {
      needs: [CALL],
      preference: 'workspace-server',
      secretManagerReferences: 1,
      delegationKnobs: ['cookieJar'],
    });
    expect(resolved.reason).toEqual({
      kind: 'delegated',
      role: 'workspace-server',
      knobs: ['cookieJar'],
      secretManagers: 1,
    });
  });

  it("names nothing on a served tab: its one wire is its seam's", () => {
    const resolved = resolveWorkflowPlaceFromFacts(
      { ...facts, markers: WEB, desktopApp: 'unknown', desktopAppBackendId: null },
      { needs: REBOOT_AND_CONFIRM },
    );
    expect(resolved.place).toBe('workspace-server');
    expect(resolved.state).toBe('ready');
    expect(resolved.target).toBeNull();
  });
});
