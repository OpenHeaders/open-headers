/**
 * Import reports at the tab's door: the four channels are answered in
 * the tab, over its own storage and a workspace at a time, and nothing
 * of them goes up the wire to the server.
 */

import { createReport, type ImportReport } from '@openheaders/core/import';
import { setHostLogger } from '@openheaders/core/logger';
import { type HostStorage, type StorageKey, setHostStorage } from '@openheaders/core/storage';
import { setOracleHostHooks } from '@openheaders/oracle/sync';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { dispatchWebRpc } from '@/host/web-rpc-dispatch';
import { setWireRpcSender } from '@/host/wire-rpc';

const ACTIVE_KEY = 'oh.ws.ws-active.importReports';
const OTHER_KEY = 'oh.ws.ws-other.importReports';

function makeReport(overrides: Partial<Pick<ImportReport, 'sourceHash' | 'importedAt'>> = {}): ImportReport {
  return { ...createReport('curl'), sourceHash: 'sha256:first', ...overrides };
}

let store: Map<string, unknown>;
let sentUp: Record<string, unknown>[];

beforeAll(() => {
  setHostLogger({ error() {}, warn() {}, info() {}, debug() {} });
});

beforeEach(() => {
  store = new Map<string, unknown>();
  const storage = {
    async get<T>(spec: StorageKey<T>): Promise<T | undefined> {
      return store.get(spec.key) as T | undefined;
    },
    async set<T>(spec: StorageKey<T>, value: T): Promise<void> {
      store.set(spec.key, value);
    },
    async remove(): Promise<void> {},
    subscribe() {
      return () => {};
    },
  };
  setHostStorage(storage as unknown as HostStorage);
  setOracleHostHooks({ getActiveWorkspaceId: () => 'ws-active' });
  sentUp = [];
  setWireRpcSender((frame) => {
    sentUp.push(frame);
    return true;
  });
});

afterEach(() => {
  setOracleHostHooks({});
});

describe('the four channels, asked of the tab', () => {
  it('writes a report into the active workspace’s list and reads it back', async () => {
    const report = makeReport();

    expect(await dispatchWebRpc({ type: 'recordImportReport', report })).toEqual({ success: true });
    expect(store.get(ACTIVE_KEY)).toEqual([report]);
    expect(await dispatchWebRpc({ type: 'listImportReports' })).toEqual({ reports: [report] });
  });

  it('keeps one report a source: the same source again takes the earlier one’s place', async () => {
    const first = makeReport({ importedAt: '2026-12-29T10:00:00.000Z' });
    const again = makeReport({ importedAt: '2026-12-29T11:00:00.000Z' });
    const another = makeReport({ sourceHash: 'sha256:second' });

    await dispatchWebRpc({ type: 'recordImportReport', report: first });
    await dispatchWebRpc({ type: 'recordImportReport', report: another });
    await dispatchWebRpc({ type: 'recordImportReport', report: again });

    expect(await dispatchWebRpc({ type: 'listImportReports' })).toEqual({ reports: [again, another] });
  });

  it('finds the earlier report of a source, and none for a source it has not seen', async () => {
    const report = makeReport();
    await dispatchWebRpc({ type: 'recordImportReport', report });

    expect(await dispatchWebRpc({ type: 'findImportReportBySourceHash', sourceHash: 'sha256:first' })).toEqual({
      report,
    });
    expect(await dispatchWebRpc({ type: 'findImportReportBySourceHash', sourceHash: 'sha256:unseen' })).toEqual({
      report: null,
    });
  });

  it('reads the list of a workspace it is asked for by name', async () => {
    const elsewhere = makeReport({ sourceHash: 'sha256:elsewhere' });
    store.set(OTHER_KEY, [elsewhere]);

    expect(await dispatchWebRpc({ type: 'listImportReports', workspaceId: 'ws-other' })).toEqual({
      reports: [elsewhere],
    });
    expect(await dispatchWebRpc({ type: 'listImportReports' })).toEqual({ reports: [] });
  });

  it('clears the active workspace’s list and leaves another’s', async () => {
    const elsewhere = makeReport({ sourceHash: 'sha256:elsewhere' });
    store.set(OTHER_KEY, [elsewhere]);
    await dispatchWebRpc({ type: 'recordImportReport', report: makeReport() });

    expect(await dispatchWebRpc({ type: 'clearImportReports' })).toEqual({ success: true });
    expect(store.get(ACTIVE_KEY)).toEqual([]);
    expect(store.get(OTHER_KEY)).toEqual([elsewhere]);
  });

  it('answers each of the four where no workspace is active, writing nothing', async () => {
    setOracleHostHooks({});

    expect(await dispatchWebRpc({ type: 'recordImportReport', report: makeReport() })).toMatchObject({
      success: false,
    });
    expect(await dispatchWebRpc({ type: 'listImportReports' })).toEqual({ reports: [] });
    expect(await dispatchWebRpc({ type: 'clearImportReports' })).toMatchObject({ success: false });
    expect(await dispatchWebRpc({ type: 'findImportReportBySourceHash', sourceHash: 'sha256:first' })).toEqual({
      report: null,
    });
    expect(store.size).toBe(0);
  });

  it('sends none of the four up the wire', async () => {
    const report = makeReport();
    await dispatchWebRpc({ type: 'recordImportReport', report });
    await dispatchWebRpc({ type: 'listImportReports' });
    await dispatchWebRpc({ type: 'findImportReportBySourceHash', sourceHash: 'sha256:first' });
    await dispatchWebRpc({ type: 'clearImportReports' });

    expect(sentUp).toEqual([]);
  });
});
