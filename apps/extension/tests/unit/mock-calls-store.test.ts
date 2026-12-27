/**
 * The page's store of a mock's calls: read when a surface begins to
 * watch the mock — naming the workspace, the mock and the place — then
 * after the number the page holds; read again at a tick that tells of a
 * call the page does not hold, and when the list of what runs changed;
 * rows of another log dropped and the new log read from its first call;
 * a place that could not be asked leaves the rows with the fact beside
 * them; an answer that comes late is dropped.
 */

import {
  type HostBridge,
  type MockCallRowWire,
  type MockCallsChangedWire,
  type MockLogEventWire,
  setHostBridge,
} from '@openheaders/core/bridge';
import { MOCK_LOG_ROWS } from '@openheaders/core/mock';
import {
  __resetMockCallsStoreForTests,
  getMockCalls,
  installMockCallsStore,
  subscribeMockCalls,
  watchMockCalls,
} from '@openheaders/ui/workbench/data/mock-calls-store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const STARTED = 1_700_000_000_000;
const RESTARTED = 1_700_000_600_000;

function row(seq: number, overrides: Partial<MockCallRowWire> = {}): MockCallRowWire {
  return {
    seq,
    at: STARTED + seq * 1000,
    method: 'GET',
    path: '/notes',
    status: 200,
    routeUid: 'route001',
    answerUid: 'answer01',
    ...overrides,
  };
}

type CallsAnswer =
  | {
      startedAt: number | null;
      calls: MockCallRowWire[];
      events?: MockLogEventWire[];
      refused?: { reason: 'place-unreachable' | 'no-place' };
    }
  | Record<string, never>;

let answers: Array<Promise<CallsAnswer>> = [];
const heard = new Map<string, (payload?: MockCallsChangedWire) => void>();
const call = vi.fn(
  (_type: string, _payload: unknown) => answers.shift() ?? Promise.resolve({ startedAt: null, calls: [] }),
);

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
  __resetMockCallsStoreForTests();
  answers = [];
  heard.clear();
  call.mockClear();
});

/** Let every pending read settle. */
async function settled(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function tick(latestSeq: number, startedAt = STARTED, mockUid = 'mock0001'): void {
  heard.get('mockCallsChanged')?.({ workspaceId: 'ws-1', mockUid, startedAt, latestSeq });
}

describe('the store of a mock’s calls', () => {
  it('the first watcher reads every call, naming the workspace, the mock and the place', async () => {
    answers = [Promise.resolve({ startedAt: STARTED, calls: [row(1), row(2)] })];
    const listener = vi.fn();
    subscribeMockCalls(listener);
    const stopFirst = watchMockCalls('ws-1', 'mock0001', 'backend-app');
    const stopSecond = watchMockCalls('ws-1', 'mock0001', 'backend-app');
    await settled();

    expect(call).toHaveBeenCalledTimes(1);
    expect(call).toHaveBeenCalledWith('getMockCalls', {
      workspaceId: 'ws-1',
      mockUid: 'mock0001',
      executionPlace: { backendId: 'backend-app' },
    });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(getMockCalls('ws-1', 'mock0001')).toEqual({
      startedAt: STARTED,
      calls: [row(1), row(2)],
      events: [],
      refused: null,
    });
    expect(getMockCalls('ws-1', 'mock0002').calls).toEqual([]);

    stopFirst();
    expect(getMockCalls('ws-1', 'mock0001').calls).toHaveLength(2);
    stopSecond();
    expect(getMockCalls('ws-1', 'mock0001')).toEqual({ startedAt: null, calls: [], events: [], refused: null });
  });

  it('holds each call’s header names as its row carried them, and none for a row that carried none', async () => {
    const stopStore = installMockCallsStore();
    answers = [Promise.resolve({ startedAt: STARTED, calls: [row(1, { headerNames: ['host', 'authorization'] })] })];
    watchMockCalls('ws-1', 'mock0001', null);
    await settled();

    answers = [Promise.resolve({ startedAt: STARTED, calls: [row(2, { headerNames: ['host'] }), row(3)] })];
    tick(3);
    await settled();
    expect(getMockCalls('ws-1', 'mock0001').calls.map((held) => held.headerNames)).toEqual([
      ['host', 'authorization'],
      ['host'],
      undefined,
    ]);
    stopStore();
  });

  it('asks this engine’s own door where no place is named', async () => {
    watchMockCalls('ws-1', 'mock0001', null);
    await settled();
    expect(call).toHaveBeenCalledWith('getMockCalls', { workspaceId: 'ws-1', mockUid: 'mock0001' });
  });

  it('a tick for this mock reads the calls after the number the page holds; one it already holds reads nothing', async () => {
    const stopStore = installMockCallsStore();
    answers = [Promise.resolve({ startedAt: STARTED, calls: [row(1), row(2)] })];
    watchMockCalls('ws-1', 'mock0001', null);
    await settled();

    tick(2);
    tick(4, STARTED, 'mock0002');
    await settled();
    expect(call).toHaveBeenCalledTimes(1);

    answers = [Promise.resolve({ startedAt: STARTED, calls: [row(3), row(4)] })];
    tick(4);
    await settled();
    expect(call).toHaveBeenLastCalledWith('getMockCalls', { workspaceId: 'ws-1', mockUid: 'mock0001', afterSeq: 2 });
    expect(getMockCalls('ws-1', 'mock0001').calls.map((held) => held.seq)).toEqual([1, 2, 3, 4]);

    stopStore();
    expect(heard.size).toBe(0);
  });

  it('reads again when the list of what runs changed', async () => {
    installMockCallsStore();
    answers = [Promise.resolve({ startedAt: STARTED, calls: [row(1)] })];
    watchMockCalls('ws-1', 'mock0001', null);
    await settled();

    answers = [Promise.resolve({ startedAt: STARTED, calls: [] })];
    heard.get('runningMocksChanged')?.();
    await settled();
    expect(call).toHaveBeenCalledTimes(2);
    expect(getMockCalls('ws-1', 'mock0001').calls).toEqual([row(1)]);
  });

  it('drops the rows of another log and reads the new one from its first call', async () => {
    installMockCallsStore();
    answers = [Promise.resolve({ startedAt: STARTED, calls: [row(1), row(2), row(3)] })];
    watchMockCalls('ws-1', 'mock0001', null);
    await settled();

    // The mock started again: the place answers "after 3" out of a log that holds one call.
    answers = [
      Promise.resolve({ startedAt: RESTARTED, calls: [] }),
      Promise.resolve({ startedAt: RESTARTED, calls: [row(1, { path: '/again' })] }),
    ];
    tick(1, RESTARTED);
    await settled();

    expect(call).toHaveBeenCalledTimes(3);
    expect(call.mock.calls[1][1]).toEqual({ workspaceId: 'ws-1', mockUid: 'mock0001', afterSeq: 3 });
    expect(call.mock.calls[2][1]).toEqual({ workspaceId: 'ws-1', mockUid: 'mock0001' });
    expect(getMockCalls('ws-1', 'mock0001')).toEqual({
      startedAt: RESTARTED,
      calls: [row(1, { path: '/again' })],
      events: [],
      refused: null,
    });
  });

  it('takes the log’s rows that are no call whole at every read, and none from a place that writes none', async () => {
    installMockCallsStore();
    const startedRow: MockLogEventWire = { kind: 'started', at: STARTED, afterSeq: 0, port: 8141 };
    const stoppedRow: MockLogEventWire = { kind: 'stopped', at: STARTED + 5000, afterSeq: 1 };
    answers = [Promise.resolve({ startedAt: STARTED, calls: [row(1)], events: [startedRow] })];
    watchMockCalls('ws-1', 'mock0001', null);
    await settled();
    expect(getMockCalls('ws-1', 'mock0001').events).toEqual([startedRow]);

    // The mock stopped: the read after call 1 brings no call, and the rows whole.
    answers = [Promise.resolve({ startedAt: STARTED, calls: [], events: [startedRow, stoppedRow] })];
    heard.get('runningMocksChanged')?.();
    await settled();
    expect(getMockCalls('ws-1', 'mock0001')).toEqual({
      startedAt: STARTED,
      calls: [row(1)],
      events: [startedRow, stoppedRow],
      refused: null,
    });

    answers = [Promise.resolve({ startedAt: null, calls: [], refused: { reason: 'no-place' } })];
    heard.get('runningMocksChanged')?.();
    await settled();
    expect(getMockCalls('ws-1', 'mock0001').events).toEqual([startedRow, stoppedRow]);

    answers = [Promise.resolve({ startedAt: STARTED, calls: [] })];
    heard.get('runningMocksChanged')?.();
    await settled();
    expect(getMockCalls('ws-1', 'mock0001')).toEqual({
      startedAt: STARTED,
      calls: [row(1)],
      events: [],
      refused: null,
    });
  });

  it('holds no more than a log keeps, the latest to stay', async () => {
    installMockCallsStore();
    const first = Array.from({ length: MOCK_LOG_ROWS }, (_, index) => row(index + 1));
    answers = [Promise.resolve({ startedAt: STARTED, calls: first })];
    watchMockCalls('ws-1', 'mock0001', null);
    await settled();

    answers = [Promise.resolve({ startedAt: STARTED, calls: [row(MOCK_LOG_ROWS + 1), row(MOCK_LOG_ROWS + 2)] })];
    tick(MOCK_LOG_ROWS + 2);
    await settled();
    const { calls } = getMockCalls('ws-1', 'mock0001');
    expect(calls).toHaveLength(MOCK_LOG_ROWS);
    expect(calls[0].seq).toBe(3);
    expect(calls[calls.length - 1].seq).toBe(MOCK_LOG_ROWS + 2);
  });

  it('a place that could not be asked, and a call that got no fact, leave the rows with the fact beside them', async () => {
    installMockCallsStore();
    answers = [Promise.resolve({ startedAt: STARTED, calls: [row(1)] })];
    watchMockCalls('ws-1', 'mock0001', 'backend-app');
    await settled();

    answers = [Promise.resolve({ startedAt: null, calls: [], refused: { reason: 'no-place' } })];
    tick(2);
    await settled();
    expect(getMockCalls('ws-1', 'mock0001')).toEqual({
      startedAt: STARTED,
      calls: [row(1)],
      events: [],
      refused: { reason: 'no-place' },
    });

    answers = [Promise.reject(new Error('no handler'))];
    tick(2);
    await settled();
    expect(getMockCalls('ws-1', 'mock0001').refused).toEqual({ reason: 'place-unreachable' });

    answers = [Promise.resolve({})];
    tick(2);
    await settled();
    expect(getMockCalls('ws-1', 'mock0001')).toEqual({
      startedAt: STARTED,
      calls: [row(1)],
      events: [],
      refused: { reason: 'place-unreachable' },
    });

    answers = [Promise.resolve({ startedAt: STARTED, calls: [row(2)] })];
    tick(2);
    await settled();
    expect(getMockCalls('ws-1', 'mock0001')).toEqual({
      startedAt: STARTED,
      calls: [row(1), row(2)],
      events: [],
      refused: null,
    });
  });

  it('drops an earlier read that answers after a later one', async () => {
    installMockCallsStore();
    let answerEarlier: (answer: CallsAnswer) => void = () => undefined;
    answers = [
      new Promise<CallsAnswer>((resolve) => {
        answerEarlier = resolve;
      }),
      Promise.resolve({ startedAt: STARTED, calls: [row(1), row(2)] }),
    ];
    watchMockCalls('ws-1', 'mock0001', null);
    tick(2);
    await settled();
    expect(getMockCalls('ws-1', 'mock0001').calls.map((held) => held.seq)).toEqual([1, 2]);

    answerEarlier({ startedAt: STARTED, calls: [row(1)] });
    await settled();
    expect(getMockCalls('ws-1', 'mock0001').calls.map((held) => held.seq)).toEqual([1, 2]);
  });
});
