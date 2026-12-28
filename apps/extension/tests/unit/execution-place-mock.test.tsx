/**
 * The execution-place reader for a MOCK: it runs here only where the
 * surface's engine has a door (`mockRunner`), and is handed to a place
 * only where the surface's Start honours one (`delegatedMockDispatch`)
 * AND that place's own backend said it takes one (the stored
 * `OH.backendMockPlaces`, and a server's `OH.backendMockAddresses`). The six request kinds read as before — their
 * suite (`execution-place-resolve.test.ts`) passes unmodified.
 */

import { type BackendMockPlaces, setBackendMocksAddress, setBackendRunsMocks } from '@openheaders/core/backends';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import {
  type ExecutionPlaceFacts,
  type ExecutionPlaceInput,
  type ExecutionPlaceMarkers,
  resolveExecutionPlace,
  resolveExecutionPlaceFromFacts,
  resolveExecutionPlaceRoster,
} from '@openheaders/core/execution-place';
import { OH } from '@openheaders/core/storage';
import type { BackendConnection } from '@openheaders/core/types';
import { setCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import type { DesktopCompanionState } from '@openheaders/ui/shared/status';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@openheaders/ui/workbench/settings/schema/requests';
import { chrome } from '../__mocks__/chrome';
import { installBackingStorage, seedStorage } from '../helpers/chrome-storage-backing';

const DESKTOP_RECORD: BackendConnection = {
  id: 'backend-desktop',
  label: 'Desktop app',
  url: 'ws://127.0.0.1:8137',
  authToken: 'token',
  autoConnect: true,
  enabled: true,
  addedAt: '2026-11-30T00:00:00.000Z',
  lastConnectedAt: null,
};

const h = vi.hoisted(() => ({
  desktopApp: 'connected' as 'connected' | 'not-connected',
  server: null as { backendId: string; name: string | null; connected: boolean } | null,
}));

vi.mock('@openheaders/ui/workbench/settings/hooks', () => ({
  useSettingValue: (key: string) => (key === 'requests.allowServerExecution' ? true : undefined),
}));

vi.mock('@openheaders/ui/workbench/execution-place/useWorkspaceServer', () => ({
  useWorkspaceServer: () => h.server,
  useEditingScopeOrgId: () => 'org-acme',
}));

vi.mock('@openheaders/ui/shared/status', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/ui/shared/status')>();
  return { ...actual, useDesktopCompanion: () => ({ state: h.desktopApp, launchable: true }) };
});

vi.mock('@openheaders/ui/shared/backend', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/ui/shared/backend')>();
  return { ...actual, useBackends: () => [DESKTOP_RECORD] };
});

import { useExecutionPlace } from '@openheaders/ui/workbench/execution-place/useExecutionPlace';

/** The extension workbench: a browser runtime whose Start honours a place. */
const EXTENSION: ExecutionPlaceMarkers = {
  requestRuntime: 'browser',
  remoteRequestDispatch: null,
  wsPageSession: true,
  mqttPageSession: true,
  delegatedRequestDispatch: true,
  delegatedSessionDispatch: true,
  delegatedGrpcDispatch: true,
  delegatedMockDispatch: true,
};
/** The desktop app's window: its own engine runs mocks, and its Start honours the workspace's server. */
const DESKTOP: ExecutionPlaceMarkers = {
  requestRuntime: 'node',
  remoteRequestDispatch: null,
  wsPageSession: false,
  mqttPageSession: false,
  delegatedRequestDispatch: true,
  delegatedSessionDispatch: true,
  delegatedGrpcDispatch: true,
  mockRunner: true,
  delegatedMockDispatch: true,
};
/** The served tab: no engine of its own for a mock; its Start honours the one place that serves it. */
const WEB: ExecutionPlaceMarkers = {
  requestRuntime: 'node',
  remoteRequestDispatch: 'Acme',
  wsPageSession: false,
  mqttPageSession: false,
  delegatedRequestDispatch: true,
  delegatedSessionDispatch: true,
  delegatedGrpcDispatch: true,
  delegatedMockDispatch: true,
};
const SERVER_UP = { workspaceServer: { name: 'Acme', connected: true } };
const SERVER_DOWN = { workspaceServer: { name: 'Acme', connected: false } };
const APP_RUNS = { mockPlaces: ['desktop-app'] as const };
const SERVER_RUNS = { mockPlaces: ['workspace-server'] as const };
const BOTH_RUN = { mockPlaces: ['desktop-app', 'workspace-server'] as const };

type Extra = Partial<Omit<ExecutionPlaceInput, 'kind' | 'markers' | 'desktopApp'>>;

function input(markers: ExecutionPlaceMarkers, desktopApp: DesktopCompanionState, extra: Extra): ExecutionPlaceInput {
  return { kind: 'mock', markers, desktopApp, desktopAppLaunchable: true, ...extra };
}

function resolve(
  markers: ExecutionPlaceMarkers,
  desktopApp: DesktopCompanionState = 'not-connected',
  extra: Extra = {},
) {
  return resolveExecutionPlace(input(markers, desktopApp, extra));
}

function roster(
  markers: ExecutionPlaceMarkers,
  desktopApp: DesktopCompanionState = 'not-connected',
  extra: Extra = {},
) {
  return resolveExecutionPlaceRoster(input(markers, desktopApp, extra));
}

describe('a mock on the desktop app — its own engine runs it', () => {
  it('runs here whatever the server says; a server that said it takes a mock is the other place', () => {
    for (const extra of [{}, SERVER_UP, { ...SERVER_UP, ...SERVER_RUNS }]) {
      expect(resolve(DESKTOP, 'connected', extra)).toMatchObject({
        place: 'here',
        placeName: null,
        state: 'ready',
        reason: { kind: 'runs-here' },
        cta: null,
      });
    }
    expect(resolve(DESKTOP, 'connected', SERVER_UP).alternatives).toEqual([]);
    expect(resolve(DESKTOP, 'connected', { ...SERVER_UP, ...SERVER_RUNS }).alternatives).toEqual(['workspace-server']);
  });

  it('lists itself and the server: offered where it said so, with why where it did not', () => {
    expect(roster(DESKTOP, 'connected', { ...SERVER_UP, ...SERVER_RUNS })).toEqual([
      { role: 'here', available: true, reason: null, cta: null },
      { role: 'workspace-server', available: true, reason: null, cta: null },
    ]);
    expect(roster(DESKTOP, 'connected', SERVER_UP)[1]?.reason).toBe('not-forwarded');
    expect(roster(DESKTOP, 'connected', { ...SERVER_UP, serverMocksAddressMissing: true })[1]?.reason).toBe(
      'server-no-mocks-address',
    );
    expect(roster(DESKTOP, 'connected', { ...SERVER_DOWN, ...SERVER_RUNS })[1]?.reason).toBe('server-not-connected');
    expect(roster(DESKTOP)[1]?.reason).toBe('no-server');
  });

  it('a server asked for by preference is honoured where it said so, the app itself beside it', () => {
    expect(
      resolve(DESKTOP, 'connected', { ...SERVER_UP, ...SERVER_RUNS, preference: 'workspace-server' }),
    ).toMatchObject({
      place: 'workspace-server',
      placeName: 'Acme',
      state: 'ready',
      reason: { kind: 'delegated', role: 'workspace-server' },
      alternatives: ['here'],
    });
    expect(resolve(DESKTOP, 'connected', { ...SERVER_UP, preference: 'workspace-server' })).toMatchObject({
      place: 'workspace-server',
      state: 'unsupported',
      reason: { kind: 'preference-unavailable', preferred: 'workspace-server' },
      alternatives: ['here'],
    });
  });

  it('an engine that runs mocks and whose Start honours no place offers no server, whatever it says', () => {
    const own = { ...DESKTOP, delegatedMockDispatch: false };
    expect(resolve(own, 'connected', { ...SERVER_UP, ...SERVER_RUNS }).alternatives).toEqual([]);
    expect(roster(own, 'connected', { ...SERVER_UP, ...SERVER_RUNS })[1]).toEqual({
      role: 'workspace-server',
      available: false,
      reason: 'not-forwarded',
      cta: null,
    });
    expect(resolve(own, 'connected', { ...SERVER_UP, ...SERVER_RUNS, preference: 'workspace-server' })).toMatchObject({
      state: 'unsupported',
      reason: { kind: 'preference-unavailable' },
      alternatives: ['here'],
    });
  });

  it('a node runtime alone says nothing about mocks — without the marker nothing runs here', () => {
    const bare = { ...DESKTOP, mockRunner: false, delegatedMockDispatch: false };
    expect(resolve(bare, 'connected')).toEqual({
      place: 'desktop-app',
      placeName: null,
      state: 'unsupported',
      reason: { kind: 'no-runtime' },
      cta: null,
      alternatives: [],
    });
    expect(roster(bare, 'connected')[0]).toEqual({
      role: 'here',
      available: false,
      reason: 'kind-not-here',
      cta: null,
    });
  });
});

describe('a mock on the extension — handed to a place that said it runs mocks', () => {
  it('the connected desktop app that said so runs it, as a delegated start', () => {
    expect(resolve(EXTENSION, 'connected', APP_RUNS)).toEqual({
      place: 'desktop-app',
      placeName: null,
      state: 'ready',
      reason: { kind: 'delegated', role: 'desktop-app', knobs: [], secretManagers: 0 },
      cta: null,
      alternatives: [],
    });
    expect(roster(EXTENSION, 'connected', APP_RUNS)).toEqual([
      { role: 'here', available: false, reason: 'kind-not-here', cta: null },
      { role: 'desktop-app', available: true, reason: null, cta: null },
      { role: 'workspace-server', available: false, reason: 'no-server', cta: null },
    ]);
  });

  it('a connected server is beside it only when the server said so too', () => {
    expect(resolve(EXTENSION, 'connected', { ...SERVER_UP, ...APP_RUNS }).alternatives).toEqual([]);
    expect(resolve(EXTENSION, 'connected', { ...SERVER_UP, ...BOTH_RUN })).toMatchObject({
      place: 'desktop-app',
      alternatives: ['workspace-server'],
    });
    expect(roster(EXTENSION, 'connected', { ...SERVER_UP, ...APP_RUNS })[2]).toEqual({
      role: 'workspace-server',
      available: false,
      reason: 'not-forwarded',
      cta: null,
    });
    expect(roster(EXTENSION, 'connected', { ...SERVER_UP, ...BOTH_RUN })[2]?.available).toBe(true);
  });

  it('a connected desktop app that did not say so is no place: Start is off with no rung, the row says to update', () => {
    expect(resolve(EXTENSION, 'connected')).toEqual({
      place: 'desktop-app',
      placeName: null,
      state: 'needs-companion',
      reason: { kind: 'companion-required' },
      cta: null,
      alternatives: [],
    });
    expect(roster(EXTENSION, 'connected')[1]).toEqual({
      role: 'desktop-app',
      available: false,
      reason: 'desktop-no-mocks',
      cta: null,
    });
  });

  it('no connected desktop app: Start is off under the ladder rung for its state, the row with it', () => {
    const base = {
      place: 'desktop-app',
      placeName: null,
      state: 'needs-companion',
      reason: { kind: 'companion-required' },
      alternatives: [],
    };
    expect(resolve(EXTENSION, 'not-connected')).toEqual({ ...base, cta: 'launch-desktop-app' });
    expect(resolve(EXTENSION, 'not-connected', { desktopAppLaunchable: false })).toEqual({ ...base, cta: null });
    expect(resolve(EXTENSION, 'installed-not-connected')).toEqual({ ...base, cta: 'connect-desktop-app' });
    expect(resolve(EXTENSION, 'not-installed')).toEqual({ ...base, cta: 'download-desktop-app' });
    expect(resolve(EXTENSION, 'connecting')).toEqual({ ...base, cta: null });
    expect(roster(EXTENSION, 'not-installed')[1]).toEqual({
      role: 'desktop-app',
      available: false,
      reason: 'desktop-not-installed',
      cta: 'download-desktop-app',
    });
    expect(roster(EXTENSION, 'not-connected')[1]?.reason).toBe('desktop-not-running');
  });

  it('a word kept for an app that is no longer connected offers nothing — the wire comes first', () => {
    expect(resolve(EXTENSION, 'not-connected', APP_RUNS).state).toBe('needs-companion');
    expect(roster(EXTENSION, 'not-connected', APP_RUNS)[1]?.reason).toBe('desktop-not-running');
  });

  it('a connected server that did not say so is no place either — until it declares, the app alone', () => {
    expect(resolve(EXTENSION, 'not-connected', SERVER_UP)).toMatchObject({
      place: 'desktop-app',
      state: 'needs-companion',
      reason: { kind: 'companion-required' },
      cta: 'launch-desktop-app',
      alternatives: [],
      serverName: 'Acme',
    });
    expect(roster(EXTENSION, 'not-connected', SERVER_UP)[2]?.reason).toBe('not-forwarded');
  });

  it('a server that runs mocks and has no address stated for them is no place, and its row says so', () => {
    const noAddress = { ...SERVER_UP, serverMocksAddressMissing: true };
    expect(resolve(EXTENSION, 'not-connected', noAddress)).toMatchObject({
      place: 'desktop-app',
      state: 'needs-companion',
      alternatives: [],
    });
    expect(roster(EXTENSION, 'not-connected', noAddress)[2]).toEqual({
      role: 'workspace-server',
      available: false,
      reason: 'server-no-mocks-address',
      cta: null,
    });
    // Its switch and its wire are read before its word, as for a server that takes a mock.
    const down = { ...SERVER_DOWN, serverMocksAddressMissing: true };
    expect(roster(EXTENSION, 'not-connected', down)[2]?.reason).toBe('server-not-connected');
    expect(roster(EXTENSION, 'not-connected', { ...noAddress, serverAllowed: false })[2]?.reason).toBe('server-off');
  });

  it('a server that said so runs it when the desktop app cannot', () => {
    expect(resolve(EXTENSION, 'not-connected', { ...SERVER_UP, ...SERVER_RUNS })).toEqual({
      place: 'workspace-server',
      placeName: 'Acme',
      state: 'ready',
      reason: { kind: 'delegated', role: 'workspace-server', knobs: [], secretManagers: 0 },
      cta: null,
      alternatives: [],
      serverName: 'Acme',
    });
    expect(resolve(EXTENSION, 'connected', { ...SERVER_UP, ...SERVER_RUNS }).place).toBe('workspace-server');
  });

  it('the server row reads its switch and its wire before its word', () => {
    const off = { ...SERVER_UP, ...SERVER_RUNS, serverAllowed: false };
    expect(resolve(EXTENSION, 'not-connected', off).state).toBe('needs-companion');
    expect(roster(EXTENSION, 'not-connected', off)[2]?.reason).toBe('server-off');
    expect(roster(EXTENSION, 'not-connected', { ...SERVER_DOWN, ...SERVER_RUNS })[2]?.reason).toBe(
      'server-not-connected',
    );
    expect(roster(EXTENSION, 'not-connected', SERVER_DOWN)[2]?.reason).toBe('server-not-connected');
  });

  it('a preference no place honours is unsupported, the place that runs mocks still on offer', () => {
    expect(resolve(EXTENSION, 'connected', { ...APP_RUNS, preference: 'here' })).toMatchObject({
      place: 'here',
      state: 'unsupported',
      reason: { kind: 'preference-unavailable', preferred: 'here' },
      cta: null,
      alternatives: ['desktop-app'],
    });
    expect(
      resolve(EXTENSION, 'connected', { ...SERVER_UP, ...APP_RUNS, preference: 'workspace-server' }),
    ).toMatchObject({
      place: 'workspace-server',
      state: 'unsupported',
      reason: { kind: 'preference-unavailable', preferred: 'workspace-server' },
      alternatives: ['desktop-app'],
    });
    expect(
      resolve(EXTENSION, 'connected', { ...SERVER_UP, ...BOTH_RUN, preference: 'workspace-server' }),
    ).toMatchObject({
      place: 'workspace-server',
      placeName: 'Acme',
      state: 'ready',
      reason: { kind: 'delegated', role: 'workspace-server' },
      alternatives: ['desktop-app'],
    });
    expect(resolve(EXTENSION, 'connected', { ...APP_RUNS, preference: 'desktop-app' })).toEqual(
      resolve(EXTENSION, 'connected', APP_RUNS),
    );
  });

  it('a browser surface whose Start honours no place offers none, whatever the places say', () => {
    const bare = { ...EXTENSION, delegatedMockDispatch: false };
    expect(resolve(bare, 'connected', { ...SERVER_UP, ...BOTH_RUN })).toMatchObject({
      place: 'desktop-app',
      state: 'unsupported',
      reason: { kind: 'no-runtime' },
      cta: null,
      alternatives: [],
    });
    const rows = roster(bare, 'connected', { ...SERVER_UP, ...BOTH_RUN });
    expect(rows[1]).toEqual({ role: 'desktop-app', available: false, reason: 'not-forwarded', cta: null });
    expect(rows[2]?.reason).toBe('not-forwarded');
  });

  it('the places’ word is a mock’s alone — a gRPC invoke reaches the connected app with none', () => {
    expect(resolveExecutionPlace({ ...input(EXTENSION, 'connected', SERVER_UP), kind: 'grpc' })).toMatchObject({
      place: 'desktop-app',
      state: 'ready',
      alternatives: ['workspace-server'],
    });
  });
});

describe('a mock on the served tab — its one place is the server that serves it', () => {
  const DISCOVERY = { role: 'desktop-app', available: false, reason: 'in-desktop-app', cta: 'download-desktop-app' };
  const NOT_AVAILABLE = {
    place: 'desktop-app',
    placeName: null,
    state: 'unsupported',
    reason: { kind: 'no-runtime' },
    cta: null,
    alternatives: [],
    serverName: 'Acme',
  };

  it('a server that said nothing of mocks takes none: not available, under the desktop app’s discovery row', () => {
    expect(resolve(WEB, 'not-connected', SERVER_UP)).toEqual(NOT_AVAILABLE);
    expect(roster(WEB, 'not-connected', SERVER_UP)).toEqual([
      DISCOVERY,
      { role: 'workspace-server', available: false, reason: 'not-forwarded', cta: null },
    ]);
  });

  it('lists no extension: a mock runs in no browser', () => {
    const roles = roster(WEB, 'not-connected', { ...SERVER_UP, ...SERVER_RUNS }).map((row) => row.role);
    expect(roles).toEqual(['desktop-app', 'workspace-server']);
  });

  it('runs on its server where the server said it takes a mock, with no other place beside it', () => {
    expect(resolve(WEB, 'not-connected', { ...SERVER_UP, ...SERVER_RUNS })).toEqual({
      place: 'workspace-server',
      placeName: 'Acme',
      state: 'ready',
      reason: { kind: 'delegated', role: 'workspace-server', knobs: [], secretManagers: 0 },
      cta: null,
      alternatives: [],
      serverName: 'Acme',
    });
    expect(roster(WEB, 'not-connected', { ...SERVER_UP, ...SERVER_RUNS })).toEqual([
      DISCOVERY,
      { role: 'workspace-server', available: true, reason: null, cta: null },
    ]);
  });

  it('its server row reads its wire before its word, and never this device’s switch', () => {
    expect(roster(WEB, 'not-connected', { ...SERVER_DOWN, ...SERVER_RUNS })[1]?.reason).toBe('server-not-connected');
    expect(resolve(WEB, 'not-connected', { ...SERVER_DOWN, ...SERVER_RUNS })).toEqual(NOT_AVAILABLE);
    expect(roster(WEB, 'not-connected', { ...SERVER_UP, serverMocksAddressMissing: true })[1]?.reason).toBe(
      'server-no-mocks-address',
    );
    const switchedOff = { ...SERVER_UP, ...SERVER_RUNS, serverAllowed: false };
    expect(resolve(WEB, 'not-connected', switchedOff)).toMatchObject({ place: 'workspace-server', state: 'ready' });
    expect(roster(WEB, 'not-connected', switchedOff)[1]).toMatchObject({ available: true });
  });

  it('a tab whose Start honours no place offers none, whatever its server said', () => {
    const bare = { ...WEB, delegatedMockDispatch: false };
    expect(resolve(bare, 'not-connected', { ...SERVER_UP, ...SERVER_RUNS })).toEqual(NOT_AVAILABLE);
    expect(roster(bare, 'not-connected', { ...SERVER_UP, ...SERVER_RUNS })).toEqual([
      DISCOVERY,
      { role: 'workspace-server', available: false, reason: 'not-forwarded', cta: null },
    ]);
  });
});

describe('resolveExecutionPlaceFromFacts — a place by its own record', () => {
  const facts: ExecutionPlaceFacts = {
    markers: EXTENSION,
    desktopApp: 'connected',
    desktopAppLaunchable: true,
    desktopAppBackendId: 'backend-desktop',
    server: { backendId: 'backend-acme', name: 'Acme', connected: true },
    serverAllowed: true,
    serverSendOffered: true,
  };

  it('names the desktop app’s record as the target when that record said it runs mocks', () => {
    const resolved = resolveExecutionPlaceFromFacts(
      { ...facts, mockPlaces: { 'backend-desktop': true } },
      { kind: 'mock' },
    );
    expect(resolved).toMatchObject({
      place: 'desktop-app',
      state: 'ready',
      target: { backendId: 'backend-desktop' },
      alternatives: [],
    });
    expect(resolved.roster.map((row) => row.available)).toEqual([false, true, false]);
  });

  it('names the server’s record when only the server said so', () => {
    expect(
      resolveExecutionPlaceFromFacts({ ...facts, mockPlaces: { 'backend-acme': true } }, { kind: 'mock' }),
    ).toMatchObject({ place: 'workspace-server', placeName: 'Acme', target: { backendId: 'backend-acme' } });
  });

  it('another backend’s word, or none, makes no place and names no target', () => {
    const words: readonly (BackendMockPlaces | undefined)[] = [undefined, {}, { 'backend-other': true }];
    for (const mockPlaces of words) {
      const resolved = resolveExecutionPlaceFromFacts(
        { ...facts, ...(mockPlaces !== undefined ? { mockPlaces } : {}) },
        { kind: 'mock' },
      );
      expect(resolved).toMatchObject({ place: 'desktop-app', state: 'needs-companion', cta: null, target: null });
      expect(resolved.roster[1]?.reason).toBe('desktop-no-mocks');
      expect(resolved.roster[2]?.reason).toBe('not-forwarded');
    }
  });

  it('a surface that holds no record of the desktop app has no place there', () => {
    expect(
      resolveExecutionPlaceFromFacts(
        { ...facts, desktopAppBackendId: null, server: null, mockPlaces: { 'backend-desktop': true } },
        { kind: 'mock' },
      ),
    ).toMatchObject({ state: 'needs-companion', target: null });
  });
});

describe('useExecutionPlace — the stored word, live', () => {
  beforeEach(() => {
    installBackingStorage();
    setCurrentHost('extension');
    h.desktopApp = 'connected';
    h.server = null;
    registerCapability('delegatedMockDispatch', () => true);
  });

  afterEach(() => {
    unregisterCapability('delegatedMockDispatch');
  });

  it('offers the desktop app once its record’s welcome said it runs mocks, and withdraws it when the entry drops', async () => {
    const { result } = renderHook(() => useExecutionPlace({ kind: 'mock' }));
    expect(result.current).toMatchObject({ place: 'desktop-app', state: 'needs-companion', cta: null, target: null });
    expect(result.current.roster[1]?.reason).toBe('desktop-no-mocks');

    await act(() => setBackendRunsMocks(DESKTOP_RECORD.id, true));
    await waitFor(() => expect(result.current.state).toBe('ready'));
    expect(result.current).toMatchObject({
      place: 'desktop-app',
      reason: { kind: 'delegated', role: 'desktop-app', knobs: [], secretManagers: 0 },
      target: { backendId: DESKTOP_RECORD.id },
    });
    expect(result.current.roster[1]).toEqual({ role: 'desktop-app', available: true, reason: null, cta: null });

    await act(() => setBackendRunsMocks(DESKTOP_RECORD.id, false));
    await waitFor(() => expect(result.current.state).toBe('needs-companion'));
    expect(result.current.target).toBeNull();
  });

  it('offers the server once its welcome stated an address for its mocks, says so where it stated none, and withdraws both with the entry', async () => {
    h.desktopApp = 'not-connected';
    h.server = { backendId: 'backend-acme', name: 'Acme', connected: true };
    const { result } = renderHook(() => useExecutionPlace({ kind: 'mock' }));
    expect(result.current.roster[2]?.reason).toBe('not-forwarded');

    await act(() => setBackendMocksAddress('backend-acme', { address: null }));
    await waitFor(() => expect(result.current.roster[2]?.reason).toBe('server-no-mocks-address'));
    expect(result.current).toMatchObject({ state: 'needs-companion', target: null });

    await act(() => setBackendMocksAddress('backend-acme', { address: 'https://mocks.openheaders.io' }));
    await waitFor(() => expect(result.current.state).toBe('ready'));
    expect(result.current).toMatchObject({
      place: 'workspace-server',
      placeName: 'Acme',
      target: { backendId: 'backend-acme' },
      mocksAddress: 'https://mocks.openheaders.io',
    });
    expect(result.current.roster[2]).toEqual({ role: 'workspace-server', available: true, reason: null, cta: null });

    await act(() => setBackendMocksAddress('backend-acme', null));
    await waitFor(() => expect(result.current.roster[2]?.reason).toBe('not-forwarded'));
    expect(result.current.target).toBeNull();
  });

  it('reads an entry that stood before the surface opened', async () => {
    seedStorage(OH.backendMockPlaces.key, { [DESKTOP_RECORD.id]: true });
    const { result } = renderHook(() => useExecutionPlace({ kind: 'mock' }));
    await waitFor(() => expect(result.current.state).toBe('ready'));
    expect(result.current.target).toEqual({ backendId: DESKTOP_RECORD.id });
  });

  it('a surface whose Start honours no place never reads the slot', async () => {
    unregisterCapability('delegatedMockDispatch');
    seedStorage(OH.backendMockPlaces.key, { [DESKTOP_RECORD.id]: true });
    vi.mocked(chrome.storage.local.get).mockClear();
    const { result } = renderHook(() => useExecutionPlace({ kind: 'mock' }));
    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current).toMatchObject({ state: 'unsupported', reason: { kind: 'no-runtime' }, target: null });
    const reads = vi.mocked(chrome.storage.local.get).mock.calls.map(([keys]) => JSON.stringify(keys));
    expect(reads.some((keys) => keys.includes(OH.backendMockPlaces.key))).toBe(false);
    expect(reads.some((keys) => keys.includes(OH.backendMockAddresses.key))).toBe(false);
  });
});
