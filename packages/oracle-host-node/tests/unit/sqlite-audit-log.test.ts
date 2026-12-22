/**
 * Phase 5 slice 4 — SQLite-backed audit log.
 *
 * Exercises the {@link AuditLog} contract (gapless per-Org seq,
 * newest-first list, prune) plus the report-surface query/prune
 * functions and the retention scheduler, each on a fresh `:memory:`
 * handle.
 */

import { setHostLogger } from '@openheaders/core/logger';
import { logger as consoleLogger } from '@openheaders/core/utils';
import type { AuditLogAppendInput } from '@openheaders/oracle/sync/audit-log';
import {
  type AuditQueryFilter,
  type AuditQuerySearch,
  auditQueryStatement,
  ensureAuditLogSchema,
  pruneAuditEntriesBefore,
  queryAuditEntries,
  SqliteAuditLog,
} from '@openheaders/oracle-host-node/sync/sqlite-audit-log';
import type Database from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installAuditPruneScheduler } from '../../src/daemon/audit-prune-scheduler';
import { openSqliteDatabase } from '../../src/sync/sqlite-database';

const ORG_A = '0193a8ff-c000-7000-8000-00000000000a';
const ORG_B = '0193a8ff-c000-7000-8000-00000000000b';
const WS = '0193a8ff-c000-7000-8000-000000000001';

let db: Database.Database;
let log: SqliteAuditLog;

function makeInput(overrides: Partial<AuditLogAppendInput> = {}): AuditLogAppendInput {
  return {
    orgId: ORG_A,
    actorUserId: 'user-alice',
    capability: 'workspace.write',
    workspaceId: WS,
    decision: { allow: true },
    occurredAt: '2026-07-10T09:00:00.000Z',
    ...overrides,
  };
}

beforeEach(() => {
  setHostLogger(consoleLogger);
  db = openSqliteDatabase(':memory:');
  ensureAuditLogSchema(db);
  log = new SqliteAuditLog(db);
});

afterEach(() => {
  db.close();
});

describe('SqliteAuditLog', () => {
  it('append mints gapless per-Org sequences with content-addressed ids', async () => {
    const first = await log.append(makeInput());
    const second = await log.append(makeInput());
    const other = await log.append(makeInput({ orgId: ORG_B }));
    expect([first.seq, second.seq]).toEqual([1, 2]);
    expect(first.id).toBe(`${ORG_A}:1`);
    expect(second.id).toBe(`${ORG_A}:2`);
    expect(other.seq).toBe(1);
    expect(other.id).toBe(`${ORG_B}:1`);
  });

  it('round-trips deny decisions and the optional workspace binding', async () => {
    await log.append(
      makeInput({ decision: { allow: false, reason: 'insufficient-workspace-role' }, actorUserId: 'user-bob' }),
    );
    const denyRowInput = makeInput({
      decision: { allow: false, reason: 'not-daemon-admin' },
      capability: 'daemon.admin',
    });
    const { workspaceId: _dropped, ...noWorkspace } = denyRowInput;
    await log.append(noWorkspace);
    const rows = await log.list(ORG_A);
    expect(rows[0]?.decision).toEqual({ allow: false, reason: 'not-daemon-admin' });
    expect(rows[0]?.workspaceId).toBeUndefined();
    expect(rows[1]?.decision).toEqual({ allow: false, reason: 'insufficient-workspace-role' });
    expect(rows[1]?.workspaceId).toBe(WS);
  });

  it('list returns newest-first with limit and sinceSeq cursors', async () => {
    for (let i = 0; i < 5; i++) await log.append(makeInput());
    const all = await log.list(ORG_A);
    expect(all.map((r) => r.seq)).toEqual([5, 4, 3, 2, 1]);
    const limited = await log.list(ORG_A, { limit: 2 });
    expect(limited.map((r) => r.seq)).toEqual([5, 4]);
    const since = await log.list(ORG_A, { sinceSeq: 3 });
    expect(since.map((r) => r.seq)).toEqual([5, 4]);
  });

  it('prune drops rows strictly before the cutoff, per Org', async () => {
    await log.append(makeInput({ occurredAt: '2026-04-01T00:00:00.000Z' }));
    await log.append(makeInput({ occurredAt: '2026-07-01T00:00:00.000Z' }));
    await log.append(makeInput({ orgId: ORG_B, occurredAt: '2026-04-01T00:00:00.000Z' }));
    const removed = await log.prune(ORG_A, '2026-07-01T00:00:00.000Z');
    expect(removed).toBe(1);
    expect((await log.list(ORG_A)).map((r) => r.occurredAt)).toEqual(['2026-07-01T00:00:00.000Z']);
    expect(await log.list(ORG_B)).toHaveLength(1);
  });

  it('pruned sequences do not restart — the counter survives the sweep', async () => {
    await log.append(makeInput({ occurredAt: '2026-04-01T00:00:00.000Z' }));
    await log.prune(ORG_A, '2026-07-01T00:00:00.000Z');
    const next = await log.append(makeInput());
    expect(next.seq).toBe(2);
  });

  it('keeps the act judged beside the capability, and none on a decision made by capability', async () => {
    const byAct = await log.append(makeInput({ act: 'request:run' }));
    const byCapability = await log.append(makeInput());
    expect(byAct.act).toBe('request:run');
    expect('act' in byCapability).toBe(false);
    const [second, first] = await log.list(ORG_A);
    expect(first).toEqual(byAct);
    expect(second).toEqual(byCapability);
    expect(queryAuditEntries(db, { order: 'asc' })).toEqual([byAct, byCapability]);
  });
});

describe('a table from before the act column', () => {
  let older: Database.Database;

  beforeEach(() => {
    older = openSqliteDatabase(':memory:');
    older.exec(`CREATE TABLE audit_log (
      org_id        TEXT NOT NULL,
      seq           INTEGER NOT NULL,
      entry_id      TEXT NOT NULL,
      actor_user_id TEXT NOT NULL,
      capability    TEXT NOT NULL,
      workspace_id  TEXT,
      allow_byte    INTEGER NOT NULL,
      deny_reason   TEXT,
      occurred_at   TEXT NOT NULL,
      PRIMARY KEY (org_id, seq)
    )`);
    older.exec(`CREATE TABLE audit_counters (org_id TEXT PRIMARY KEY, next INTEGER NOT NULL)`);
    older
      .prepare(`INSERT INTO audit_log VALUES (?, 1, ?, 'user-alice', 'workspace.write', ?, 1, NULL, ?)`)
      .run(ORG_A, `${ORG_A}:1`, WS, '2026-07-01T00:00:00.000Z');
    older.prepare(`INSERT INTO audit_counters VALUES (?, 1)`).run(ORG_A);
  });

  afterEach(() => {
    older.close();
  });

  it('is read by the report surface as it is — its rows carry no act', () => {
    const rows = queryAuditEntries(older);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.capability).toBe('workspace.write');
    expect(rows[0] !== undefined && 'act' in rows[0]).toBe(false);
  });

  it('gains the column in place at open, keeps its rows and counts on', async () => {
    const reopened = new SqliteAuditLog(older);
    ensureAuditLogSchema(older);
    const next = await reopened.append(makeInput({ act: 'mock:calls', occurredAt: '2026-12-01T00:00:00.000Z' }));
    expect(next.seq).toBe(2);
    const [newer, kept] = await reopened.list(ORG_A);
    expect(newer?.act).toBe('mock:calls');
    expect(kept?.id).toBe(`${ORG_A}:1`);
    expect(kept !== undefined && 'act' in kept).toBe(false);
  });
});

describe('queryAuditEntries', () => {
  it('returns empty on a database without the audit tables', () => {
    const bare = openSqliteDatabase(':memory:');
    expect(queryAuditEntries(bare)).toEqual([]);
    bare.close();
  });

  it('filters by actor, capability, decision and workspace', async () => {
    await log.append(makeInput({ actorUserId: 'user-alice', capability: 'workspace.write' }));
    await log.append(
      makeInput({
        actorUserId: 'user-bob',
        capability: 'workspace.read',
        decision: { allow: false, reason: 'no-workspace-role-assignment' },
      }),
    );
    await log.append(makeInput({ actorUserId: 'user-bob', capability: 'daemon.admin' }));
    expect(queryAuditEntries(db, { actorUserId: 'user-bob' })).toHaveLength(2);
    expect(queryAuditEntries(db, { capability: 'workspace.write' })[0]?.actorUserId).toBe('user-alice');
    expect(queryAuditEntries(db, { allow: false })[0]?.capability).toBe('workspace.read');
    expect(queryAuditEntries(db, { workspaceId: WS })).toHaveLength(3);
    expect(queryAuditEntries(db, { workspaceId: 'other' })).toHaveLength(0);
  });

  it('searches a row’s own IDs and codes for the text, case ignored, and keeps the rows that hold a value named', async () => {
    await log.append(makeInput({ actorUserId: 'user-alice', capability: 'workspace.write', act: 'rule:update' }));
    await log.append(
      makeInput({
        actorUserId: 'user-bob',
        capability: 'workspace.read',
        workspaceId: undefined,
        decision: { allow: false, reason: 'no-workspace-role-assignment' },
      }),
    );
    await log.append(makeInput({ actorUserId: 'user-carol', capability: 'daemon.admin', workspaceId: undefined }));
    const found = (search: AuditQuerySearch): string[] =>
      queryAuditEntries(db, { search })
        .map((row) => row.actorUserId)
        .sort();
    expect(found({ text: 'RULE:UP' })).toEqual(['user-alice']);
    expect(found({ text: 'role-assign' })).toEqual(['user-bob']);
    expect(found({ text: 'daemon.' })).toEqual(['user-carol']);
    expect(found({ text: `${ORG_A}:2` })).toEqual(['user-bob']);
    expect(found({ text: 'zebra' })).toEqual([]);
    expect(found({ text: 'zebra', actorUserIds: ['user-bob'], capabilities: ['daemon.admin'] })).toEqual([
      'user-bob',
      'user-carol',
    ]);
    expect(found({ text: 'zebra', allows: [false] })).toEqual(['user-bob']);
    expect(found({ text: 'zebra', workspaceIds: [WS] })).toEqual(['user-alice']);
    expect(found({ text: 'zebra', acts: ['rule:update'], reasons: ['no-workspace-role-assignment'] })).toEqual([
      'user-alice',
      'user-bob',
    ]);
    // Beside another filter, a row is kept only where both hold.
    expect(found({ text: 'user-' })).toHaveLength(3);
    expect(queryAuditEntries(db, { allow: true, search: { text: 'user-' } })).toHaveLength(2);
  });

  it('reads every part by a walk of the report order’s index, never a scan and a sort of the table', () => {
    const plan = (filter: AuditQueryFilter): string => {
      const { sql, params } = auditQueryStatement({ ...filter, limit: 101 });
      const steps = db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(...params) as Array<{ detail: string }>;
      return steps.map((step) => step.detail).join(' | ');
    };
    const after = { occurredAt: '2026-07-10T09:00:00.000Z', orgId: ORG_A, seq: 3 };
    const reads: AuditQueryFilter[] = [
      {},
      { order: 'asc' },
      { after },
      { order: 'asc', after },
      { allow: false, actorUserId: 'user-bob' },
      { sinceIso: '2026-07-01T00:00:00.000Z', capability: 'daemon.admin' },
      { search: { text: 'bob', actorUserIds: ['user-bob'] } },
    ];
    for (const read of reads) {
      expect(plan(read)).toContain('audit_log_in_report_order');
      expect(plan(read)).not.toContain('TEMP B-TREE');
    }
  });

  it('applies inclusive since / exclusive until bounds and the row cap', async () => {
    await log.append(makeInput({ occurredAt: '2026-07-01T00:00:00.000Z' }));
    await log.append(makeInput({ occurredAt: '2026-07-02T00:00:00.000Z' }));
    await log.append(makeInput({ occurredAt: '2026-07-03T00:00:00.000Z' }));
    const bounded = queryAuditEntries(db, {
      sinceIso: '2026-07-02T00:00:00.000Z',
      untilIso: '2026-07-03T00:00:00.000Z',
    });
    expect(bounded.map((r) => r.occurredAt)).toEqual(['2026-07-02T00:00:00.000Z']);
    expect(queryAuditEntries(db, { limit: 2 })).toHaveLength(2);
  });

  it('spans Orgs and orders by occurredAt in both directions', async () => {
    await log.append(makeInput({ occurredAt: '2026-07-02T00:00:00.000Z' }));
    await log.append(makeInput({ orgId: ORG_B, occurredAt: '2026-07-01T00:00:00.000Z' }));
    const newestFirst = queryAuditEntries(db);
    expect(newestFirst.map((r) => r.orgId)).toEqual([ORG_A, ORG_B]);
    const oldestFirst = queryAuditEntries(db, { order: 'asc' });
    expect(oldestFirst.map((r) => r.orgId)).toEqual([ORG_B, ORG_A]);
  });

  it('keyset cursor pages without loss or repeats across rows sharing a timestamp', async () => {
    // Five rows, three of them on the SAME occurredAt — the case a bare
    // untilIso window would drop or duplicate at the page boundary.
    await log.append(makeInput({ occurredAt: '2026-07-01T00:00:00.000Z' }));
    await log.append(makeInput({ occurredAt: '2026-07-02T00:00:00.000Z' }));
    await log.append(makeInput({ occurredAt: '2026-07-02T00:00:00.000Z' }));
    await log.append(makeInput({ orgId: ORG_B, occurredAt: '2026-07-02T00:00:00.000Z' }));
    await log.append(makeInput({ occurredAt: '2026-07-03T00:00:00.000Z' }));
    const full = queryAuditEntries(db);
    expect(full).toHaveLength(5);

    const paged: string[] = [];
    let after: { occurredAt: string; orgId: string; seq: number } | undefined;
    for (;;) {
      const page = queryAuditEntries(db, { limit: 2, ...(after ? { after } : {}) });
      if (page.length === 0) break;
      paged.push(...page.map((r) => r.id));
      const last = page[page.length - 1]!;
      after = { occurredAt: last.occurredAt, orgId: last.orgId, seq: last.seq };
    }
    expect(paged).toEqual(full.map((r) => r.id));

    // Ascending walks the same set in reverse.
    const ascFull = queryAuditEntries(db, { order: 'asc' });
    expect(ascFull.map((r) => r.id)).toEqual([...full.map((r) => r.id)].reverse());
    const ascFirst = queryAuditEntries(db, { order: 'asc', limit: 1 })[0]!;
    const ascRest = queryAuditEntries(db, {
      order: 'asc',
      after: { occurredAt: ascFirst.occurredAt, orgId: ascFirst.orgId, seq: ascFirst.seq },
    });
    expect([ascFirst.id, ...ascRest.map((r) => r.id)]).toEqual(ascFull.map((r) => r.id));
  });
});

describe('audit retention', () => {
  it('pruneAuditEntriesBefore sweeps every Org in one pass', async () => {
    await log.append(makeInput({ occurredAt: '2026-01-01T00:00:00.000Z' }));
    await log.append(makeInput({ orgId: ORG_B, occurredAt: '2026-01-01T00:00:00.000Z' }));
    await log.append(makeInput({ occurredAt: '2026-07-01T00:00:00.000Z' }));
    expect(pruneAuditEntriesBefore(db, '2026-06-01T00:00:00.000Z')).toBe(2);
    expect(queryAuditEntries(db)).toHaveLength(1);
  });

  it('the scheduler prunes rows older than the retention window each tick', async () => {
    vi.useFakeTimers();
    const nowMs = Date.parse('2026-07-10T00:00:00.000Z');
    await log.append(makeInput({ occurredAt: '2026-03-01T00:00:00.000Z' }));
    await log.append(makeInput({ occurredAt: '2026-07-01T00:00:00.000Z' }));
    const stop = installAuditPruneScheduler({ db, retentionDays: 90, periodMs: 1_000, now: () => nowMs });
    vi.advanceTimersByTime(1_000);
    expect(queryAuditEntries(db).map((r) => r.occurredAt)).toEqual(['2026-07-01T00:00:00.000Z']);
    stop();
    vi.useRealTimers();
  });
});
