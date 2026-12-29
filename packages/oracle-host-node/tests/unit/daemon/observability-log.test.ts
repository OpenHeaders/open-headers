/**
 * The Node host's diagnostic log: what an entry keeps, the cap on its
 * rows, the notice it sends, what the lock subsystem records through it,
 * and that a record never fails the act it describes.
 */

import { type HostLogger, setHostLogger } from '@openheaders/core/logger';
import type { LogEntry } from '@openheaders/core/types';
import { setLockObserver, setLockRuntime, withLock } from '@openheaders/oracle/coordination';
import type Database from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest';
import { installObservabilityLog, type ObservabilityLogHandle } from '../../../src/daemon/observability-log';
import { singleProcessLockRuntime } from '../../../src/daemon/single-process-lock-runtime';
import { openSqliteDatabase } from '../../../src/sync/sqlite-database';

const APP_VERSION = '2026.12.1';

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

describe('installObservabilityLog', () => {
  let db: Database.Database;
  let log: ObservabilityLogHandle;
  let notices: number[];
  let warn: Mock<HostLogger['warn']>;

  beforeEach(() => {
    warn = vi.fn<HostLogger['warn']>();
    setHostLogger({ error: vi.fn(), warn, info: vi.fn(), debug: vi.fn() });
    db = openSqliteDatabase(':memory:');
    notices = [];
    log = installObservabilityLog({
      db,
      appVersion: APP_VERSION,
      broadcast: (_type, payload) => notices.push(payload.size),
    });
  });

  afterEach(() => {
    setLockObserver(null);
    setLockRuntime(null);
    if (db.open) db.close();
  });

  it('keeps an entry as it was recorded, stamped with the time and the app version', () => {
    const before = Date.now();
    log.record(makeEntry({ context: { workspaceId: 'ws-1' } }));

    const [entry] = log.getAll();
    expect(entry).toMatchObject({
      subsystem: 'workspace',
      op: 'switch',
      level: 'info',
      message: 'Switched to workspace Demo',
      context: { workspaceId: 'ws-1', extensionVersion: APP_VERSION },
    });
    expect(entry.timestamp).toBeGreaterThanOrEqual(before);
    expect(log.size()).toBe(1);
  });

  it('leaves a version the entry names itself', () => {
    log.record(makeEntry({ context: { extensionVersion: '2026.11.4' } }));

    expect(log.getAll()[0].context.extensionVersion).toBe('2026.11.4');
  });

  it('reads oldest first and drops the oldest past 500 rows', () => {
    for (let i = 0; i < 503; i++) log.record(makeEntry({ message: `entry ${i}` }));

    const entries = log.getAll();
    expect(entries).toHaveLength(500);
    expect(entries[0].message).toBe('entry 3');
    expect(entries[499].message).toBe('entry 502');
    expect(notices.at(-1)).toBe(500);
  });

  it('sends its size with every record and a zero with a clear', () => {
    log.record(makeEntry());
    log.record(makeEntry());
    log.clear();

    expect(notices).toEqual([1, 2, 0]);
    expect(log.getAll()).toEqual([]);
  });

  it('records what the lock subsystem observes', async () => {
    setLockRuntime(singleProcessLockRuntime);
    setLockObserver(log.record);
    vi.useFakeTimers();
    try {
      const held = withLock('ws-1:rules', async () => {
        await vi.advanceTimersByTimeAsync(150);
      });
      await held;
    } finally {
      vi.useRealTimers();
    }

    expect(log.getAll().map((entry) => entry.op)).toEqual(['lock/long-hold']);
  });

  it('drops an entry that comes after stop, with no notice and no warning', () => {
    log.record(makeEntry());
    log.stop();
    db.close();

    expect(() => log.record(makeEntry())).not.toThrow();
    expect(notices).toEqual([1]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('warns and goes on when an entry cannot be written', () => {
    db.close();

    expect(() => log.record(makeEntry({ subsystem: 'sync', op: 'boot.interactive' }))).not.toThrow();
    expect(notices).toEqual([]);
    expect(warn).toHaveBeenCalledWith(
      'observability-log',
      'Entry sync/boot.interactive not written',
      expect.any(Error),
    );
  });
});
