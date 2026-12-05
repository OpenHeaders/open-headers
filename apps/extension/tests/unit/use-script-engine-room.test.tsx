// @vitest-environment jsdom
/**
 * useScriptEngineRoom — whether a workspace's scripts run in the
 * engine's room on this host: the host's declaration, and on a host
 * that offers a choice of modes the workspace's own mode on this
 * device, followed as it is switched.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { getHostStorage, type HostStorage, OH, setHostStorage } from '@openheaders/core/storage';
import { useScriptEngineRoom } from '@openheaders/ui/workbench/components/script-editor/use-script-engine-room';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// In-memory HostStorage — the suite-wide chrome-mock adapter stubs
// `storage.set` to a no-op, so slot round-trips need a real fake (the
// script-mode-tag precedent).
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

const WS = 'wstest01';
const OTHER_WS = 'wstest02';

async function setModes(modes: Record<string, 'developer'>): Promise<void> {
  await act(async () => {
    await getHostStorage()?.set(OH.scriptExecutionModes, modes);
  });
}

beforeEach(async () => {
  setHostStorage(createHostStorageFake());
  await getHostStorage()?.set(OH.scriptExecutionModes, {});
});

afterEach(() => {
  unregisterCapability('scriptEngineRoom');
  unregisterCapability('scriptRuntime');
  unregisterCapability('getActiveWorkspaceId');
  cleanup();
});

describe('on a host that declares no engine room', () => {
  it('is false, whatever the modes the host offers', () => {
    expect(renderHook(() => useScriptEngineRoom(WS)).result.current).toBe(false);

    registerCapability('scriptRuntime', () => ['safe', 'developer']);
    expect(renderHook(() => useScriptEngineRoom(WS)).result.current).toBe(false);
  });

  it('is false where the host says its scripts do not run in the room', () => {
    registerCapability('scriptEngineRoom', () => false);
    expect(renderHook(() => useScriptEngineRoom(WS)).result.current).toBe(false);
  });
});

describe('on a host whose room is the engine’s and that offers no choice of modes', () => {
  it('is true for every workspace, and asks the host nothing', async () => {
    registerCapability('scriptEngineRoom', () => true);
    const probe = vi.fn().mockResolvedValue({ activeWorkspaceId: WS });
    registerCapability('getActiveWorkspaceId', probe);
    await setModes({ [WS]: 'developer' });

    expect(renderHook(() => useScriptEngineRoom(WS)).result.current).toBe(true);
    expect(renderHook(() => useScriptEngineRoom(null)).result.current).toBe(true);

    registerCapability('scriptRuntime', () => ['safe']);
    const { result } = renderHook(() => useScriptEngineRoom(null));
    await act(async () => {});
    expect(result.current).toBe(true);
    expect(probe).not.toHaveBeenCalled();
  });
});

describe('on a host whose room is the engine’s and that offers Developer mode too', () => {
  beforeEach(() => {
    registerCapability('scriptEngineRoom', () => true);
    registerCapability('scriptRuntime', () => ['safe', 'developer']);
  });

  it('is true for a workspace whose scripts ride Safe', async () => {
    await setModes({ [OTHER_WS]: 'developer' });
    const { result } = renderHook(() => useScriptEngineRoom(WS));
    await act(async () => {});
    expect(result.current).toBe(true);
  });

  it('is false for a workspace in Developer mode', async () => {
    await setModes({ [WS]: 'developer' });
    const { result } = renderHook(() => useScriptEngineRoom(WS));
    await waitFor(() => expect(result.current).toBe(false));
  });

  it('follows the workspace’s mode as it is switched, there and back', async () => {
    const { result } = renderHook(() => useScriptEngineRoom(WS));
    await act(async () => {});
    expect(result.current).toBe(true);

    await setModes({ [WS]: 'developer' });
    expect(result.current).toBe(false);

    await setModes({});
    expect(result.current).toBe(true);
  });

  it('reads the host’s active workspace where the editing scope names none', async () => {
    registerCapability('getActiveWorkspaceId', async () => ({ activeWorkspaceId: WS }));
    await setModes({ [WS]: 'developer' });
    const { result } = renderHook(() => useScriptEngineRoom(null));
    await waitFor(() => expect(result.current).toBe(false));
  });
});
