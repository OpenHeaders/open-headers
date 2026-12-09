// @vitest-environment jsdom
/**
 * useArrivalTrust — a page's live reading of what its device holds
 * back of the workspace it shows: not known until the first read lands,
 * nothing held where nothing is kept, the whole workspace held where the
 * record is damaged or the read fails, each change followed, and never
 * one workspace's record answered for another.
 */

import { NOTHING_HELD, WORKSPACE_HELD } from '@openheaders/core/arrival-trust';
import { type StorageKey, setHostStorage, wsKeys } from '@openheaders/core/storage';
import { useArrivalTrust } from '@openheaders/ui/workbench/hooks/useArrivalTrust';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createMemoryHostStorage, type MemoryHostStorage } from '../../helpers/memory-host-storage';

const WS = 'wsshown1';
const OTHER = 'wsother1';
const HELD_COLLECTION = { workspaceHeld: false, heldCollections: ['col00001'] };

let storage: MemoryHostStorage;

beforeEach(() => {
  storage = createMemoryHostStorage();
  setHostStorage(storage);
});

afterEach(cleanup);

describe('useArrivalTrust', () => {
  it('is not known until the first read lands, then says the record', async () => {
    await storage.set(wsKeys(WS).arrivalTrust, HELD_COLLECTION);
    storage.holdReads();
    const { result } = renderHook(() => useArrivalTrust(WS));
    expect(result.current).toBeUndefined();
    await act(async () => storage.releaseReads());
    await waitFor(() => expect(result.current).toEqual(HELD_COLLECTION));
  });

  it('holds nothing where nothing is kept', async () => {
    const { result } = renderHook(() => useArrivalTrust(WS));
    await waitFor(() => expect(result.current).toEqual(NOTHING_HELD));
  });

  it('holds the whole workspace where what is kept is no record', async () => {
    const asKept: StorageKey<unknown> = wsKeys(WS).arrivalTrust;
    await storage.set(asKept, { workspaceHeld: 'no' });
    const { result } = renderHook(() => useArrivalTrust(WS));
    await waitFor(() => expect(result.current).toEqual(WORKSPACE_HELD));
  });

  it('holds the whole workspace where the read fails', async () => {
    storage.failReads();
    const { result } = renderHook(() => useArrivalTrust(WS));
    await waitFor(() => expect(result.current).toEqual(WORKSPACE_HELD));
  });

  it('follows each change the host keeps', async () => {
    await storage.set(wsKeys(WS).arrivalTrust, WORKSPACE_HELD);
    const { result } = renderHook(() => useArrivalTrust(WS));
    await waitFor(() => expect(result.current).toEqual(WORKSPACE_HELD));
    await act(async () => storage.set(wsKeys(WS).arrivalTrust, NOTHING_HELD));
    expect(result.current).toEqual(NOTHING_HELD);
  });

  it('keeps a change that landed before the first read, which is older', async () => {
    await storage.set(wsKeys(WS).arrivalTrust, WORKSPACE_HELD);
    storage.holdReads();
    const { result } = renderHook(() => useArrivalTrust(WS));
    await act(async () => storage.set(wsKeys(WS).arrivalTrust, NOTHING_HELD));
    expect(result.current).toEqual(NOTHING_HELD);
    await act(async () => storage.releaseReads());
    expect(result.current).toEqual(NOTHING_HELD);
  });

  it('reads nothing and knows nothing with no workspace', () => {
    const { result } = renderHook(() => useArrivalTrust(null));
    expect(result.current).toBeUndefined();
    expect(storage.reads).toEqual([]);
  });

  it("never answers one workspace's record for another", async () => {
    await storage.set(wsKeys(WS).arrivalTrust, WORKSPACE_HELD);
    const { result, rerender } = renderHook(({ id }) => useArrivalTrust(id), { initialProps: { id: WS } });
    await waitFor(() => expect(result.current).toEqual(WORKSPACE_HELD));
    storage.holdReads();
    rerender({ id: OTHER });
    expect(result.current).toBeUndefined();
    await act(async () => storage.releaseReads());
    await waitFor(() => expect(result.current).toEqual(NOTHING_HELD));
  });

  it('stops following a workspace it no longer shows', async () => {
    const { result, rerender } = renderHook(({ id }) => useArrivalTrust(id), { initialProps: { id: WS } });
    await waitFor(() => expect(result.current).toEqual(NOTHING_HELD));
    rerender({ id: OTHER });
    await waitFor(() => expect(result.current).toEqual(NOTHING_HELD));
    await act(async () => storage.set(wsKeys(WS).arrivalTrust, WORKSPACE_HELD));
    expect(result.current).toEqual(NOTHING_HELD);
  });
});
