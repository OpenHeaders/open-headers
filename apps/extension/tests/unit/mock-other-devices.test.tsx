// @vitest-environment jsdom
/**
 * Whether this device starts a mock for the devices on its network too:
 * the record a workspace keeps of it, the hook a mock's tab turns it
 * through — read once, followed live, written a mock at a time — and
 * what a running mock's row leaves to say when held against it.
 */

import { type HostStorage, setHostStorage, wsKeys } from '@openheaders/core/storage';
import { readMockOtherDevices, withMockOtherDevices } from '@openheaders/core/utils';
import { otherDevicesStanding } from '@openheaders/ui/workbench/components/mock/MockOtherDevicesLine';
import { useMockOtherDevices } from '@openheaders/ui/workbench/components/mock/use-mock-other-devices';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createMemoryHostStorage } from '../helpers/memory-host-storage';

const SLOT = wsKeys('ws-1').mockOtherDevices;

let storage: HostStorage;

beforeEach(() => {
  storage = createMemoryHostStorage();
  setHostStorage(storage);
});

afterEach(cleanup);

describe('the record of the mocks started for other devices', () => {
  it('reads a mock with no entry as this computer alone, and turns one off by taking its entry out', () => {
    expect(readMockOtherDevices(undefined, 'mock0001')).toBe(false);
    const on = withMockOtherDevices(undefined, 'mock0001', true);
    expect(on).toEqual({ mock0001: true });
    expect(readMockOtherDevices(on, 'mock0001')).toBe(true);
    expect(readMockOtherDevices(on, 'mock0002')).toBe(false);
    expect(withMockOtherDevices(on, 'mock0001', false)).toEqual({});
  });
});

describe('useMockOtherDevices', () => {
  it('reads the workspace’s slot, turns one mock without dropping another, and follows a turn made elsewhere', async () => {
    await storage.set(SLOT, { mock0002: true });
    const { result } = renderHook(() => useMockOtherDevices('ws-1', 'mock0001'));
    expect(result.current.on).toBe(false);

    act(() => result.current.turn(true));
    await waitFor(() => expect(result.current.on).toBe(true));
    expect(await storage.get(SLOT)).toEqual({ mock0001: true, mock0002: true });

    act(() => result.current.turn(false));
    await waitFor(() => expect(result.current.on).toBe(false));
    expect(await storage.get(SLOT)).toEqual({ mock0002: true });

    // Another tab of this device turns it.
    await act(async () => {
      await storage.set(SLOT, { mock0001: true });
    });
    expect(result.current.on).toBe(true);
  });

  it('reads as off and writes nothing with no workspace', async () => {
    const { result } = renderHook(() => useMockOtherDevices(null, 'mock0001'));
    act(() => result.current.turn(true));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(result.current.on).toBe(false);
    expect(await storage.get(wsKeys('ws-1').mockOtherDevices)).toBeUndefined();
  });
});

describe('otherDevicesStanding', () => {
  const NETWORK = ['http://192.168.1.20:8141'];

  it.each([
    ['a mock started for them that the network reaches', { otherDevices: true }, true, NETWORK, 'answers'],
    ['a mock started for them on a computer with no network address', { otherDevices: true }, true, [], 'no-address'],
    ['a mock started before the switch was turned on', { otherDevices: false }, true, [], 'pending'],
    ['a mock that still answers them after it was turned off', { otherDevices: true }, false, NETWORK, 'pending'],
    ['a place that says nothing, asked for them', {}, true, [], 'unread'],
    ['a place that says nothing, asked nothing', {}, false, [], null],
    ['a mock that answers this computer alone, as asked', { otherDevices: false }, false, [], null],
  ] as const)('%s', (_name, running, asked, addresses, standing) => {
    expect(otherDevicesStanding(running, asked, addresses)).toBe(standing);
  });
});
