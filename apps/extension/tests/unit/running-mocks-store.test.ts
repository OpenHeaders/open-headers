/**
 * The page's store of what runs: a workspace's list is read when a
 * surface begins to watch it — naming the workspace and the place — and
 * read again when the engine says the list changed or a surface asks; a
 * place that could not be asked leaves the list empty with the fact
 * beside it; an answer that comes late is dropped; unwatched, a
 * workspace reads as nothing running. A list is kept by workspace and by
 * place.
 */

import { type HostBridge, type RunningMockWire, setHostBridge } from '@openheaders/core/bridge';
import {
  __resetRunningMocksStoreForTests,
  getRunningMock,
  getRunningMocks,
  getRunningMocksReads,
  getRunningMocksSnapshot,
  installRunningMocksStore,
  refreshRunningMocks,
  subscribeRunningMocks,
  watchRunningMocks,
} from '@openheaders/ui/workbench/data/running-mocks-store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const NOTES: RunningMockWire = {
  workspaceId: 'ws-1',
  mockUid: 'mock0001',
  name: 'Notes',
  port: 8141,
  addresses: ['127.0.0.1', '::1'],
  startedAt: 1_700_000_000_000,
};

type ListAnswer = { mocks: RunningMockWire[]; refused?: { reason: 'place-unreachable' | 'no-place' } };

let answers: Array<Promise<ListAnswer | Record<string, never>>> = [];
let listChanged: (() => void) | null = null;
const call = vi.fn((_type: string, _payload: unknown) => answers.shift() ?? Promise.resolve({ mocks: [] }));

beforeEach(() => {
  setHostBridge({
    call,
    subscribe: (_type: string, handler: () => void) => {
      listChanged = handler;
      return () => {
        listChanged = null;
      };
    },
  } as unknown as HostBridge);
});

afterEach(() => {
  __resetRunningMocksStoreForTests();
  answers = [];
  listChanged = null;
  call.mockClear();
});

/** Let every pending read settle. */
async function settled(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe('the store of what runs', () => {
  it('the first watcher reads the list, naming the workspace and the place; a second reads nothing more', async () => {
    answers = [Promise.resolve({ mocks: [NOTES] })];
    const heard = vi.fn();
    subscribeRunningMocks(heard);
    const stopFirst = watchRunningMocks('ws-1', 'backend-app');
    const stopSecond = watchRunningMocks('ws-1', 'backend-app');
    await settled();

    expect(call).toHaveBeenCalledTimes(1);
    expect(call).toHaveBeenCalledWith('listRunningMocks', {
      workspaceId: 'ws-1',
      executionPlace: { backendId: 'backend-app' },
    });
    expect(heard).toHaveBeenCalledTimes(1);
    expect(getRunningMocks('ws-1', 'backend-app')).toEqual({ mocks: [NOTES], refused: null });
    expect(getRunningMock('ws-1', 'backend-app', 'mock0001')).toBe(NOTES);
    expect(getRunningMock('ws-1', 'backend-app', 'mock0002')).toBeNull();
    expect(getRunningMocks('ws-2', null).mocks).toEqual([]);

    stopFirst();
    expect(getRunningMocks('ws-1', 'backend-app').mocks).toEqual([NOTES]);
    stopSecond();
    expect(getRunningMocks('ws-1', 'backend-app').mocks).toEqual([]);
  });

  it('asks this engine’s own door where no place is named', async () => {
    watchRunningMocks('ws-1', null);
    await settled();
    expect(call).toHaveBeenCalledWith('listRunningMocks', { workspaceId: 'ws-1' });
  });

  it('reads every watched list again when the engine says the list changed, and when a surface asks', async () => {
    const stopStore = installRunningMocksStore();
    watchRunningMocks('ws-1', null);
    watchRunningMocks('ws-2', null);
    await settled();
    expect(call).toHaveBeenCalledTimes(2);

    answers = [Promise.resolve({ mocks: [NOTES] }), Promise.resolve({ mocks: [] })];
    listChanged?.();
    await settled();
    expect(call).toHaveBeenCalledTimes(4);
    expect(getRunningMocks('ws-1', null).mocks).toEqual([NOTES]);

    answers = [Promise.resolve({ mocks: [] })];
    refreshRunningMocks('ws-1');
    await settled();
    expect(call).toHaveBeenCalledTimes(5);
    expect(getRunningMocks('ws-1', null).mocks).toEqual([]);

    stopStore();
    expect(listChanged).toBeNull();
  });

  it('counts the reads that answered, whatever they brought; an unwatched workspace counts none', async () => {
    answers = [Promise.resolve({ mocks: [NOTES] })];
    watchRunningMocks('ws-1', null);
    await settled();
    expect(getRunningMocksReads('ws-1', null)).toBe(1);

    // The same list again is a read all the same: an Update changes nothing a list shows.
    answers = [Promise.resolve({ mocks: [NOTES] })];
    refreshRunningMocks('ws-1');
    await settled();
    expect(getRunningMocksReads('ws-1', null)).toBe(2);
    expect(getRunningMocksReads('ws-2', null)).toBe(0);
  });

  it('a place that could not be asked leaves the list empty with the fact beside it', async () => {
    answers = [Promise.resolve({ mocks: [], refused: { reason: 'no-place' } })];
    watchRunningMocks('ws-1', 'backend-app');
    await settled();
    expect(getRunningMocks('ws-1', 'backend-app')).toEqual({ mocks: [], refused: { reason: 'no-place' } });
  });

  it('a call that fails, or answers with no list, reads as a place that did not answer', async () => {
    answers = [Promise.reject(new Error('no handler'))];
    watchRunningMocks('ws-1', null);
    await settled();
    expect(getRunningMocks('ws-1', null)).toEqual({ mocks: [], refused: { reason: 'place-unreachable' } });

    answers = [Promise.resolve({})];
    refreshRunningMocks('ws-1');
    await settled();
    expect(getRunningMocks('ws-1', null).refused).toEqual({ reason: 'place-unreachable' });
  });

  it('drops an earlier read that answers after a later one', async () => {
    let answerEarlier: (answer: ListAnswer) => void = () => undefined;
    answers = [
      new Promise<ListAnswer>((resolve) => {
        answerEarlier = resolve;
      }),
      Promise.resolve({ mocks: [NOTES] }),
    ];
    watchRunningMocks('ws-1', null);
    refreshRunningMocks('ws-1');
    await settled();
    expect(getRunningMocks('ws-1', null).mocks).toEqual([NOTES]);

    answerEarlier({ mocks: [] });
    await settled();
    expect(getRunningMocks('ws-1', null).mocks).toEqual([NOTES]);
  });

  it('keeps a workspace’s list a place: what runs at one is not what runs at the other', async () => {
    const SERVED: RunningMockWire = {
      ...NOTES,
      port: 443,
      addresses: ['mocks.openheaders.io'],
      address: 'https://mocks.openheaders.io/notes-7f3k9q2m',
    };
    answers = [Promise.resolve({ mocks: [] }), Promise.resolve({ mocks: [SERVED] })];
    watchRunningMocks('ws-1', 'backend-app');
    watchRunningMocks('ws-1', 'backend-server');
    await settled();

    expect(getRunningMock('ws-1', 'backend-app', 'mock0001')).toBeNull();
    expect(getRunningMock('ws-1', 'backend-server', 'mock0001')).toBe(SERVED);
    expect(getRunningMocksReads('ws-1', 'backend-app')).toBe(1);
    expect(getRunningMocksReads('ws-1', null)).toBe(0);
  });

  it('hands out one value for every list, another one whenever any list changed', async () => {
    const before = getRunningMocksSnapshot();
    expect(getRunningMocksSnapshot()).toBe(before);

    answers = [Promise.resolve({ mocks: [NOTES] })];
    watchRunningMocks('ws-1', null);
    await settled();

    const after = getRunningMocksSnapshot();
    expect(after).not.toBe(before);
    expect(after.mock('ws-1', null, 'mock0001')).toBe(NOTES);
    expect(after.reading('ws-1', null).mocks).toEqual([NOTES]);
    expect(after.reads('ws-1', null)).toBe(1);
  });
});
