/**
 * A mock's place from the device's facts where the workspace has a
 * server: the server is a place for a mock only where its open wire
 * stated the address it answers mocks at; one that runs mocks and
 * stated none says so on its row; one that said nothing keeps the row
 * it had.
 */

import { describe, expect, it } from 'vitest';
import {
  type ExecutionPlaceFacts,
  type ExecutionPlaceMarkers,
  mockStartPlacesFromFacts,
  resolveExecutionPlaceFromFacts,
} from '../../src/execution-place';

const DESKTOP_APP = 'backend-desktop';
const SERVER = 'backend-server';
const ADDRESS = 'https://mocks.openheaders.io';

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

function facts(overrides: Partial<ExecutionPlaceFacts> = {}): ExecutionPlaceFacts {
  return {
    markers: EXTENSION,
    desktopApp: 'not-installed',
    desktopAppLaunchable: false,
    desktopAppBackendId: null,
    server: { backendId: SERVER, name: 'Acme', connected: true },
    serverAllowed: true,
    serverSendOffered: true,
    ...overrides,
  };
}

const WITH_DESKTOP_APP: Partial<ExecutionPlaceFacts> = {
  desktopApp: 'connected',
  desktopAppBackendId: DESKTOP_APP,
  mockPlaces: { [DESKTOP_APP]: true },
};

function serverRow(of: ExecutionPlaceFacts) {
  return resolveExecutionPlaceFromFacts(of, { kind: 'mock' }).roster.find((row) => row.role === 'workspace-server');
}

describe('a mock toward the workspace’s server', () => {
  it('runs there where the server stated its address for mocks, and names that server as the target', () => {
    const place = resolveExecutionPlaceFromFacts(facts({ mockAddresses: { [SERVER]: ADDRESS } }), { kind: 'mock' });
    expect(place).toMatchObject({
      place: 'workspace-server',
      placeName: 'Acme',
      state: 'ready',
      target: { backendId: SERVER },
      mocksAddress: ADDRESS,
    });
    expect(place.roster.find((row) => row.role === 'workspace-server')).toMatchObject({ available: true });
  });

  it('a server that runs mocks and stated no address is no place, and its row says why', () => {
    const of = facts({ mockAddresses: { [SERVER]: null } });
    expect(resolveExecutionPlaceFromFacts(of, { kind: 'mock' })).toMatchObject({
      state: 'needs-companion',
      target: null,
    });
    expect(serverRow(of)).toMatchObject({ available: false, reason: 'server-no-mocks-address' });
  });

  it('a server that said nothing of mocks keeps the row it had', () => {
    expect(serverRow(facts())).toMatchObject({ available: false, reason: 'not-forwarded' });
    expect(serverRow(facts({ mockAddresses: {} }))).toMatchObject({ available: false, reason: 'not-forwarded' });
    expect(serverRow(facts({ mockAddresses: { 'backend-other': null } }))).toMatchObject({ reason: 'not-forwarded' });
  });

  it('the wire and this device’s switch are read before the word', () => {
    const stated = { mockAddresses: { [SERVER]: ADDRESS } };
    const down = facts({ ...stated, server: { backendId: SERVER, name: 'Acme', connected: false } });
    expect(serverRow(down)).toMatchObject({ available: false, reason: 'server-not-connected' });
    expect(serverRow(facts({ ...stated, serverAllowed: false }))).toMatchObject({ reason: 'server-off' });
    expect(serverRow(facts({ mockAddresses: { [SERVER]: null }, serverAllowed: false }))).toMatchObject({
      reason: 'server-off',
    });
  });

  it('is offered whether or not the person is offered a server for a send', () => {
    const of = facts({ mockAddresses: { [SERVER]: ADDRESS }, serverSendOffered: false });
    expect(serverRow(of)).toMatchObject({ available: true });
  });

  it('the desktop app comes first; the server beside it is the other place, and a pick resolves to it', () => {
    const both = facts({ ...WITH_DESKTOP_APP, mockAddresses: { [SERVER]: ADDRESS } });
    const auto = resolveExecutionPlaceFromFacts(both, { kind: 'mock' });
    expect(auto).toMatchObject({ place: 'desktop-app', target: { backendId: DESKTOP_APP } });
    expect(auto.alternatives).toEqual(['workspace-server']);
    expect(auto.mocksAddress).toBeUndefined();

    const picked = resolveExecutionPlaceFromFacts(both, { kind: 'mock', preference: 'workspace-server' });
    expect(picked).toMatchObject({ place: 'workspace-server', state: 'ready', target: { backendId: SERVER } });
    expect(picked.mocksAddress).toBe(ADDRESS);
  });

  it('a mock set to a server that takes none is not moved to another place', () => {
    const of = facts({ ...WITH_DESKTOP_APP, mockAddresses: { [SERVER]: null } });
    const picked = resolveExecutionPlaceFromFacts(of, { kind: 'mock', preference: 'workspace-server' });
    expect(picked).toMatchObject({
      place: 'workspace-server',
      state: 'unsupported',
      reason: { kind: 'preference-unavailable', preferred: 'workspace-server' },
      target: null,
    });
  });

  it('says nothing of an address for any other kind', () => {
    const of = facts({ mockAddresses: { [SERVER]: ADDRESS } });
    const http = resolveExecutionPlaceFromFacts(of, { kind: 'http', preference: 'workspace-server' });
    expect(http.target).toEqual({ backendId: SERVER });
    expect(http.mocksAddress).toBeUndefined();
  });
});

describe('the places a mock can be started on', () => {
  it('are none where nothing takes a mock', () => {
    expect(mockStartPlacesFromFacts(facts())).toEqual([]);
    expect(mockStartPlacesFromFacts(facts({ mockAddresses: { [SERVER]: null } }))).toEqual([]);
  });

  it('are the desktop app at a port a mock and the server at its one address, each by the backend a call names', () => {
    const both = facts({ ...WITH_DESKTOP_APP, mockAddresses: { [SERVER]: ADDRESS } });
    expect(mockStartPlacesFromFacts(both)).toEqual([
      { role: 'desktop-app', backendId: DESKTOP_APP, mocksAddress: null },
      { role: 'workspace-server', backendId: SERVER, mocksAddress: ADDRESS },
    ]);
  });

  it('is this surface’s own door where its engine runs mocks, and no server it cannot hand one to', () => {
    const desktop = facts({
      markers: { ...EXTENSION, requestRuntime: 'node', mockRunner: true, delegatedMockDispatch: false },
      mockAddresses: { [SERVER]: ADDRESS },
    });
    expect(mockStartPlacesFromFacts(desktop)).toEqual([{ role: 'here', backendId: null, mocksAddress: null }]);
    expect(serverRow(desktop)).toMatchObject({ available: false, reason: 'not-forwarded' });
  });
});

describe('a mock on the tab a server serves', () => {
  const SERVING = 'web-serving-daemon';
  const TAB: ExecutionPlaceMarkers = {
    requestRuntime: 'node',
    remoteRequestDispatch: 'acme.openheaders.io',
    wsPageSession: false,
    mqttPageSession: false,
    delegatedRequestDispatch: true,
    delegatedSessionDispatch: true,
    delegatedGrpcDispatch: true,
    delegatedMockDispatch: true,
  };

  function tab(overrides: Partial<ExecutionPlaceFacts> = {}): ExecutionPlaceFacts {
    return facts({ markers: TAB, server: { backendId: SERVING, name: 'Acme', connected: true }, ...overrides });
  }

  it('runs on its server where the server stated its address, and names no target: the tab has one wire', () => {
    const place = resolveExecutionPlaceFromFacts(tab({ mockAddresses: { [SERVING]: ADDRESS } }), { kind: 'mock' });
    expect(place).toMatchObject({
      place: 'workspace-server',
      placeName: 'Acme',
      state: 'ready',
      reason: { kind: 'delegated', role: 'workspace-server' },
      target: null,
      mocksAddress: ADDRESS,
    });
    expect(place.alternatives).toEqual([]);
  });

  it('lists the desktop app for discovery and its server, and no extension: a mock runs in no browser', () => {
    const { roster } = resolveExecutionPlaceFromFacts(tab({ mockAddresses: { [SERVING]: ADDRESS } }), { kind: 'mock' });
    expect(roster).toEqual([
      { role: 'desktop-app', available: false, reason: 'in-desktop-app', cta: 'download-desktop-app' },
      { role: 'workspace-server', available: true, reason: null, cta: null },
    ]);
  });

  it('a server that stated no address takes no mock, and its row says why', () => {
    const of = tab({ mockAddresses: { [SERVING]: null } });
    const place = resolveExecutionPlaceFromFacts(of, { kind: 'mock' });
    expect(place).toMatchObject({ state: 'unsupported', reason: { kind: 'no-runtime' }, target: null });
    expect(place.mocksAddress).toBeUndefined();
    expect(serverRow(of)).toMatchObject({ available: false, reason: 'server-no-mocks-address' });
  });

  it('a server that said nothing of mocks keeps the row it had', () => {
    expect(resolveExecutionPlaceFromFacts(tab(), { kind: 'mock' })).toMatchObject({ state: 'unsupported' });
    expect(serverRow(tab())).toMatchObject({ available: false, reason: 'not-forwarded' });
  });

  it('the wire is read before the word', () => {
    const down = tab({
      mockAddresses: { [SERVING]: ADDRESS },
      server: { backendId: SERVING, name: 'Acme', connected: false },
    });
    expect(resolveExecutionPlaceFromFacts(down, { kind: 'mock' })).toMatchObject({ state: 'unsupported' });
    expect(serverRow(down)).toMatchObject({ available: false, reason: 'server-not-connected' });
  });

  it('never reads this device’s switch: the server serves the tab', () => {
    const of = tab({ mockAddresses: { [SERVING]: ADDRESS }, serverAllowed: false });
    expect(resolveExecutionPlaceFromFacts(of, { kind: 'mock' })).toMatchObject({ state: 'ready' });
    expect(serverRow(of)).toMatchObject({ available: true });
  });

  it('a tab whose Start honours no place offers none, whatever its server said', () => {
    const of = tab({ markers: { ...TAB, delegatedMockDispatch: false }, mockAddresses: { [SERVING]: ADDRESS } });
    expect(resolveExecutionPlaceFromFacts(of, { kind: 'mock' })).toMatchObject({ state: 'unsupported' });
    expect(serverRow(of)).toMatchObject({ available: false, reason: 'not-forwarded' });
    expect(mockStartPlacesFromFacts(of)).toEqual([]);
  });

  it('is started on its server through the tab’s own door, at the server’s one address', () => {
    expect(mockStartPlacesFromFacts(tab({ mockAddresses: { [SERVING]: ADDRESS } }))).toEqual([
      { role: 'workspace-server', backendId: null, mocksAddress: ADDRESS },
    ]);
  });
});

describe('a mock on the desktop app, whose Start honours the workspace’s server', () => {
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

  function desktop(overrides: Partial<ExecutionPlaceFacts> = {}): ExecutionPlaceFacts {
    return facts({ markers: DESKTOP, ...overrides });
  }

  it('runs here first; the server that stated its address is the other place, and a pick resolves to it', () => {
    const of = desktop({ mockAddresses: { [SERVER]: ADDRESS } });
    const auto = resolveExecutionPlaceFromFacts(of, { kind: 'mock' });
    expect(auto).toMatchObject({ place: 'here', state: 'ready', reason: { kind: 'runs-here' }, target: null });
    expect(auto.alternatives).toEqual(['workspace-server']);
    expect(auto.mocksAddress).toBeUndefined();

    const picked = resolveExecutionPlaceFromFacts(of, { kind: 'mock', preference: 'workspace-server' });
    expect(picked).toMatchObject({
      place: 'workspace-server',
      placeName: 'Acme',
      state: 'ready',
      reason: { kind: 'delegated', role: 'workspace-server' },
      target: { backendId: SERVER },
      mocksAddress: ADDRESS,
    });
    expect(picked.alternatives).toEqual(['here']);
  });

  it('lists itself and the server, and no row for a desktop app beside itself', () => {
    const { roster } = resolveExecutionPlaceFromFacts(desktop({ mockAddresses: { [SERVER]: ADDRESS } }), {
      kind: 'mock',
    });
    expect(roster).toEqual([
      { role: 'here', available: true, reason: null, cta: null },
      { role: 'workspace-server', available: true, reason: null, cta: null },
    ]);
  });

  it('is started at its own door and at the server’s one address, each by what a call names', () => {
    expect(mockStartPlacesFromFacts(desktop({ mockAddresses: { [SERVER]: ADDRESS } }))).toEqual([
      { role: 'here', backendId: null, mocksAddress: null },
      { role: 'workspace-server', backendId: SERVER, mocksAddress: ADDRESS },
    ]);
  });

  it('a server that takes no mock says why on its row, and a mock set to it is not moved here', () => {
    const none = desktop({ mockAddresses: { [SERVER]: null } });
    expect(serverRow(none)).toMatchObject({ available: false, reason: 'server-no-mocks-address' });
    expect(serverRow(desktop())).toMatchObject({ available: false, reason: 'not-forwarded' });
    expect(serverRow(desktop({ mockAddresses: { [SERVER]: ADDRESS }, serverAllowed: false }))).toMatchObject({
      reason: 'server-off',
    });
    expect(serverRow(desktop({ server: null }))).toMatchObject({ available: false, reason: 'no-server' });
    expect(resolveExecutionPlaceFromFacts(none, { kind: 'mock', preference: 'workspace-server' })).toMatchObject({
      place: 'workspace-server',
      state: 'unsupported',
      reason: { kind: 'preference-unavailable', preferred: 'workspace-server' },
      target: null,
    });
    expect(mockStartPlacesFromFacts(none)).toEqual([{ role: 'here', backendId: null, mocksAddress: null }]);
  });
});
