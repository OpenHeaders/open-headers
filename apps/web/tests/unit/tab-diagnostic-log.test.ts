/**
 * The tab's diagnostic log: what an entry keeps, the cap on its rows,
 * the notice the tab's listeners get, what the engine and the lock
 * subsystem record through it, and that the two channels are answered in
 * the tab with nothing sent up the wire.
 */

import { setHostLogger } from '@openheaders/core/logger';
import type { LogEntry } from '@openheaders/core/types';
import { setLockObserver, setLockRuntime, withLock } from '@openheaders/oracle/coordination';
import { setOracleHostHooks } from '@openheaders/oracle/sync';
import { driftRecorder } from '@openheaders/oracle/sync/storage-drift';
import { setBuildInfo } from '@openheaders/ui/shared/build-info';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { recordTabLog } from '@/host/tab-diagnostic-log';
import { subscribeLocal } from '@/host/web-broadcast';
import { dispatchWebRpc } from '@/host/web-rpc-dispatch';
import { setWireRpcSender } from '@/host/wire-rpc';

const BUILD_VERSION = '2026.12.1';

type RecordedEntry = Omit<LogEntry, 'timestamp'>;

function makeEntry(overrides: Partial<RecordedEntry> = {}): RecordedEntry {
  return {
    subsystem: 'workspace',
    op: 'switch',
    level: 'info',
    message: 'Switched to workspace Demo',
    context: {},
    ...overrides,
  };
}

async function readLog(): Promise<LogEntry[]> {
  const answer = (await dispatchWebRpc({ type: 'getObservabilityLog' })) as { entries: LogEntry[] };
  return answer.entries;
}

let sentUp: Record<string, unknown>[];
let notices: unknown[];
let stopListening: () => void;

beforeAll(() => {
  setHostLogger({ error() {}, warn() {}, info() {}, debug() {} });
  setBuildInfo({ version: BUILD_VERSION, commit: 'abc1234', build: 1, date: '', channel: 'stable' });
});

beforeEach(async () => {
  await dispatchWebRpc({ type: 'clearObservabilityLog' });
  sentUp = [];
  setWireRpcSender((frame) => {
    sentUp.push(frame);
    return true;
  });
  notices = [];
  stopListening = subscribeLocal('observabilityLogUpdated', (payload) => notices.push(payload));
});

afterEach(() => {
  stopListening();
  setLockObserver(null);
  setLockRuntime(null);
  setOracleHostHooks({});
});

describe('the tab’s diagnostic log', () => {
  it('keeps an entry as it was recorded, stamped with the time and the build’s version', async () => {
    const before = Date.now();
    recordTabLog(makeEntry({ context: { workspaceId: 'ws-1' } }));

    const [entry] = await readLog();
    expect(entry).toMatchObject({
      subsystem: 'workspace',
      op: 'switch',
      level: 'info',
      message: 'Switched to workspace Demo',
      context: { workspaceId: 'ws-1', extensionVersion: BUILD_VERSION },
    });
    expect(entry.timestamp).toBeGreaterThanOrEqual(before);
  });

  it('leaves a version the entry names itself', async () => {
    recordTabLog(makeEntry({ context: { extensionVersion: '2026.11.4' } }));

    expect((await readLog())[0].context.extensionVersion).toBe('2026.11.4');
  });

  it('reads oldest first and drops the oldest past 500 entries', async () => {
    for (let i = 0; i < 503; i++) recordTabLog(makeEntry({ message: `entry ${i}` }));

    const entries = await readLog();
    expect(entries).toHaveLength(500);
    expect(entries[0].message).toBe('entry 3');
    expect(entries[499].message).toBe('entry 502');
  });

  it('tells the tab’s listeners its size with every record and a zero with a clear', async () => {
    recordTabLog(makeEntry());
    recordTabLog(makeEntry());

    expect(await dispatchWebRpc({ type: 'clearObservabilityLog' })).toEqual({ success: true });
    expect(notices).toEqual([{ size: 1 }, { size: 2 }, { size: 0 }]);
    expect(await readLog()).toEqual([]);
  });

  it('records what the engine says through its log hook', async () => {
    setOracleHostHooks({ recordLog: recordTabLog });

    driftRecorder({ subsystem: 'workspace', storageKey: 'oh.workspaces' })({ id: 42 }, []);

    expect(await readLog()).toMatchObject([{ subsystem: 'workspace', op: 'hydrate-drift', level: 'warn' }]);
  });

  it('records what the lock subsystem observes', async () => {
    setLockRuntime({ request: async (_name, _options, callback) => callback() });
    setLockObserver(recordTabLog);
    vi.useFakeTimers();
    try {
      await withLock('ws-1:rules', async () => {
        await vi.advanceTimersByTimeAsync(150);
      });
    } finally {
      vi.useRealTimers();
    }

    expect((await readLog()).map((entry) => entry.op)).toEqual(['lock/long-hold']);
  });

  it('sends neither channel up the wire', async () => {
    recordTabLog(makeEntry());
    await readLog();
    await dispatchWebRpc({ type: 'clearObservabilityLog' });

    expect(sentUp).toEqual([]);
  });
});
