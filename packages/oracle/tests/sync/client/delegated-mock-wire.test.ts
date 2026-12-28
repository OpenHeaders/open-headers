/**
 * The mock wire toward one place over the backend client plane: each
 * fact the door over it reads is that backend's own — its wire, its
 * stored word that it takes a mock, its frame limit — and a frame leaves
 * as its caller serialised it, on that backend and no other.
 */

import { setBackendMocksAddress, setBackendRunsMocks } from '@openheaders/core/backends';
import { DELEGATE_MOCK_STOP_CHANNEL } from '@openheaders/core/protocol';
import { setHostStorage } from '@openheaders/core/storage';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  connected: new Set<string>(),
  limits: new Map<string, number>(),
  wsRequest: vi.fn(async (_message: { type: string }, _options: Record<string, unknown>): Promise<unknown> => null),
}));

vi.mock(import('../../../src/sync/client/backend-connection-manager'), async (importOriginal) => ({
  ...(await importOriginal()),
  isBackendConnected: (backendId: string) => h.connected.has(backendId),
  backendMaxFrameBytes: (backendId: string) => h.limits.get(backendId) ?? 0,
}));
vi.mock('../../../src/sync/client/wire-request', () => ({
  wsRequest: (message: { type: string }, options: Record<string, unknown>) => h.wsRequest(message, options),
}));

import { delegatedMockWireFor } from '../../../src/sync/client/delegated-wire-client';

const BACKEND_A = 'backend-aaaa';
const BACKEND_B = 'backend-bbbb';

function createHostStorageFake(): Parameters<typeof setHostStorage>[0] {
  const map = new Map<string, unknown>();
  return {
    get: async (spec) => map.get(spec.key) as never,
    getMany: async (specs) => {
      const out: Record<string, unknown> = {};
      for (const [k, spec] of Object.entries(specs)) out[k] = map.get(spec.key);
      return out as never;
    },
    set: async (spec, value) => {
      map.set(spec.key, value);
    },
    setMany: async (writes) => {
      for (const [spec, value] of writes) map.set(spec.key, value);
    },
    remove: async (specs) => {
      const list = Array.isArray(specs) ? specs : [specs];
      for (const spec of list) map.delete(spec.key);
    },
    getValidated: async () => null,
    getValidatedArray: async () => [],
    subscribe: () => () => undefined,
  };
}

beforeEach(() => {
  setHostStorage(createHostStorageFake());
  h.connected.clear();
  h.limits.clear();
  h.wsRequest.mockClear();
});

describe('delegatedMockWireFor', () => {
  it('reads the wire, the word and the limit of the backend it names, never another’s', async () => {
    h.connected.add(BACKEND_B);
    h.limits.set(BACKEND_A, 4096);
    h.limits.set(BACKEND_B, 1024);
    await setBackendRunsMocks(BACKEND_B, true);

    const a = delegatedMockWireFor(BACKEND_A);
    const b = delegatedMockWireFor(BACKEND_B);

    expect([a.connected(), await a.runsMocks(), a.maxFrameBytes()]).toEqual([false, false, 4096]);
    expect([b.connected(), await b.runsMocks(), b.maxFrameBytes()]).toEqual([true, true, 1024]);
  });

  it('a backend that stated an address for its mocks takes one; one that stated none does not', async () => {
    await setBackendMocksAddress(BACKEND_A, { address: 'https://mocks.openheaders.io' });
    await setBackendMocksAddress(BACKEND_B, { address: null });

    expect(await delegatedMockWireFor(BACKEND_A).runsMocks()).toBe(true);
    expect(await delegatedMockWireFor(BACKEND_B).runsMocks()).toBe(false);
  });

  it('a frame leaves as serialised, on the named backend, and the place’s answer comes back', async () => {
    h.wsRequest.mockResolvedValueOnce({ success: true });
    const serialized = `{"type":"${DELEGATE_MOCK_STOP_CHANNEL}","workspaceId":"ws-1","mockUid":"mock0001"}`;

    const answer = await delegatedMockWireFor(BACKEND_A).call(DELEGATE_MOCK_STOP_CHANNEL, serialized);

    expect(answer).toEqual({ success: true });
    expect(h.wsRequest).toHaveBeenCalledExactlyOnceWith(
      { type: DELEGATE_MOCK_STOP_CHANNEL },
      { backendId: BACKEND_A, timeoutMs: 15_000, serialized },
    );
  });

  it('the wire’s own rejection reaches the caller as it is', async () => {
    h.wsRequest.mockRejectedValueOnce(new Error('timeout'));
    await expect(delegatedMockWireFor(BACKEND_A).call(DELEGATE_MOCK_STOP_CHANNEL, '{}')).rejects.toThrow('timeout');
  });
});
