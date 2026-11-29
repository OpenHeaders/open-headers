/**
 * A listed row's own Connect and Disconnect —
 * `useBackendEnableSwitch.setEnabled`.
 *
 * Pins the gate over the `OH.backends` registry:
 *   - a dial nothing took, or one a place of another protocol version
 *     took, turns the Connect down: nothing is enabled, and the reason is
 *     held for the row until dismissed or tried again;
 *   - a credential the place no longer takes is not turned down: the
 *     record is enabled, so its row can say what brings it back;
 *   - while the gate's dial is out the record is the one connecting;
 *   - a welcomed dial enables the record, and a first join follows the
 *     surface onto the workspace it adopts;
 *   - disabling never probes and never forgets config (kill switch);
 *   - the probe presents the record's own URL + paired token.
 */

import {
  __clearBackendsForTests,
  createBackend,
  getBackend,
  recordBackendIdentityChange,
  recordBackendOrgConflict,
  refreshBackendsFromHostStorage,
  updateBackend,
} from '@openheaders/core/backends';
import { type HostBridge, setHostBridge } from '@openheaders/core/bridge';
import { type HostStorage, requireHostStorage, setHostStorage } from '@openheaders/core/storage';
import type { BackendSyncStatusSnapshot } from '@openheaders/core/types';
import { setCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import { SurfaceWorkspaceAdoptProvider } from '@openheaders/ui/workbench/hooks/SurfaceWorkspaceAdoptContext';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { App as AntApp } from 'antd';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockProbe = vi.fn();
vi.mock('@openheaders/ui/shared/backend', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/ui/shared/backend')>();
  return { ...actual, probeBackendConnection: (...args: unknown[]) => mockProbe(...args) };
});

import { useBackendEnableSwitch } from '@openheaders/ui/workbench/settings/components/use-backend-enable-switch';

function createHostStorageFake(): HostStorage {
  const map = new Map<string, unknown>();
  const listeners = new Map<string, Set<() => void>>();
  const notify = (key: string): void => {
    for (const fn of listeners.get(key) ?? []) fn();
  };
  return {
    get: async (spec) => map.get(spec.key) as never,
    getMany: async (specs) => {
      const out: Record<string, unknown> = {};
      for (const [k, spec] of Object.entries(specs)) out[k] = map.get(spec.key);
      return out as never;
    },
    set: async (spec, value) => {
      map.set(spec.key, value);
      notify(spec.key);
    },
    setMany: async (writes) => {
      for (const [spec, value] of writes) {
        map.set(spec.key, value);
        notify(spec.key);
      }
    },
    remove: async (specs) => {
      const list = Array.isArray(specs) ? specs : [specs];
      for (const spec of list) {
        map.delete(spec.key);
        notify(spec.key);
      }
    },
    getValidated: async () => null,
    getValidatedArray: async () => [],
    subscribe: (spec, handler) => {
      let bucket = listeners.get(spec.key);
      if (!bucket) {
        bucket = new Set();
        listeners.set(spec.key, bucket);
      }
      const fn = (): void => handler(map.get(spec.key) as never);
      bucket.add(fn);
      return () => bucket?.delete(fn);
    },
  };
}

const wrapper = ({ children }: { children: ReactNode }): ReactNode => <AntApp>{children}</AntApp>;

function createSyncStatusBridgeFake(): { bridge: HostBridge; emitGreen: (backendId: string) => void } {
  const listeners = new Set<(payload: BackendSyncStatusSnapshot) => void>();
  const bridge: HostBridge = {
    call: () => Promise.reject(new Error('not implemented')),
    broadcast: () => {},
    subscribe: (type, handler) => {
      const fn = handler as (payload: BackendSyncStatusSnapshot) => void;
      if (type === 'backendSyncStatusUpdated') listeners.add(fn);
      return () => listeners.delete(fn);
    },
    presence: () => () => {},
  };
  return {
    bridge,
    emitGreen: (backendId) => {
      for (const fn of [...listeners]) fn({ [backendId]: { state: 'green', message: 'Synced' } });
    },
  };
}

beforeEach(async () => {
  mockProbe.mockReset();
  setCurrentHost('extension');
  setHostStorage(createHostStorageFake());
  __clearBackendsForTests();
  await refreshBackendsFromHostStorage();
});

// Unmount inside act so React's queued work settles before the timers
// are restored and the file's window is torn down.
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const WELCOMED = { ok: true, latencyMs: 5, protocolVersion: 1, role: 'extension', agent: 'x' };

describe('useBackendEnableSwitch.setEnabled', () => {
  it('a dial nothing took turns the Connect down: not enabled, and the reason held until dismissed', async () => {
    const record = await createBackend({ url: 'ws://127.0.0.1:8137' });
    mockProbe.mockResolvedValue({ ok: false, reason: 'timeout' });
    const { result } = renderHook(() => useBackendEnableSwitch(), { wrapper });

    let flipped = true;
    await act(async () => {
      flipped = await result.current.setEnabled(record, true);
    });

    expect(flipped).toBe(false);
    expect(mockProbe).toHaveBeenCalledTimes(1);
    expect(getBackend(record.id)?.enabled).toBe(false);
    expect(result.current.refusalOf(record.id)).toBe('unanswered');
    expect(result.current.busy).toBe(false);

    act(() => result.current.dismissRefusal(record.id));
    expect(result.current.refusalOf(record.id)).toBeNull();
  });

  it.each([
    ['protocol-too-old', 'server-newer'],
    ['protocol-too-new', 'server-older'],
  ] as const)('a place that answers %s is turned down as %s', async (rejectReason, refusal) => {
    const record = await createBackend({ url: 'wss://team.openheaders.io' });
    mockProbe.mockResolvedValue({ ok: false, reason: 'handshake-rejected', rejectReason });
    const { result } = renderHook(() => useBackendEnableSwitch(), { wrapper });

    await act(async () => {
      await result.current.setEnabled(record, true);
    });

    expect(getBackend(record.id)?.enabled).toBe(false);
    expect(result.current.refusalOf(record.id)).toBe(refusal);
  });

  it('a credential the place no longer takes is not turned down: the record is enabled for its row to repair', async () => {
    const record = await createBackend({ url: 'wss://team.openheaders.io', authToken: 'oh_old' });
    mockProbe.mockResolvedValue({ ok: false, reason: 'handshake-rejected', rejectReason: 'auth-required' });
    const adopt = vi.fn(async () => undefined);
    const adopting = ({ children }: { children: ReactNode }): ReactNode => (
      <AntApp>
        <SurfaceWorkspaceAdoptProvider adopt={adopt}>{children}</SurfaceWorkspaceAdoptProvider>
      </AntApp>
    );
    const { result } = renderHook(() => useBackendEnableSwitch(), { wrapper: adopting });

    let flipped = false;
    await act(async () => {
      flipped = await result.current.setEnabled(record, true);
    });

    expect(flipped).toBe(true);
    expect(getBackend(record.id)).toMatchObject({ enabled: true, authToken: 'oh_old' });
    expect(result.current.refusalOf(record.id)).toBeNull();
    expect(adopt).not.toHaveBeenCalled();
  });

  it('the record is the one connecting while the dial is out, and a try again forgets the last reason', async () => {
    const record = await createBackend({ url: 'ws://127.0.0.1:8137' });
    mockProbe.mockResolvedValueOnce({ ok: false, reason: 'timeout' });
    const { result } = renderHook(() => useBackendEnableSwitch(), { wrapper });
    await act(async () => {
      await result.current.setEnabled(record, true);
    });
    expect(result.current.refusalOf(record.id)).toBe('unanswered');

    let welcome: (probed: unknown) => void = () => undefined;
    mockProbe.mockReturnValueOnce(new Promise((resolve) => (welcome = resolve)));
    let pending: Promise<boolean> = Promise.resolve(false);
    act(() => {
      pending = result.current.setEnabled(record, true);
    });

    await waitFor(() => expect(result.current.connectingId).toBe(record.id));
    expect(result.current.busy).toBe(true);
    expect(result.current.refusalOf(record.id)).toBeNull();
    expect(getBackend(record.id)?.enabled).toBe(false);

    await act(async () => {
      welcome(WELCOMED);
      await pending;
    });
    expect(result.current.connectingId).toBeNull();
    expect(getBackend(record.id)?.enabled).toBe(true);
  });

  it('a welcomed dial enables the record, and a first join follows the surface onto what it adopts', async () => {
    const record = await createBackend({ url: 'ws://127.0.0.1:8137' });
    mockProbe.mockResolvedValue(WELCOMED);
    const adopt = vi.fn(async () => undefined);
    const adopting = ({ children }: { children: ReactNode }): ReactNode => (
      <AntApp>
        <SurfaceWorkspaceAdoptProvider adopt={adopt}>{children}</SurfaceWorkspaceAdoptProvider>
      </AntApp>
    );
    const { result } = renderHook(() => useBackendEnableSwitch(), { wrapper: adopting });

    await act(async () => {
      await result.current.setEnabled(record, true);
    });

    expect(mockProbe).toHaveBeenCalledTimes(1);
    expect(getBackend(record.id)?.enabled).toBe(true);
    expect(adopt).toHaveBeenCalledTimes(1);
    expect(result.current.busy).toBe(false);
  });

  it('disables without a probe and without forgetting config (kill switch)', async () => {
    const created = await createBackend({ url: 'ws://127.0.0.1:8137', authToken: 'kept-token' });
    const record = await updateBackend(created.id, { enabled: true });
    const { result } = renderHook(() => useBackendEnableSwitch(), { wrapper });

    await act(async () => {
      if (record) await result.current.setEnabled(record, false);
    });

    expect(mockProbe).not.toHaveBeenCalled();
    expect(getBackend(created.id)?.enabled).toBe(false);
    // Kill switch, not amnesia: the paired token survives the disable.
    expect(getBackend(created.id)?.authToken).toBe('kept-token');
  });

  it('presents the record own URL + auth token to the probe', async () => {
    const record = await createBackend({ url: 'ws://127.0.0.1:9999', authToken: 'tok-123' });
    mockProbe.mockResolvedValue({ ok: false, reason: 'timeout' });
    const { result } = renderHook(() => useBackendEnableSwitch(), { wrapper });

    await act(async () => {
      await result.current.setEnabled(record, true);
    });

    expect(mockProbe).toHaveBeenCalledWith(
      'ws://127.0.0.1:9999',
      expect.objectContaining({ authToken: 'tok-123', role: 'extension' }),
    );
  });

  it('a first join that is refused ends the wait at once (never adopts)', async () => {
    const record = await createBackend({ url: 'ws://127.0.0.1:8137' });
    mockProbe.mockResolvedValue(WELCOMED);
    // Adoption never settles — a refused join has nothing to adopt. The
    // flip must resolve via the refusal race, not the settle timeout.
    const hangingAdopt = () => new Promise<void>(() => {});
    const refusedWrapper = ({ children }: { children: ReactNode }): ReactNode => (
      <AntApp>
        <SurfaceWorkspaceAdoptProvider adopt={hangingAdopt}>{children}</SurfaceWorkspaceAdoptProvider>
      </AntApp>
    );
    vi.useFakeTimers();
    const { result } = renderHook(() => useBackendEnableSwitch(), { wrapper: refusedWrapper });

    await act(async () => {
      const pending = result.current.setEnabled(record, true);
      await vi.advanceTimersByTimeAsync(100);
      await recordBackendOrgConflict({
        backendId: record.id,
        orgId: 'org-refused',
        orgName: 'Refused Org',
        boundBackendId: 'backend-original',
      });
      await vi.advanceTimersByTimeAsync(100);
      await pending;
    });

    expect(getBackend(record.id)?.enabled).toBe(true);
    expect(result.current.busy).toBe(false);
  });

  it('a held identity change ends the wait at once (a different host answers)', async () => {
    const record = await createBackend({ url: 'ws://192.168.1.20:8137' });
    mockProbe.mockResolvedValue(WELCOMED);
    const hangingAdopt = () => new Promise<void>(() => {});
    const heldWrapper = ({ children }: { children: ReactNode }): ReactNode => (
      <AntApp>
        <SurfaceWorkspaceAdoptProvider adopt={hangingAdopt}>{children}</SurfaceWorkspaceAdoptProvider>
      </AntApp>
    );
    vi.useFakeTimers();
    const { result } = renderHook(() => useBackendEnableSwitch(), { wrapper: heldWrapper });

    await act(async () => {
      const pending = result.current.setEnabled(record, true);
      await vi.advanceTimersByTimeAsync(100);
      await recordBackendIdentityChange({
        backendId: record.id,
        previousOrgId: 'org-before',
        previousOrgName: 'Server Before',
        nextOrgId: 'org-after',
        nextOrgName: 'Server After',
        resolution: 'pending',
      });
      await vi.advanceTimersByTimeAsync(100);
      await pending;
    });

    expect(getBackend(record.id)?.enabled).toBe(true);
    expect(result.current.busy).toBe(false);
  });

  it('the wire going green ends the wait when the active workspace never changes', async () => {
    const record = await createBackend({ url: 'ws://127.0.0.1:8137' });
    mockProbe.mockResolvedValue(WELCOMED);
    const fake = createSyncStatusBridgeFake();
    setHostBridge(fake.bridge);
    // The join promotes the workspace this surface is already on — the
    // adopt settle never fires; the green race must end the wait.
    const hangingAdopt = () => new Promise<void>(() => {});
    const greenWrapper = ({ children }: { children: ReactNode }): ReactNode => (
      <AntApp>
        <SurfaceWorkspaceAdoptProvider adopt={hangingAdopt}>{children}</SurfaceWorkspaceAdoptProvider>
      </AntApp>
    );
    vi.useFakeTimers();
    const { result } = renderHook(() => useBackendEnableSwitch(), { wrapper: greenWrapper });

    await act(async () => {
      const pending = result.current.setEnabled(record, true);
      await vi.advanceTimersByTimeAsync(100);
      fake.emitGreen(record.id);
      await vi.advanceTimersByTimeAsync(300);
      await pending;
    });

    expect(getBackend(record.id)?.enabled).toBe(true);
    expect(result.current.busy).toBe(false);
  });

  it('aborts the flip when the host refuses to store the record', async () => {
    const record = await createBackend({ url: 'ws://127.0.0.1:8137' });
    mockProbe.mockResolvedValue(WELCOMED);
    // A cipher-less host refuses the sensitive registry slot — the probe
    // passed, but the commit cannot land, so nothing may claim it did.
    setHostStorage({
      ...requireHostStorage(),
      set: () => Promise.reject(new Error('no cipher; refusing to write sensitive slot "oh.backends"')),
    });
    const { result } = renderHook(() => useBackendEnableSwitch(), { wrapper });

    let flipped = true;
    await act(async () => {
      flipped = await result.current.setEnabled(record, true);
    });

    expect(flipped).toBe(false);
    expect(getBackend(record.id)?.enabled).toBe(false);
    expect(result.current.busy).toBe(false);
  });

  it('a same-state flip is a no-op', async () => {
    const record = await createBackend({ url: 'ws://127.0.0.1:8137' });
    const { result } = renderHook(() => useBackendEnableSwitch(), { wrapper });

    await act(async () => {
      await result.current.setEnabled(record, false);
    });

    expect(mockProbe).not.toHaveBeenCalled();
    expect(getBackend(record.id)?.enabled).toBe(false);
  });
});
