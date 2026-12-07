/**
 * resolveExecutionPlace — the whole matrix of the Execution Place plan
 * pinned as TODAY'S truth (S1: no new wire; S2: the HTTP legs). Rows
 * marked "flips at Phase D/W" change their pin with that phase; the
 * pin is the record.
 */

import { describe, expect, it } from 'vitest';
import {
  type DesktopCompanionState,
  type ExecutionPlaceMarkers,
  type ExecutionRequestKind,
  executionPlaceChoices,
  isSessionKind,
  mqttTransportOf,
  resolveExecutionPlace,
  resolveExecutionPlaceRoster,
} from '../../src/execution-place';

const EXTENSION: ExecutionPlaceMarkers = {
  requestRuntime: 'browser',
  remoteRequestDispatch: null,
  delegatedGrpcDispatch: true,
  wsPageSession: true,
  mqttPageSession: true,
  delegatedRequestDispatch: true,
  delegatedSessionDispatch: true,
};
/** The desktop renderer until its main process carries the leg toward a server. */
const DESKTOP: ExecutionPlaceMarkers = {
  requestRuntime: 'node',
  remoteRequestDispatch: null,
  delegatedGrpcDispatch: false,
  wsPageSession: false,
  mqttPageSession: false,
  delegatedRequestDispatch: false,
  delegatedSessionDispatch: false,
};
const SERVER_UP = { workspaceServer: { name: 'Acme', connected: true } };
const SERVER_DOWN = { workspaceServer: { name: 'Acme', connected: false } };
/** The web tab since Phase W: its serving place, the HTTP send and the sessions delegated to it. */
const WEB: ExecutionPlaceMarkers = {
  ...DESKTOP,
  remoteRequestDispatch: 'Acme',
  delegatedRequestDispatch: true,
  delegatedSessionDispatch: true,
  delegatedGrpcDispatch: true,
};
/** A browser surface without the workbench's page-realm sockets. */
const BARE_BROWSER: ExecutionPlaceMarkers = {
  ...EXTENSION,
  delegatedGrpcDispatch: false,
  wsPageSession: false,
  mqttPageSession: false,
  delegatedRequestDispatch: false,
  delegatedSessionDispatch: false,
};

const KINDS: readonly ExecutionRequestKind[] = [
  'http',
  'graphql-query',
  'graphql-subscription',
  'grpc',
  'websocket',
  'mqtt',
];

function resolve(
  kind: ExecutionRequestKind,
  markers: ExecutionPlaceMarkers,
  desktopApp: DesktopCompanionState = 'not-connected',
  extra: Partial<Parameters<typeof resolveExecutionPlace>[0]> = {},
) {
  return resolveExecutionPlace({ kind, markers, desktopApp, desktopAppLaunchable: true, ...extra });
}

describe('resolveExecutionPlace — the desktop app (node runtime)', () => {
  it('runs every kind here, whatever the companion state', () => {
    for (const kind of KINDS) {
      for (const desktopApp of ['connected', 'not-installed'] as const) {
        expect(resolve(kind, DESKTOP, desktopApp, { mqttTransport: 'tcp' })).toEqual({
          place: 'here',
          placeName: null,
          state: 'ready',
          reason: { kind: 'runs-here' },
          cta: null,
          alternatives: [],
        });
      }
    }
  });
});

describe('resolveExecutionPlace — the web tab (remote dispatch)', () => {
  it('HTTP and GraphQL query run on the serving place as DELEGATED sends — the tab is the context (Phase W)', () => {
    for (const kind of ['http', 'graphql-query'] as const) {
      expect(resolve(kind, WEB)).toEqual({
        place: 'workspace-server',
        placeName: 'Acme',
        state: 'ready',
        reason: { kind: 'delegated', role: 'workspace-server', knobs: [], secretManagers: 0 },
        cta: null,
        alternatives: [],
      });
    }
    // The tab's knobs the serving socket cannot honour ride the reason.
    expect(resolve('http', WEB, 'connected', { delegationKnobs: ['cookieJar'] }).reason).toEqual({
      kind: 'delegated',
      role: 'workspace-server',
      knobs: ['cookieJar'],
      secretManagers: 0,
    });
  });

  it('the served tab names its place as its workspace server names it, the address only nameless', () => {
    const named = { workspaceServer: { name: 'Access Rig', connected: true } };
    const addressed = { ...WEB, remoteRequestDispatch: '127.0.0.1:19337' };
    expect(resolve('http', addressed, 'connected', named)).toMatchObject({
      placeName: 'Access Rig',
      serverName: 'Access Rig',
    });
    expect(resolve('http', addressed).placeName).toBe('127.0.0.1:19337');
    expect(resolve('websocket', { ...addressed, delegatedSessionDispatch: false }, 'connected', named).reason).toEqual({
      kind: 'session-not-forwarded',
      name: 'Access Rig',
    });
  });

  it('a serving surface whose send does not honour a place keeps the context send, resolved there', () => {
    for (const kind of ['http', 'graphql-query'] as const) {
      expect(resolve(kind, { ...WEB, delegatedRequestDispatch: false })).toEqual({
        place: 'workspace-server',
        placeName: 'Acme',
        state: 'ready',
        reason: { kind: 'context-send', name: 'Acme' },
        cta: null,
        alternatives: [],
      });
    }
  });

  it('gRPC is a delegated call on the served tab too, the one server opening the session', () => {
    expect(resolve('grpc', WEB)).toMatchObject({
      place: 'workspace-server',
      placeName: 'Acme',
      state: 'ready',
      reason: { kind: 'delegated', role: 'workspace-server', knobs: [], secretManagers: 0 },
      alternatives: [],
    });
    expect(resolve('grpc', { ...WEB, delegatedGrpcDispatch: false }).reason).toEqual({
      kind: 'context-send',
      name: 'Acme',
    });
  });

  it('the three session kinds run on the serving place as DELEGATED sessions — the executor in the tab, the tcp dial included (Phase W)', () => {
    for (const kind of ['websocket', 'mqtt', 'graphql-subscription'] as const) {
      for (const mqttTransport of ['websocket', 'tcp'] as const) {
        expect(resolve(kind, WEB, 'connected', { mqttTransport })).toEqual({
          place: 'workspace-server',
          placeName: 'Acme',
          state: 'ready',
          reason: { kind: 'delegated', role: 'workspace-server', knobs: [], secretManagers: 0 },
          cta: null,
          alternatives: [],
        });
      }
    }
  });

  it('a serving surface whose session Connect does not honour a place keeps the honest not-forwarded row', () => {
    for (const kind of ['websocket', 'mqtt', 'graphql-subscription'] as const) {
      expect(resolve(kind, { ...WEB, delegatedSessionDispatch: false }, 'connected', { mqttTransport: 'tcp' })).toEqual(
        {
          place: 'workspace-server',
          placeName: 'Acme',
          state: 'unsupported',
          reason: { kind: 'session-not-forwarded', name: 'Acme' },
          cta: null,
          alternatives: [],
        },
      );
    }
  });
});

describe('resolveExecutionPlace — the extension (browser runtime)', () => {
  it('HTTP and GraphQL query run here in the service worker', () => {
    for (const kind of ['http', 'graphql-query'] as const) {
      expect(resolve(kind, EXTENSION)).toEqual({
        place: 'here',
        placeName: null,
        state: 'ready',
        reason: { kind: 'runs-here-browser' },
        cta: null,
        alternatives: [],
      });
    }
  });

  it('WebSocket, GraphQL subscription and MQTT over ws(s) run here in the page realm, naming the knobs they cannot apply', () => {
    expect(resolve('websocket', EXTENSION, 'not-installed', { inapplicableKnobs: ['headers', 'auth'] })).toEqual({
      place: 'here',
      placeName: null,
      state: 'ready',
      reason: { kind: 'runs-here-page-realm', knobs: ['headers', 'auth'] },
      cta: null,
      alternatives: [],
    });
    expect(resolve('graphql-subscription', EXTENSION).reason).toEqual({ kind: 'runs-here-page-realm', knobs: [] });
    for (const mqttTransport of ['websocket', 'unknown'] as const) {
      expect(
        resolve('mqtt', EXTENSION, 'not-installed', { mqttTransport, inapplicableKnobs: ['sslVerify'] }).reason,
      ).toEqual({
        kind: 'runs-here-page-realm',
        knobs: ['sslVerify'],
      });
    }
  });

  it('gRPC runs DELEGATED on the connected desktop app, the connected server beside it — never here', () => {
    expect(resolve('grpc', EXTENSION, 'connected')).toEqual({
      place: 'desktop-app',
      placeName: null,
      state: 'ready',
      reason: { kind: 'delegated', role: 'desktop-app', knobs: [], secretManagers: 0 },
      cta: null,
      alternatives: [],
    });
    expect(resolve('grpc', EXTENSION, 'connected', SERVER_UP)).toMatchObject({
      place: 'desktop-app',
      reason: { kind: 'delegated', role: 'desktop-app', knobs: [], secretManagers: 0 },
      alternatives: ['workspace-server'],
    });
    expect(resolve('grpc', EXTENSION, 'connected', SERVER_DOWN).alternatives).toEqual([]);
  });

  it("gRPC runs DELEGATED on the workspace's connected server when the desktop app is not connected", () => {
    for (const desktopApp of ['not-connected', 'installed-not-connected', 'not-installed', 'off'] as const) {
      expect(resolve('grpc', EXTENSION, desktopApp, SERVER_UP)).toEqual({
        place: 'workspace-server',
        placeName: 'Acme',
        state: 'ready',
        reason: { kind: 'delegated', role: 'workspace-server', knobs: [], secretManagers: 0 },
        cta: null,
        alternatives: [],
        serverName: 'Acme',
      });
    }
    expect(resolve('grpc', EXTENSION, 'not-connected', SERVER_DOWN).state).toBe('needs-companion');
  });

  it('picking the server for a gRPC invoke with the desktop app connected delegates there, the app beside it', () => {
    expect(resolve('grpc', EXTENSION, 'connected', { ...SERVER_UP, preference: 'workspace-server' })).toMatchObject({
      place: 'workspace-server',
      placeName: 'Acme',
      reason: { kind: 'delegated', role: 'workspace-server', knobs: [], secretManagers: 0 },
      alternatives: ['desktop-app'],
    });
    // The desktop app as a preference with only the server up: no leg
    // honours it — the honest state, the server stays on offer.
    expect(resolve('grpc', EXTENSION, 'not-connected', { ...SERVER_UP, preference: 'desktop-app' })).toMatchObject({
      place: 'desktop-app',
      state: 'unsupported',
      reason: { kind: 'preference-unavailable', preferred: 'desktop-app' },
      alternatives: ['workspace-server'],
    });
  });

  it('gRPC without a connected desktop app needs the companion, with the ladder rung for its state', () => {
    const base = {
      place: 'desktop-app',
      placeName: null,
      state: 'needs-companion',
      reason: { kind: 'companion-required' },
      alternatives: [],
    };
    expect(resolve('grpc', EXTENSION, 'not-connected')).toEqual({ ...base, cta: 'launch-desktop-app' });
    expect(resolve('grpc', EXTENSION, 'not-connected', { desktopAppLaunchable: false })).toEqual({
      ...base,
      cta: null,
    });
    expect(resolve('grpc', EXTENSION, 'installed-not-connected')).toEqual({ ...base, cta: 'connect-desktop-app' });
    expect(resolve('grpc', EXTENSION, 'not-installed')).toEqual({ ...base, cta: 'download-desktop-app' });
    for (const desktopApp of ['connecting', 'off', 'unknown'] as const) {
      expect(resolve('grpc', EXTENSION, desktopApp)).toEqual({ ...base, cta: null });
    }
  });

  it("an mqtt(s):// session with the desktop app connected runs DELEGATED there — the reporter's case (Phase D)", () => {
    expect(resolve('mqtt', EXTENSION, 'connected', { mqttTransport: 'tcp' })).toEqual({
      place: 'desktop-app',
      placeName: null,
      state: 'ready',
      reason: { kind: 'delegated', role: 'desktop-app', knobs: [], secretManagers: 0 },
      cta: null,
      alternatives: [],
    });
    expect(resolve('mqtt', EXTENSION, 'not-connected', { ...SERVER_UP, mqttTransport: 'tcp' })).toEqual({
      place: 'workspace-server',
      placeName: 'Acme',
      state: 'ready',
      reason: { kind: 'delegated', role: 'workspace-server', knobs: [], secretManagers: 0 },
      cta: null,
      alternatives: [],
      serverName: 'Acme',
    });
    expect(resolve('mqtt', EXTENSION, 'connected', { ...SERVER_UP, mqttTransport: 'tcp' }).alternatives).toEqual([
      'workspace-server',
    ]);
  });

  it('an mqtt(s):// session with no eligible place needs the desktop app, with the ladder rung for its state', () => {
    const base = {
      place: 'desktop-app',
      placeName: null,
      state: 'needs-companion',
      reason: { kind: 'tcp-scheme' },
      alternatives: [],
    };
    expect(resolve('mqtt', EXTENSION, 'not-connected', { mqttTransport: 'tcp' })).toEqual({
      ...base,
      cta: 'launch-desktop-app',
    });
    expect(resolve('mqtt', EXTENSION, 'installed-not-connected', { mqttTransport: 'tcp' })).toEqual({
      ...base,
      cta: 'connect-desktop-app',
    });
    expect(resolve('mqtt', EXTENSION, 'not-installed', { mqttTransport: 'tcp' })).toEqual({
      ...base,
      cta: 'download-desktop-app',
    });
  });

  it('the tcp scheme never rides the knobs — the session does not run here at all', () => {
    expect(
      resolve('mqtt', EXTENSION, 'not-connected', { mqttTransport: 'tcp', inapplicableKnobs: ['sslVerify'] }).reason,
    ).toEqual({
      kind: 'tcp-scheme',
    });
    // Delegated, the place applies every knob — none is named.
    expect(
      resolve('mqtt', EXTENSION, 'connected', { mqttTransport: 'tcp', inapplicableKnobs: ['sslVerify'] }).reason,
    ).toEqual({ kind: 'delegated', role: 'desktop-app', knobs: [], secretManagers: 0 });
  });
});

describe('resolveExecutionPlace — a browser surface without the page-realm sockets or the companion seam', () => {
  it('sessions and gRPC are unsupported, needing the desktop app, with no ladder', () => {
    for (const kind of ['websocket', 'graphql-subscription', 'mqtt', 'grpc'] as const) {
      expect(resolve(kind, BARE_BROWSER, 'connected', { mqttTransport: 'websocket' })).toEqual({
        place: 'desktop-app',
        placeName: null,
        state: 'unsupported',
        reason: { kind: 'no-runtime' },
        cta: null,
        alternatives: [],
      });
    }
  });

  it('HTTP and GraphQL query still run here', () => {
    expect(resolve('http', BARE_BROWSER).state).toBe('ready');
    expect(resolve('graphql-query', BARE_BROWSER).place).toBe('here');
  });
});

describe('resolveExecutionPlace — the delegated legs (Phase C)', () => {
  it('HTTP and GraphQL query on the extension offer the connected desktop app and the connected workspace server', () => {
    for (const kind of ['http', 'graphql-query'] as const) {
      expect(resolve(kind, EXTENSION, 'connected', SERVER_UP)).toEqual({
        place: 'here',
        placeName: null,
        state: 'ready',
        reason: { kind: 'runs-here-browser' },
        cta: null,
        alternatives: ['desktop-app', 'workspace-server'],
        serverName: 'Acme',
      });
    }
    expect(resolve('http', EXTENSION, 'connected').alternatives).toEqual(['desktop-app']);
    expect(resolve('http', EXTENSION, 'not-connected', SERVER_UP).alternatives).toEqual(['workspace-server']);
    expect(resolve('http', EXTENSION, 'not-connected', SERVER_DOWN).alternatives).toEqual([]);
  });

  it('a surface whose send does not honour a place never offers a leg it could not honour', () => {
    expect(resolve('http', DESKTOP, 'connected', SERVER_UP).alternatives).toEqual([]);
    expect(resolve('http', BARE_BROWSER, 'connected', SERVER_UP).alternatives).toEqual([]);
  });

  it('a node surface that honours a place offers the server alone — it IS the desktop app', () => {
    expect(resolve('http', { ...DESKTOP, delegatedRequestDispatch: true }, 'connected', SERVER_UP)).toEqual({
      place: 'here',
      placeName: null,
      state: 'ready',
      reason: { kind: 'runs-here' },
      cta: null,
      alternatives: ['workspace-server'],
      serverName: 'Acme',
    });
  });

  it('the ws(s) session kinds offer the same legs as HTTP; gRPC offers the server alone beside the desktop app', () => {
    for (const kind of ['websocket', 'graphql-subscription', 'mqtt'] as const) {
      const resolved = resolve(kind, EXTENSION, 'connected', { ...SERVER_UP, mqttTransport: 'websocket' });
      expect(resolved.place).toBe('here');
      expect(resolved.alternatives).toEqual(['desktop-app', 'workspace-server']);
    }
    expect(resolve('grpc', EXTENSION, 'connected', SERVER_UP).alternatives).toEqual(['workspace-server']);
  });

  it('a surface whose session Connect does not honour a place offers no session leg even when its HTTP send does', () => {
    const markers = { ...EXTENSION, delegatedSessionDispatch: false };
    expect(resolve('websocket', markers, 'connected', SERVER_UP).alternatives).toEqual([]);
    expect(resolve('mqtt', markers, 'connected', { mqttTransport: 'tcp' }).state).toBe('needs-companion');
    expect(resolve('http', markers, 'connected', SERVER_UP).alternatives).toEqual(['desktop-app', 'workspace-server']);
  });

  it('a delegated session picked back to here runs in the page realm with the knobs named', () => {
    const resolved = resolve('websocket', EXTENSION, 'connected', {
      inapplicableKnobs: ['headers'],
      preference: 'desktop-app',
    });
    expect(resolved).toMatchObject({ place: 'desktop-app', state: 'ready', reason: { kind: 'delegated' } });
    expect(
      resolve('websocket', EXTENSION, 'connected', { inapplicableKnobs: ['headers'], preference: 'here' }),
    ).toEqual({
      place: 'here',
      placeName: null,
      state: 'ready',
      reason: { kind: 'runs-here-page-realm', knobs: ['headers'] },
      cta: null,
      alternatives: ['desktop-app'],
    });
  });

  it('the web tab keeps its one server — a context send names no alternatives', () => {
    expect(resolve('http', { ...WEB, delegatedRequestDispatch: true }, 'connected', SERVER_UP).alternatives).toEqual(
      [],
    );
  });
});

describe('resolveExecutionPlace — the preference', () => {
  it('Auto and a preference naming the auto place resolve identically', () => {
    expect(resolve('http', EXTENSION, 'connected', { preference: 'auto' })).toEqual(
      resolve('http', EXTENSION, 'connected'),
    );
    expect(resolve('http', EXTENSION, 'connected', { preference: 'here' })).toEqual(
      resolve('http', EXTENSION, 'connected'),
    );
    expect(resolve('grpc', EXTENSION, 'connected', { preference: 'desktop-app' })).toEqual(
      resolve('grpc', EXTENSION, 'connected'),
    );
  });

  it('a preference naming an eligible leg resolves to it as a delegated send, the other places beside it', () => {
    expect(resolve('http', EXTENSION, 'connected', { ...SERVER_UP, preference: 'desktop-app' })).toEqual({
      place: 'desktop-app',
      placeName: null,
      state: 'ready',
      reason: { kind: 'delegated', role: 'desktop-app', knobs: [], secretManagers: 0 },
      cta: null,
      alternatives: ['here', 'workspace-server'],
      serverName: 'Acme',
    });
    expect(
      resolve('graphql-query', EXTENSION, 'not-connected', { ...SERVER_UP, preference: 'workspace-server' }),
    ).toEqual({
      place: 'workspace-server',
      placeName: 'Acme',
      state: 'ready',
      reason: { kind: 'delegated', role: 'workspace-server', knobs: [], secretManagers: 0 },
      cta: null,
      alternatives: ['here'],
      serverName: 'Acme',
    });
  });

  it('a preference naming a role no leg can honour is unsupported, never silently overridden, the possible places still on offer', () => {
    expect(resolve('http', EXTENSION, 'not-installed', { ...SERVER_UP, preference: 'desktop-app' })).toEqual({
      place: 'desktop-app',
      placeName: null,
      state: 'unsupported',
      reason: { kind: 'preference-unavailable', preferred: 'desktop-app' },
      cta: 'download-desktop-app',
      alternatives: ['here', 'workspace-server'],
      serverName: 'Acme',
    });
    expect(resolve('http', EXTENSION, 'connected', { ...SERVER_DOWN, preference: 'workspace-server' })).toEqual({
      place: 'workspace-server',
      placeName: null,
      state: 'unsupported',
      reason: { kind: 'preference-unavailable', preferred: 'workspace-server' },
      cta: null,
      alternatives: ['here', 'desktop-app'],
      serverName: 'Acme',
    });
    expect(resolve('http', DESKTOP, 'connected', { preference: 'workspace-server' }).reason).toEqual({
      kind: 'preference-unavailable',
      preferred: 'workspace-server',
    });
  });
});

describe('mqttTransportOf / isSessionKind', () => {
  it('classifies the dial scheme case-insensitively, trimming; anything else is unknown', () => {
    expect(mqttTransportOf('mqtt://broker.openheaders.io')).toBe('tcp');
    expect(mqttTransportOf('  MQTTS://broker.openheaders.io:8883 ')).toBe('tcp');
    expect(mqttTransportOf('ws://broker.openheaders.io/mqtt')).toBe('websocket');
    expect(mqttTransportOf('wss://broker.openheaders.io')).toBe('websocket');
    expect(mqttTransportOf('')).toBe('unknown');
    expect(mqttTransportOf('broker.openheaders.io')).toBe('unknown');
    expect(mqttTransportOf('{{brokerUrl}}')).toBe('unknown');
  });

  it('names the three session kinds', () => {
    expect(KINDS.filter(isSessionKind)).toEqual(['graphql-subscription', 'websocket', 'mqtt']);
  });
});

describe('resolveExecutionPlace — the knobs a delegated socket cannot honour (Phase E)', () => {
  it('a delegated send names the knobs handed in; a send that runs here never carries them', () => {
    const delegation = { delegationKnobs: ['cookieJar'] as const };
    expect(resolve('http', EXTENSION, 'connected', { ...delegation, preference: 'desktop-app' }).reason).toEqual({
      kind: 'delegated',
      role: 'desktop-app',
      knobs: ['cookieJar'],
      secretManagers: 0,
    });
    expect(
      resolve('http', EXTENSION, 'not-connected', { ...SERVER_UP, ...delegation, preference: 'workspace-server' })
        .reason,
    ).toEqual({ kind: 'delegated', role: 'workspace-server', knobs: ['cookieJar'], secretManagers: 0 });
    expect(resolve('http', EXTENSION, 'connected', delegation).reason).toEqual({ kind: 'runs-here-browser' });
    // The secret-manager rows the send references ride the reason, counted.
    expect(resolve('http', WEB, 'connected', { secretManagerReferences: 2 }).reason).toEqual({
      kind: 'delegated',
      role: 'workspace-server',
      knobs: [],
      secretManagers: 2,
    });
    expect(resolve('http', EXTENSION, 'connected', { ...delegation, preference: 'here' }).reason).toEqual({
      kind: 'runs-here-browser',
    });
  });
});

describe('resolveExecutionPlaceRoster — every place this host knows, available or not', () => {
  const roster = (
    kind: ExecutionRequestKind,
    markers: ExecutionPlaceMarkers,
    desktopApp: DesktopCompanionState = 'not-connected',
    extra: Partial<Parameters<typeof resolveExecutionPlaceRoster>[0]> = {},
  ) => resolveExecutionPlaceRoster({ kind, markers, desktopApp, desktopAppLaunchable: true, ...extra });

  it('the extension lists its own extension, the desktop app and the server, in that order', () => {
    expect(roster('http', EXTENSION, 'connected', SERVER_UP)).toEqual([
      { role: 'here', available: true, reason: null, cta: null },
      { role: 'desktop-app', available: true, reason: null, cta: null },
      { role: 'workspace-server', available: true, reason: null, cta: null },
    ]);
  });

  it('a kind the browser cannot open disables the extension row and names it', () => {
    expect(roster('grpc', EXTENSION)[0]).toEqual({
      role: 'here',
      available: false,
      reason: 'kind-not-here',
      cta: null,
    });
    expect(roster('mqtt', EXTENSION, 'connected', { mqttTransport: 'tcp' })[0]?.reason).toBe('kind-not-here');
    expect(roster('mqtt', EXTENSION, 'connected', { mqttTransport: 'websocket' })[0]?.available).toBe(true);
  });

  it('the desktop row carries the live state and the ladder rung', () => {
    expect(roster('http', EXTENSION, 'not-installed')[1]).toEqual({
      role: 'desktop-app',
      available: false,
      reason: 'desktop-not-installed',
      cta: 'download-desktop-app',
    });
    expect(roster('http', EXTENSION, 'installed-not-connected')[1]?.reason).toBe('desktop-not-paired');
    expect(roster('http', EXTENSION, 'not-connected')[1]?.cta).toBe('launch-desktop-app');
    expect(roster('http', EXTENSION, 'connecting')[1]?.reason).toBe('desktop-connecting');
  });

  it('the server row reads no server, a down wire, or ready', () => {
    expect(roster('http', EXTENSION)[2]).toEqual({
      role: 'workspace-server',
      available: false,
      reason: 'no-server',
      cta: null,
    });
    expect(roster('http', EXTENSION, 'connected', SERVER_DOWN)[2]?.reason).toBe('server-not-connected');
    expect(roster('websocket', EXTENSION, 'connected', SERVER_UP)[2]?.available).toBe(true);
  });

  it('a surface whose send honours no place marks the delegated rows not forwarded', () => {
    const rows = roster('http', BARE_BROWSER, 'connected', SERVER_UP);
    expect(rows[1]?.reason).toBe('not-forwarded');
    expect(rows[2]?.reason).toBe('not-forwarded');
  });

  it('the desktop app lists itself and the server; the web tab its one server', () => {
    expect(roster('http', DESKTOP, 'connected', SERVER_UP).map((row) => row.role)).toEqual([
      'here',
      'workspace-server',
    ]);
    // The served tab: the extension and the desktop app for discovery
    // alone — never places for a tab — under their install rungs, then
    // its one server.
    expect(roster('http', WEB)).toEqual([
      { role: 'here', available: false, reason: 'in-extension', cta: 'install-extension' },
      { role: 'desktop-app', available: false, reason: 'in-desktop-app', cta: 'download-desktop-app' },
      { role: 'workspace-server', available: true, reason: null, cta: null },
    ]);
    expect(roster('websocket', { ...WEB, delegatedSessionDispatch: false })[2]?.reason).toBe('not-forwarded');
  });
});

describe('resolveExecutionPlace — this device’s own server switch (serverAllowed: false)', () => {
  const OFF = { ...SERVER_UP, serverAllowed: false };

  it('withholds the server leg from the delegated kinds and the gRPC invoke on the extension', () => {
    expect(resolve('http', EXTENSION, 'not-connected', OFF).alternatives).toEqual([]);
    expect(resolve('http', EXTENSION, 'connected', OFF).alternatives).toEqual(['desktop-app']);
    expect(resolve('websocket', EXTENSION, 'not-connected', OFF).alternatives).toEqual([]);
    const grpc = resolve('grpc', EXTENSION, 'not-connected', OFF);
    expect(grpc.state).toBe('needs-companion');
    expect(grpc.reason).toEqual({ kind: 'companion-required' });
    expect(resolve('grpc', EXTENSION, 'connected', OFF)).toMatchObject({
      place: 'desktop-app',
      alternatives: [],
    });
    const tcp = resolve('mqtt', EXTENSION, 'not-connected', { ...OFF, mqttTransport: 'tcp' });
    expect(tcp).toMatchObject({ place: 'desktop-app', state: 'needs-companion', reason: { kind: 'tcp-scheme' } });
  });

  it('a preferred server reads as switched off — the reason names the switch, not a missing leg', () => {
    const http = resolve('http', EXTENSION, 'connected', { ...OFF, preference: 'workspace-server' });
    expect(http).toMatchObject({
      place: 'workspace-server',
      placeName: 'Acme',
      state: 'unsupported',
      reason: { kind: 'server-off' },
      cta: null,
      alternatives: ['here', 'desktop-app'],
    });
    expect(resolve('grpc', DESKTOP, 'connected', { ...OFF, preference: 'workspace-server' }).reason).toEqual({
      kind: 'server-off',
    });
  });

  it('the roster’s Server row says so ahead of the wire, and the served tab never reads the switch', () => {
    const roster = resolveExecutionPlaceRoster({
      kind: 'http',
      markers: EXTENSION,
      desktopApp: 'not-connected',
      desktopAppLaunchable: true,
      ...OFF,
    });
    expect(roster.find((row) => row.role === 'workspace-server')).toEqual({
      role: 'workspace-server',
      available: false,
      reason: 'server-off',
      cta: null,
    });
    const down = resolveExecutionPlaceRoster({
      kind: 'http',
      markers: EXTENSION,
      desktopApp: 'not-connected',
      desktopAppLaunchable: true,
      ...SERVER_DOWN,
      serverAllowed: false,
    });
    expect(down.find((row) => row.role === 'workspace-server')?.reason).toBe('server-off');
    // No server at all: nothing to switch off — the row keeps its own reason.
    const none = resolveExecutionPlaceRoster({
      kind: 'http',
      markers: EXTENSION,
      desktopApp: 'not-connected',
      desktopAppLaunchable: true,
      serverAllowed: false,
    });
    expect(none.find((row) => row.role === 'workspace-server')?.reason).toBe('no-server');
    expect(resolve('http', WEB, 'not-connected', { serverAllowed: false })).toMatchObject({
      place: 'workspace-server',
      state: 'ready',
      reason: { kind: 'delegated', role: 'workspace-server' },
    });
    expect(resolve('http', WEB, 'not-connected', { serverAllowed: false, preference: 'workspace-server' }).state).toBe(
      'ready',
    );
  });
});

describe('resolveExecutionPlace — a person not offered a server for a send (serverSendOffered: false)', () => {
  const NOT_OFFERED = { ...SERVER_UP, serverSendOffered: false };
  const roster = (
    kind: ExecutionRequestKind,
    markers: ExecutionPlaceMarkers,
    desktopApp: DesktopCompanionState,
    extra: Partial<Parameters<typeof resolveExecutionPlaceRoster>[0]>,
  ) => resolveExecutionPlaceRoster({ kind, markers, desktopApp, desktopAppLaunchable: true, ...extra });

  it('a send still runs here, with no leg toward the server', () => {
    expect(resolve('http', EXTENSION, 'not-connected', NOT_OFFERED)).toMatchObject({
      place: 'here',
      state: 'ready',
      alternatives: [],
    });
    expect(resolve('http', EXTENSION, 'connected', NOT_OFFERED).alternatives).toEqual(['desktop-app']);
    expect(resolve('websocket', EXTENSION, 'not-connected', NOT_OFFERED).alternatives).toEqual([]);
    const desktopWithLegs: ExecutionPlaceMarkers = { ...DESKTOP, delegatedRequestDispatch: true };
    expect(resolve('http', desktopWithLegs, 'connected', SERVER_UP).alternatives).toEqual(['workspace-server']);
    expect(resolve('http', desktopWithLegs, 'connected', NOT_OFFERED)).toMatchObject({
      place: 'here',
      state: 'ready',
      alternatives: [],
    });
  });

  it('a kind the browser cannot open needs the desktop app, and runs on it once connected', () => {
    expect(resolve('grpc', EXTENSION, 'not-installed', NOT_OFFERED)).toMatchObject({
      place: 'desktop-app',
      state: 'needs-companion',
      reason: { kind: 'companion-required' },
      cta: 'download-desktop-app',
    });
    expect(resolve('mqtt', EXTENSION, 'not-installed', { ...NOT_OFFERED, mqttTransport: 'tcp' })).toMatchObject({
      place: 'desktop-app',
      state: 'needs-companion',
      reason: { kind: 'tcp-scheme' },
    });
    expect(resolve('grpc', EXTENSION, 'connected', NOT_OFFERED)).toMatchObject({
      place: 'desktop-app',
      state: 'ready',
      alternatives: [],
    });
  });

  it('a kept pick of the server cannot be honoured, and is never sent from here instead', () => {
    expect(resolve('http', EXTENSION, 'connected', { ...NOT_OFFERED, preference: 'workspace-server' })).toEqual({
      place: 'workspace-server',
      placeName: null,
      state: 'unsupported',
      reason: { kind: 'preference-unavailable', preferred: 'workspace-server' },
      cta: null,
      alternatives: ['here', 'desktop-app'],
      serverName: 'Acme',
    });
  });

  it('the answer does not name this device’s switch, off or not: the switch is not what keeps them off', () => {
    const both = { ...NOT_OFFERED, serverAllowed: false, preference: 'workspace-server' as const };
    expect(resolve('http', EXTENSION, 'connected', both).reason).toEqual({
      kind: 'preference-unavailable',
      preferred: 'workspace-server',
    });
    expect(
      roster('http', EXTENSION, 'connected', { ...NOT_OFFERED, serverAllowed: false }).map((row) => row.role),
    ).toEqual(['here', 'desktop-app']);
  });

  it('the roster has no row for the server, on the extension and on the desktop app', () => {
    expect(roster('http', EXTENSION, 'connected', NOT_OFFERED)).toEqual([
      { role: 'here', available: true, reason: null, cta: null },
      { role: 'desktop-app', available: true, reason: null, cta: null },
    ]);
    expect(roster('grpc', DESKTOP, 'connected', NOT_OFFERED)).toEqual([
      { role: 'here', available: true, reason: null, cta: null },
    ]);
    expect(roster('http', EXTENSION, 'connected', { ...SERVER_DOWN, serverSendOffered: false })).toHaveLength(2);
    expect(roster('http', EXTENSION, 'connected', { serverSendOffered: false })).toHaveLength(2);
  });

  it('offered reads as the fact left out', () => {
    for (const kind of KINDS) {
      const offered = { ...SERVER_UP, serverSendOffered: true, mqttTransport: 'tcp' as const };
      const unsaid = { ...SERVER_UP, mqttTransport: 'tcp' as const };
      expect(resolve(kind, EXTENSION, 'connected', offered)).toEqual(resolve(kind, EXTENSION, 'connected', unsaid));
      expect(roster(kind, EXTENSION, 'connected', offered)).toEqual(roster(kind, EXTENSION, 'connected', unsaid));
    }
  });

  it('a mock is no send: its place and its rows stay as they were', () => {
    const hands: ExecutionPlaceMarkers = { ...EXTENSION, delegatedMockDispatch: true };
    const runs = { ...SERVER_UP, mockPlaces: ['workspace-server'] as const };
    const withheld = { ...runs, serverSendOffered: false };
    expect(resolve('mock', hands, 'not-installed', withheld)).toEqual(resolve('mock', hands, 'not-installed', runs));
    expect(resolve('mock', hands, 'not-installed', withheld)).toMatchObject({
      place: 'workspace-server',
      state: 'ready',
    });
    expect(roster('mock', hands, 'not-installed', withheld)).toEqual(roster('mock', hands, 'not-installed', runs));
    expect(roster('mock', hands, 'not-installed', withheld)).toHaveLength(3);
  });

  it('the served tab never reads it: its one server stays its place and its row', () => {
    for (const kind of KINDS) {
      expect(resolve(kind, WEB, 'not-connected', { serverSendOffered: false })).toEqual(
        resolve(kind, WEB, 'not-connected'),
      );
      expect(roster(kind, WEB, 'not-connected', { serverSendOffered: false })).toEqual(
        roster(kind, WEB, 'not-connected', {}),
      );
    }
    expect(resolve('http', WEB, 'not-connected', { serverSendOffered: false })).toMatchObject({
      place: 'workspace-server',
      state: 'ready',
    });
  });
});

describe('executionPlaceChoices — the places one request may be set to', () => {
  it('is the host’s roster where the server is offered', () => {
    expect(executionPlaceChoices('extension', undefined, true)).toEqual(['here', 'desktop-app', 'workspace-server']);
    expect(executionPlaceChoices('desktop', undefined, true)).toEqual(['here', 'workspace-server']);
    expect(executionPlaceChoices('web', undefined, true)).toEqual(['workspace-server']);
  });

  it('leaves the server out where it is not offered', () => {
    expect(executionPlaceChoices('extension', undefined, false)).toEqual(['here', 'desktop-app']);
    expect(executionPlaceChoices('extension', 'here', false)).toEqual(['here', 'desktop-app']);
    expect(executionPlaceChoices('desktop', undefined, false)).toEqual(['here']);
  });

  it('keeps a server the request is already set to, so the row shows it', () => {
    expect(executionPlaceChoices('extension', 'workspace-server', false)).toEqual([
      'here',
      'desktop-app',
      'workspace-server',
    ]);
    expect(executionPlaceChoices('desktop', 'workspace-server', false)).toEqual(['here', 'workspace-server']);
  });

  it('is the served tab’s one server, whatever the person is offered', () => {
    expect(executionPlaceChoices('web', undefined, false)).toEqual(['workspace-server']);
  });
});
