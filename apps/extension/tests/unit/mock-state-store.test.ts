/**
 * The page's store of a running mock's state: read when a surface begins
 * to watch the mock — naming the workspace, the mock and the place; read
 * again at a tick of that mock's calls, when the list of what runs
 * changed, and when a surface asks after its own Clear; a mock that does
 * not run reads as no lists; a place that could not be asked leaves the
 * lists with the fact beside them; an answer that comes late is dropped.
 */

import {
  type HostBridge,
  type MockCallsChangedWire,
  type MockListStateWire,
  setHostBridge,
} from '@openheaders/core/bridge';
import {
  __resetMockStateStoreForTests,
  getMockState,
  installMockStateStore,
  refreshMockState,
  subscribeMockState,
  watchMockState,
} from '@openheaders/ui/workbench/data/mock-state-store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const NOTES: MockListStateWire = { routeUid: 'list0001', rows: [{ id: 1, title: 'Buy milk' }] };
const MORE: MockListStateWire = {
  routeUid: 'list0001',
  rows: [
    { id: 1, title: 'Buy milk' },
    { id: 2, title: 'Call John Doe' },
  ],
};

type StateAnswer =
  | { lists: MockListStateWire[] | null; refused?: { reason: 'place-unreachable' | 'no-place' } }
  | Record<string, never>;

let answers: Array<Promise<StateAnswer>> = [];
const heard = new Map<string, (payload?: MockCallsChangedWire) => void>();
const call = vi.fn((_type: string, _payload: unknown) => answers.shift() ?? Promise.resolve({ lists: null }));

beforeEach(() => {
  setHostBridge({
    call,
    subscribe: (type: string, handler: (payload?: MockCallsChangedWire) => void) => {
      heard.set(type, handler);
      return () => {
        heard.delete(type);
      };
    },
  } as unknown as HostBridge);
});

afterEach(() => {
  __resetMockStateStoreForTests();
  answers = [];
  heard.clear();
  call.mockClear();
});

/** Let every pending read settle. */
async function settled(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function tick(mockUid = 'mock0001'): void {
  heard.get('mockCallsChanged')?.({ workspaceId: 'ws-1', mockUid, startedAt: 1_700_000_000_000, latestSeq: 1 });
}

describe('the store of a running mock’s state', () => {
  it('the first watcher reads the lists, naming the workspace, the mock and the place', async () => {
    answers = [Promise.resolve({ lists: [NOTES] })];
    const listener = vi.fn();
    subscribeMockState(listener);
    const stopFirst = watchMockState('ws-1', 'mock0001', 'backend-app');
    const stopSecond = watchMockState('ws-1', 'mock0001', 'backend-app');
    await settled();

    expect(call).toHaveBeenCalledTimes(1);
    expect(call).toHaveBeenCalledWith('getMockState', {
      workspaceId: 'ws-1',
      mockUid: 'mock0001',
      executionPlace: { backendId: 'backend-app' },
    });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(getMockState('ws-1', 'mock0001')).toEqual({ lists: [NOTES], refused: null });
    expect(getMockState('ws-1', 'mock0002')).toEqual({ lists: null, refused: null });

    stopFirst();
    expect(getMockState('ws-1', 'mock0001').lists).toEqual([NOTES]);
    stopSecond();
    expect(getMockState('ws-1', 'mock0001')).toEqual({ lists: null, refused: null });
  });

  it('asks this engine’s own door where no place is named', async () => {
    watchMockState('ws-1', 'mock0001', null);
    await settled();
    expect(call).toHaveBeenCalledWith('getMockState', { workspaceId: 'ws-1', mockUid: 'mock0001' });
  });

  it('a tick of this mock’s calls reads the lists again; a tick of another mock reads nothing', async () => {
    const stopStore = installMockStateStore();
    answers = [Promise.resolve({ lists: [NOTES] })];
    watchMockState('ws-1', 'mock0001', null);
    await settled();

    tick('mock0002');
    await settled();
    expect(call).toHaveBeenCalledTimes(1);

    answers = [Promise.resolve({ lists: [MORE] })];
    tick();
    await settled();
    expect(call).toHaveBeenCalledTimes(2);
    expect(getMockState('ws-1', 'mock0001').lists).toEqual([MORE]);

    stopStore();
    expect(heard.size).toBe(0);
  });

  it('reads again when the list of what runs changed: a mock that stopped keeps no lists', async () => {
    installMockStateStore();
    answers = [Promise.resolve({ lists: [NOTES] })];
    watchMockState('ws-1', 'mock0001', null);
    await settled();

    answers = [Promise.resolve({ lists: null })];
    heard.get('runningMocksChanged')?.();
    await settled();
    expect(call).toHaveBeenCalledTimes(2);
    expect(getMockState('ws-1', 'mock0001')).toEqual({ lists: null, refused: null });
  });

  it('reads a mock’s lists again when a surface asks after its own Clear', async () => {
    answers = [Promise.resolve({ lists: [MORE] })];
    watchMockState('ws-1', 'mock0001', null);
    await settled();

    answers = [Promise.resolve({ lists: [NOTES] })];
    refreshMockState('ws-1', 'mock0002');
    refreshMockState('ws-1', 'mock0001');
    await settled();
    expect(call).toHaveBeenCalledTimes(2);
    expect(getMockState('ws-1', 'mock0001').lists).toEqual([NOTES]);
  });

  it('a place that could not be asked, and a call that got no fact, leave the lists with the fact beside them', async () => {
    installMockStateStore();
    answers = [Promise.resolve({ lists: [NOTES] })];
    watchMockState('ws-1', 'mock0001', 'backend-app');
    await settled();

    answers = [Promise.resolve({ lists: null, refused: { reason: 'no-place' } })];
    tick();
    await settled();
    expect(getMockState('ws-1', 'mock0001')).toEqual({ lists: [NOTES], refused: { reason: 'no-place' } });

    answers = [Promise.reject(new Error('no handler'))];
    tick();
    await settled();
    expect(getMockState('ws-1', 'mock0001').refused).toEqual({ reason: 'place-unreachable' });

    answers = [Promise.resolve({})];
    tick();
    await settled();
    expect(getMockState('ws-1', 'mock0001')).toEqual({ lists: [NOTES], refused: { reason: 'place-unreachable' } });

    answers = [Promise.resolve({ lists: [MORE] })];
    tick();
    await settled();
    expect(getMockState('ws-1', 'mock0001')).toEqual({ lists: [MORE], refused: null });
  });

  it('drops an earlier read that answers after a later one', async () => {
    installMockStateStore();
    let answerEarlier: (answer: StateAnswer) => void = () => undefined;
    answers = [
      new Promise<StateAnswer>((resolve) => {
        answerEarlier = resolve;
      }),
      Promise.resolve({ lists: [MORE] }),
    ];
    watchMockState('ws-1', 'mock0001', null);
    tick();
    await settled();
    expect(getMockState('ws-1', 'mock0001').lists).toEqual([MORE]);

    answerEarlier({ lists: [NOTES] });
    await settled();
    expect(getMockState('ws-1', 'mock0001').lists).toEqual([MORE]);
  });
});
