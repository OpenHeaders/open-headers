// @vitest-environment jsdom
/**
 * A workflow's place as its header reads it (`useWorkflowPlace`): the
 * pick kept on this device at once under the workflow's uid, the Settings
 * row beneath it, the rows as the meet of the steps', and what a place
 * away from here is handed — the secret-manager rows the steps' requests
 * name, counted once each, and the cookie jar an HTTP call leaves behind.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { wsKeys } from '@openheaders/core/storage';
import type {
  BackendConnection,
  ExecutionPlaceRole,
  MqttRequest,
  Request,
  Vault,
  VaultSecret,
  WorkflowStep,
} from '@openheaders/core/types';
import { setCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import type { HeldActs } from '@openheaders/ui/shared/permissions/held-acts';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installBackingStorage, readStorage, seedStorage } from '../helpers/chrome-storage-backing';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS } from '../helpers/held-acts';

const DESKTOP_RECORD: BackendConnection = {
  id: 'backend-desktop',
  label: 'Desktop app',
  url: 'ws://127.0.0.1:8137',
  authToken: 'token',
  autoConnect: true,
  enabled: true,
  addedAt: '2026-12-01T00:00:00.000Z',
  lastConnectedAt: null,
};

function smEntry(name: string): VaultSecret {
  return {
    uid: `sec-${name}`,
    kind: 'secret-manager',
    name,
    locator: {
      provider: 'onepassword',
      connectionId: 'conn0001',
      vault: 'Demo',
      item: 'api.openheaders.io',
      field: name,
    },
  };
}

function makeRequest(uid: string, overrides: Partial<Request> = {}): Request {
  return {
    schemaVersion: 5,
    uid,
    path: `api-requests/${uid}`,
    name: uid,
    method: 'GET',
    url: 'https://api.openheaders.io/profile',
    headers: [],
    params: [],
    body: { type: 'none' },
    auth: { type: 'none' },
    ...overrides,
  };
}

function makeMqtt(uid: string, url: string, overrides: Partial<MqttRequest> = {}): MqttRequest {
  return {
    schemaVersion: 5,
    uid,
    path: `api-requests/${uid}`,
    name: uid,
    url,
    topic: '',
    payload: '',
    topics: [],
    savedMessages: [],
    userProperties: [],
    ...overrides,
  };
}

const h = vi.hoisted(() => ({
  desktopApp: 'connected' as 'connected' | 'not-connected',
  server: null as { backendId: string; name: string | null; connected: boolean } | null,
  globalPlace: 'auto' as 'auto' | 'here' | 'desktop-app' | 'workspace-server',
  vault: { schemaVersion: 5, secrets: [] } as { schemaVersion: number; secrets: unknown[] },
  requests: {
    requests: [] as unknown[],
    graphqlRequests: [] as unknown[],
    mqttRequests: [] as unknown[],
    collectionTrees: [] as unknown[],
    collections: [] as unknown[],
    folders: [] as unknown[],
  },
  lookingAs: null as HeldActs | null,
}));

// The person's answers are handed in by the suite: the read off the
// page's mirror has suites of its own.
vi.mock('@openheaders/ui/shared/permissions/useHeldActs', () => ({
  useHeldActs: () => {
    if (h.lookingAs === null) throw new Error('the suite did not say who is looking');
    return h.lookingAs;
  },
}));

vi.mock('@openheaders/ui/workbench/settings/hooks', () => ({
  useSettingValue: (key: string) => (key === 'requests.allowServerExecution' ? true : h.globalPlace),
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

vi.mock('@openheaders/ui/shared/hooks/readers/useRequests', () => ({
  useRequests: () => h.requests,
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useEnvVarVault', () => ({
  useEnvVarVault: () => ({ vault: h.vault }),
}));

import { useWorkflowPlace } from '@openheaders/ui/workbench/components/live/use-workflow-place';

const SLOT = wsKeys('ws-1').executionPlaces.key;

const CALL_TOKEN: WorkflowStep = { uid: 'stptoken', id: 'token', requestUid: 'reqtoken', captures: [] };
const CALL_PROFILE: WorkflowStep = { uid: 'stpprofl', id: 'profile', requestUid: 'reqprofl', captures: [] };
const LISTEN: WorkflowStep = {
  uid: 'stplistn',
  id: 'probe',
  action: 'listen',
  sessionRequestUid: 'mqttprob',
  timeoutMs: 5_000,
  captures: [],
};

const TOKEN_THEN_PROFILE = { uid: 'wfprofil', steps: [CALL_TOKEN, CALL_PROFILE] };
const REBOOT_AND_CONFIRM = { uid: 'wfreboot', steps: [CALL_TOKEN, LISTEN] };

function setVault(vault: Vault): void {
  h.vault = vault;
}

const kept = (): Record<string, ExecutionPlaceRole> | undefined => readStorage(SLOT);

beforeEach(() => {
  installBackingStorage();
  setCurrentHost('extension');
  h.desktopApp = 'connected';
  h.server = { backendId: 'backend-acme', name: 'Acme', connected: true };
  h.globalPlace = 'auto';
  h.lookingAs = A_PERSON_WHO_HOLDS_EVERYTHING;
  setVault({ schemaVersion: 5, secrets: [] });
  h.requests = {
    requests: [makeRequest('reqtoken'), makeRequest('reqprofl')],
    graphqlRequests: [],
    mqttRequests: [makeMqtt('mqttprob', 'mqtts://broker.openheaders.io:8883')],
    collectionTrees: [],
    collections: [],
    folders: [],
  };
  registerCapability('wsPageSession', () => true);
  registerCapability('mqttPageSession', () => true);
  registerCapability('delegatedRequestDispatch', () => true);
  registerCapability('delegatedSessionDispatch', () => true);
});

afterEach(() => {
  unregisterCapability('wsPageSession');
  unregisterCapability('mqttPageSession');
  unregisterCapability('delegatedRequestDispatch');
  unregisterCapability('delegatedSessionDispatch');
  unregisterCapability('requestRuntime');
});

describe('a workflow of calls on the extension', () => {
  it('with nothing picked runs here, every connected place on offer', () => {
    const { result } = renderHook(() => useWorkflowPlace('ws-1', TOKEN_THEN_PROFILE));
    expect(result.current.preference).toBe('auto');
    expect(result.current.resolved).toMatchObject({
      place: 'here',
      state: 'ready',
      reason: { kind: 'runs-here-browser' },
      target: null,
      alternatives: ['desktop-app', 'workspace-server'],
    });
    expect(result.current.resolved.roster.map((row) => row.available)).toEqual([true, true, true]);
  });

  it('for who may not run a request the server is no place of it: no leg, no row', () => {
    h.lookingAs = A_PERSON_WHO_ONLY_READS;
    const { result } = renderHook(() => useWorkflowPlace('ws-1', TOKEN_THEN_PROFILE));
    expect(result.current.resolved).toMatchObject({ place: 'here', state: 'ready', alternatives: ['desktop-app'] });
    expect(result.current.resolved.roster.map((row) => row.role)).toEqual(['here', 'desktop-app']);
  });

  it('a pick is kept on this device at once, under the workflow, and the place follows it', async () => {
    const { result } = renderHook(() => useWorkflowPlace('ws-1', TOKEN_THEN_PROFILE));
    act(() => result.current.pick('workspace-server'));

    await waitFor(() => expect(kept()).toEqual({ wfprofil: 'workspace-server' }));
    await waitFor(() => expect(result.current.preference).toBe('workspace-server'));
    expect(result.current.resolved).toMatchObject({
      place: 'workspace-server',
      placeName: 'Acme',
      state: 'ready',
      target: { backendId: 'backend-acme' },
    });
  });

  it('Reset to automatic clears the pick back to the Settings row', async () => {
    seedStorage(SLOT, { wfprofil: 'desktop-app', wfother0: 'here' });
    const { result } = renderHook(() => useWorkflowPlace('ws-1', TOKEN_THEN_PROFILE));
    await waitFor(() => expect(result.current.preference).toBe('desktop-app'));
    expect(result.current.resolved.target).toEqual({ backendId: 'backend-desktop' });

    act(() => result.current.pick(null));
    await waitFor(() => expect(kept()).toEqual({ wfother0: 'here' }));
    await waitFor(() => expect(result.current.resolved.place).toBe('here'));
    expect(result.current.preference).toBe('auto');
  });

  it('follows the Settings row while nothing is picked, and reads as following it', () => {
    h.globalPlace = 'desktop-app';
    const { result } = renderHook(() => useWorkflowPlace('ws-1', TOKEN_THEN_PROFILE));
    expect(result.current.preference).toBe('auto');
    expect(result.current.resolved).toMatchObject({ place: 'desktop-app', state: 'ready' });
  });

  it('a picked place that is down is named, never replaced', async () => {
    h.desktopApp = 'not-connected';
    seedStorage(SLOT, { wfprofil: 'desktop-app' });
    const { result } = renderHook(() => useWorkflowPlace('ws-1', TOKEN_THEN_PROFILE));
    await waitFor(() => expect(result.current.resolved.state).toBe('unsupported'));
    expect(result.current.resolved).toMatchObject({
      place: 'desktop-app',
      reason: { kind: 'preference-unavailable', preferred: 'desktop-app' },
      target: null,
    });
  });

  it('with no workspace in scope nothing is kept', async () => {
    const { result } = renderHook(() => useWorkflowPlace(null, TOKEN_THEN_PROFILE));
    act(() => result.current.pick('workspace-server'));
    await act(async () => {});
    expect(kept()).toBeUndefined();
    expect(result.current.preference).toBe('auto');
  });
});

describe('a workflow with a Listen on a raw TCP broker', () => {
  it('cannot run in the browser: the whole run goes to the first connected place', () => {
    const { result } = renderHook(() => useWorkflowPlace('ws-1', REBOOT_AND_CONFIRM));
    expect(result.current.resolved).toMatchObject({
      place: 'desktop-app',
      state: 'ready',
      target: { backendId: 'backend-desktop' },
    });
    expect(result.current.resolved.roster[0]).toEqual({
      role: 'here',
      available: false,
      reason: 'kind-not-here',
      cta: null,
    });
  });
});

describe('what a place away from here is handed', () => {
  beforeEach(() => {
    setVault({ schemaVersion: 5, secrets: [smEntry('clientSecret'), smEntry('brokerPassword'), smEntry('unused')] });
    seedStorage(SLOT, { wfprofil: 'workspace-server', wfreboot: 'workspace-server' });
  });

  it('counts the secret-manager rows the steps’ requests name, once each, a row switched off left out', async () => {
    h.requests = {
      ...h.requests,
      requests: [
        makeRequest('reqtoken', {
          headers: [
            { uid: 'hdrsecrt', key: 'X-Client-Secret', value: '{{vault.clientSecret}}' },
            { uid: 'hdrunusd', key: 'X-Unused', value: '{{vault.unused}}', enabled: false },
          ],
        }),
        makeRequest('reqprofl', { url: 'https://api.openheaders.io/profile?key={{clientSecret}}' }),
      ],
      mqttRequests: [
        makeMqtt('mqttprob', 'mqtts://broker.openheaders.io:8883', { clientId: '{{vault.brokerPassword}}' }),
      ],
    };
    const calls = renderHook(() => useWorkflowPlace('ws-1', TOKEN_THEN_PROFILE));
    await waitFor(() => expect(calls.result.current.resolved.place).toBe('workspace-server'));
    expect(calls.result.current.resolved.reason).toMatchObject({ kind: 'delegated', secretManagers: 1 });

    const withListen = renderHook(() => useWorkflowPlace('ws-1', REBOOT_AND_CONFIRM));
    await waitFor(() => expect(withListen.result.current.resolved.place).toBe('workspace-server'));
    expect(withListen.result.current.resolved.reason).toMatchObject({ kind: 'delegated', secretManagers: 2 });
  });

  it('names the cookie jar where an HTTP call would have carried the browser’s cookies', async () => {
    h.requests = {
      ...h.requests,
      requests: [makeRequest('reqtoken', { credentialsMode: 'include' }), makeRequest('reqprofl')],
    };
    const { result } = renderHook(() => useWorkflowPlace('ws-1', TOKEN_THEN_PROFILE));
    await waitFor(() => expect(result.current.resolved.place).toBe('workspace-server'));
    expect(result.current.resolved.reason).toMatchObject({ kind: 'delegated', knobs: ['cookieJar'] });
  });

  it('reads the cookie knob a collection hands down to a call', async () => {
    h.requests = {
      ...h.requests,
      collectionTrees: [{ uid: 'colpaymt', tree: [{ type: 'request', uid: 'reqprofl' }] }],
      collections: [{ uid: 'colpaymt', name: 'Payments', settings: { http: { credentialsMode: 'include' } } }],
    };
    const { result } = renderHook(() => useWorkflowPlace('ws-1', TOKEN_THEN_PROFILE));
    await waitFor(() => expect(result.current.resolved.place).toBe('workspace-server'));
    expect(result.current.resolved.reason).toMatchObject({ kind: 'delegated', knobs: ['cookieJar'] });
  });

  it('names no cookie jar from a node runtime, whose jar travels with the send', async () => {
    registerCapability('requestRuntime', () => 'node');
    h.requests = {
      ...h.requests,
      requests: [makeRequest('reqtoken', { credentialsMode: 'include' }), makeRequest('reqprofl')],
    };
    const { result } = renderHook(() => useWorkflowPlace('ws-1', TOKEN_THEN_PROFILE));
    await waitFor(() => expect(result.current.resolved.place).toBe('workspace-server'));
    expect(result.current.resolved.reason).toMatchObject({ kind: 'delegated', knobs: [] });
  });
});
