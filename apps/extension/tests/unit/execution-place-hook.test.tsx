/**
 * useExecutionPlace reads this device's own server switch (Settings ›
 * API Requests › Run requests on a server) and hands it to the pure
 * reader — off withholds the workspace's server from the resolution,
 * the target and the roster; on leaves the S8 model untouched.
 *
 * It reads what the person holds on the editing surface's workspace
 * too: who may not run a request has no server for a send — no leg, no
 * target, no row — and a mock's place is as it was.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { setCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import { type HeldActs, heldActsOfKey } from '@openheaders/ui/shared/permissions/held-acts';
import { EditingScopeWorkspaceProvider } from '@openheaders/ui/workbench/hooks/EditingScopeWorkspaceContext';
import { renderHook } from '@testing-library/react';
import type React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@openheaders/ui/workbench/settings/schema/requests';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS, aPersonWhoHolds } from '../helpers/held-acts';

const h = vi.hoisted(() => ({
  serverAllowed: true,
  server: { backendId: 'backend-1', name: 'Acme', connected: true } as {
    backendId: string;
    name: string | null;
    connected: boolean;
  } | null,
  lookingAs: null as HeldActs | null,
  askedAbout: [] as Array<string | null>,
  mockPlaces: {} as Record<string, true>,
}));

// The person's answers are handed in by the suite: the read off the
// page's mirror has suites of its own.
vi.mock('@openheaders/ui/shared/permissions/useHeldActs', () => ({
  useHeldActs: (workspaceId: string | null) => {
    h.askedAbout.push(workspaceId);
    if (h.lookingAs === null) throw new Error('the suite did not say who is looking');
    return h.lookingAs;
  },
}));

vi.mock('@openheaders/ui/shared/hooks/useBackendMockPlaces', () => ({
  useBackendMockPlaces: () => h.mockPlaces,
}));

vi.mock('@openheaders/ui/workbench/settings/hooks', () => ({
  useSettingValue: (key: string) => (key === 'requests.allowServerExecution' ? h.serverAllowed : undefined),
}));

vi.mock('@openheaders/ui/workbench/execution-place/useWorkspaceServer', () => ({
  useWorkspaceServer: () => h.server,
  useEditingScopeOrgId: () => 'org-acme',
}));

vi.mock('@openheaders/ui/shared/status', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/ui/shared/status')>();
  return { ...actual, useDesktopCompanion: () => ({ state: 'not-installed', launchable: false }) };
});

vi.mock('@openheaders/ui/shared/backend', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/ui/shared/backend')>();
  return { ...actual, useBackends: () => [] };
});

import { useExecutionPlace } from '@openheaders/ui/workbench/execution-place/useExecutionPlace';

const scoped = ({ children }: { children: React.ReactNode }) => (
  <EditingScopeWorkspaceProvider workspaceId="ws-team">{children}</EditingScopeWorkspaceProvider>
);

beforeEach(() => {
  setCurrentHost('extension');
  h.serverAllowed = true;
  h.server = { backendId: 'backend-1', name: 'Acme', connected: true };
  h.lookingAs = A_PERSON_WHO_HOLDS_EVERYTHING;
  h.askedAbout = [];
  h.mockPlaces = {};
  registerCapability('requestRuntime', () => 'browser');
  registerCapability('delegatedGrpcDispatch', () => true);
  registerCapability('delegatedRequestDispatch', () => true);
  registerCapability('delegatedSessionDispatch', () => true);
  registerCapability('wsPageSession', () => true);
  registerCapability('mqttPageSession', () => true);
});

afterEach(() => {
  for (const name of [
    'requestRuntime',
    'delegatedGrpcDispatch',
    'delegatedRequestDispatch',
    'delegatedSessionDispatch',
    'wsPageSession',
    'mqttPageSession',
    'delegatedMockDispatch',
  ] as const) {
    unregisterCapability(name);
  }
});

describe('useExecutionPlace — the server switch', () => {
  it('on: a gRPC invoke resolves to the connected server with its record as the target', () => {
    const { result } = renderHook(() => useExecutionPlace({ kind: 'grpc' }), { wrapper: scoped });
    expect(result.current).toMatchObject({
      place: 'workspace-server',
      placeName: 'Acme',
      state: 'ready',
      reason: { kind: 'delegated', role: 'workspace-server', knobs: [], secretManagers: 0 },
      target: { backendId: 'backend-1' },
    });
    expect(result.current.roster.find((row) => row.role === 'workspace-server')?.available).toBe(true);
  });

  it('off: the same invoke needs the desktop app, names no target, and the Server row says why', () => {
    h.serverAllowed = false;
    const { result } = renderHook(() => useExecutionPlace({ kind: 'grpc' }), { wrapper: scoped });
    expect(result.current).toMatchObject({
      place: 'desktop-app',
      state: 'needs-companion',
      reason: { kind: 'companion-required' },
      target: null,
    });
    expect(result.current.roster.find((row) => row.role === 'workspace-server')).toEqual({
      role: 'workspace-server',
      available: false,
      reason: 'server-off',
      cta: null,
    });
    const http = renderHook(() => useExecutionPlace({ kind: 'http', preference: 'workspace-server' }), {
      wrapper: scoped,
    });
    expect(http.result.current).toMatchObject({ state: 'unsupported', reason: { kind: 'server-off' }, target: null });
  });
});

describe('useExecutionPlace — what the person holds', () => {
  const rolesOf = (roster: ReturnType<typeof useExecutionPlace>['roster']) => roster.map((row) => row.role);

  it("asks about the editing surface's workspace", () => {
    renderHook(() => useExecutionPlace({ kind: 'http' }), { wrapper: scoped });
    expect(h.askedAbout.length).toBeGreaterThan(0);
    expect(new Set(h.askedAbout)).toEqual(new Set(['ws-team']));
  });

  it('who holds every act has the server: a leg of an HTTP send, a row of its roster', () => {
    const { result } = renderHook(() => useExecutionPlace({ kind: 'http' }), { wrapper: scoped });
    expect(result.current).toMatchObject({ place: 'here', state: 'ready', alternatives: ['workspace-server'] });
    expect(rolesOf(result.current.roster)).toEqual(['here', 'desktop-app', 'workspace-server']);
  });

  it('a read-only member sends from here and has no server: no leg, no row', () => {
    h.lookingAs = A_PERSON_WHO_ONLY_READS;
    const { result } = renderHook(() => useExecutionPlace({ kind: 'http' }), { wrapper: scoped });
    expect(result.current).toMatchObject({ place: 'here', state: 'ready', alternatives: [], target: null });
    expect(rolesOf(result.current.roster)).toEqual(['here', 'desktop-app']);
  });

  it('their gRPC invoke needs the desktop app, and names no target', () => {
    h.lookingAs = A_PERSON_WHO_ONLY_READS;
    const { result } = renderHook(() => useExecutionPlace({ kind: 'grpc' }), { wrapper: scoped });
    expect(result.current).toMatchObject({
      place: 'desktop-app',
      state: 'needs-companion',
      reason: { kind: 'companion-required' },
      cta: 'download-desktop-app',
      target: null,
    });
    expect(rolesOf(result.current.roster)).toEqual(['here', 'desktop-app']);
  });

  it('their kept pick of the server cannot be honoured, whatever this device’s switch says', () => {
    h.lookingAs = A_PERSON_WHO_ONLY_READS;
    for (const serverAllowed of [true, false]) {
      h.serverAllowed = serverAllowed;
      const { result } = renderHook(() => useExecutionPlace({ kind: 'http', preference: 'workspace-server' }), {
        wrapper: scoped,
      });
      expect(result.current).toMatchObject({
        place: 'workspace-server',
        state: 'unsupported',
        reason: { kind: 'preference-unavailable', preferred: 'workspace-server' },
        target: null,
      });
    }
  });

  it('the run of a request alone brings the server back', () => {
    h.lookingAs = aPersonWhoHolds(['workspace:read', 'request:run']);
    const { result } = renderHook(() => useExecutionPlace({ kind: 'grpc' }), { wrapper: scoped });
    expect(result.current).toMatchObject({
      place: 'workspace-server',
      state: 'ready',
      target: { backendId: 'backend-1' },
    });
  });

  it('follows a role taken while the editor is open', () => {
    const { result, rerender } = renderHook(() => useExecutionPlace({ kind: 'http' }), { wrapper: scoped });
    expect(rolesOf(result.current.roster)).toEqual(['here', 'desktop-app', 'workspace-server']);
    h.lookingAs = A_PERSON_WHO_ONLY_READS;
    rerender();
    expect(rolesOf(result.current.roster)).toEqual(['here', 'desktop-app']);
  });

  it('before the page knows what they hold, the server is not there', () => {
    h.lookingAs = heldActsOfKey('');
    const { result } = renderHook(() => useExecutionPlace({ kind: 'http' }), { wrapper: scoped });
    expect(rolesOf(result.current.roster)).toEqual(['here', 'desktop-app']);
  });

  it('a mock is no send: a read-only member’s is still read at the server that runs it', () => {
    registerCapability('delegatedMockDispatch', () => true);
    h.mockPlaces = { 'backend-1': true };
    h.lookingAs = A_PERSON_WHO_ONLY_READS;
    const { result } = renderHook(() => useExecutionPlace({ kind: 'mock' }), { wrapper: scoped });
    expect(result.current).toMatchObject({
      place: 'workspace-server',
      state: 'ready',
      target: { backendId: 'backend-1' },
    });
    expect(rolesOf(result.current.roster)).toEqual(['here', 'desktop-app', 'workspace-server']);
  });
});
