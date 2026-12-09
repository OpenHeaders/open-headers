/**
 * A replayed join on one SQLite handle: a populated
 * `SqlitePendingOutQueue` drained through the real outbound plane's
 * flush, with the real `SqliteAuditLog` sink installed on the same
 * handle in the shape the boot spine installs it. Every row is sent in
 * order and acked, a row whose Org re-bound is re-routed while the drain
 * runs, and the flush writes no audit row — where a write leaves a host
 * no decision about a person is made.
 */

import {
  clearIdentitySnapshot,
  ensureSyntheticIdentity,
  recordJoinedOrg,
  refreshIdentitySnapshotFromHostStorage,
  resetAuditSink,
  setAuditSink,
} from '@openheaders/core/identity';
import { hostLogger, setHostLogger } from '@openheaders/core/logger';
import { hostStorage, OH, setHostStorage } from '@openheaders/core/storage';
import type { MutationEnvelope } from '@openheaders/core/sync';
import type { BackendConnection, Org } from '@openheaders/core/types';
import { createOutboundMutationPlane } from '@openheaders/oracle/sync/client/mutation-outbound-plane';
import { __resetOutboundGateForTests } from '@openheaders/oracle/sync/outbound-gate';
import { queryAuditEntries, SqliteAuditLog } from '@openheaders/oracle-host-node/sync/sqlite-audit-log';
import {
  ensurePendingOutQueueSchema,
  SqlitePendingOutQueue,
} from '@openheaders/oracle-host-node/sync/sqlite-pending-out-queue';
import type Database from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openSqliteDatabase } from '../../src/sync/sqlite-database';
import { createHostStorageFake } from './_host-storage-fake';

const NOW = '2026-10-27T09:00:00.000Z';
const BACKEND_ID = '01900000-0000-7000-8000-00000000feed';
const OTHER_BACKEND_ID = '01900000-0000-7000-8000-00000000beef';
const SERVER_ORG: Org = { id: 'org-server', name: 'OpenHeaders Server', hostKind: 'daemon', isPrivate: false };
const WS_ID = 'ws-server';
const ROWS = 600;

let db: Database.Database;
let queue: SqlitePendingOutQueue;
let auditFailures: unknown[] = [];
let warnings: string[] = [];

const backendRecord = (id: string): BackendConnection => ({
  id,
  label: '',
  url: 'ws://127.0.0.1:8137',
  authToken: '',
  autoConnect: true,
  enabled: true,
  addedAt: NOW,
  lastConnectedAt: null,
});

const envelope = (i: number): MutationEnvelope => ({
  mutationId: `m-${String(i).padStart(4, '0')}`,
  hlc: { physicalMs: 1_000 + i, logical: 0, nodeId: 'desktop-ctx' },
  origin: { surfaceId: 's', deviceId: 'd' },
  workspaceId: WS_ID,
  orgId: SERVER_ORG.id,
  mutatorVersion: 1,
  body: { kind: 'setField', type: 'rule', id: `r-${i}`, path: 'name', value: `seed ${i}` },
});

/** The boot spine's sink, verbatim in shape: append, then log a failure. */
function installSpineAuditSink(auditLog: SqliteAuditLog): void {
  setAuditSink((entry) => {
    void auditLog.append(entry).catch((err: unknown) => {
      auditFailures.push(err);
      hostLogger.warn('boot-spine', 'audit log append failed', err);
    });
  });
}

beforeEach(async () => {
  auditFailures = [];
  warnings = [];
  setHostLogger({
    error() {},
    warn(_scope, message) {
      warnings.push(String(message));
    },
    info() {},
    debug() {},
  });
  db = openSqliteDatabase(':memory:');
  ensurePendingOutQueueSchema(db);
  queue = new SqlitePendingOutQueue(db);
  // The desktop's identity with the server's Org consumed through a
  // backend record: the gate's tenancy layer passes the envelopes and
  // its authz layer judges every one of them.
  clearIdentitySnapshot();
  setHostStorage(createHostStorageFake());
  await ensureSyntheticIdentity({ hostKind: 'desktop', now: NOW });
  await hostStorage.set(OH.backends, [backendRecord(BACKEND_ID), backendRecord(OTHER_BACKEND_ID)]);
  await recordJoinedOrg(SERVER_ORG, BACKEND_ID);
  await refreshIdentitySnapshotFromHostStorage();
  __resetOutboundGateForTests();
  for (let i = 0; i < ROWS; i++) await queue.enqueue(BACKEND_ID, envelope(i));
});

afterEach(() => {
  resetAuditSink();
  __resetOutboundGateForTests();
  clearIdentitySnapshot();
  db.close();
});

describe('a replayed join: the pending-out flush with the audit sink on the same handle', () => {
  it('flushes every queued row in HLC order, acks all, and writes no audit row', async () => {
    const auditLog = new SqliteAuditLog(db);
    installSpineAuditSink(auditLog);
    const sent: string[] = [];
    const plane = createOutboundMutationPlane({
      resolveBackendId: () => BACKEND_ID,
      send: (_backendId, frame) => {
        sent.push((frame as { envelope: MutationEnvelope }).envelope.mutationId);
        return true;
      },
      isConnected: () => true,
    });
    plane.setPendingOutQueue(queue);

    await plane.flush(BACKEND_ID);

    expect(auditFailures).toEqual([]);
    expect(warnings.filter((w) => w.includes('audit log append failed'))).toEqual([]);
    expect(sent).toHaveLength(ROWS);
    expect(sent).toEqual([...sent].sort());
    expect(await queue.size(BACKEND_ID)).toBe(0);
    expect(queryAuditEntries(db)).toEqual([]);
  });

  it('re-routes rows whose Org re-bound to another backend without failing the drain', async () => {
    const auditLog = new SqliteAuditLog(db);
    installSpineAuditSink(auditLog);
    const plane = createOutboundMutationPlane({
      resolveBackendId: () => OTHER_BACKEND_ID,
      send: () => true,
      isConnected: () => true,
    });
    plane.setPendingOutQueue(queue);

    await plane.flush(BACKEND_ID);

    expect(auditFailures).toEqual([]);
    expect(warnings.filter((w) => w.includes('flush failed'))).toEqual([]);
    expect(await queue.size(BACKEND_ID)).toBe(0);
    expect(await queue.size(OTHER_BACKEND_ID)).toBe(ROWS);
  });
});
