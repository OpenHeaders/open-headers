/**
 * SQLite-backed {@link AuditLog} — Phase 5 slice 4 (the daemon plan §7).
 *
 * Node-host twin of the extension SW's `IdbAuditLog`: same
 * per-Org gapless sequence contract (the unified-oracle model §9.5),
 * same append/list/prune surface, riding the shared `oracle.db`
 * better-sqlite3 handle like the other persistence shims here.
 *
 * Schema (one row per capability decision):
 *
 *     CREATE TABLE audit_log (
 *       org_id        TEXT NOT NULL,
 *       seq           INTEGER NOT NULL,
 *       entry_id      TEXT NOT NULL,      -- `${orgId}:${seq}`
 *       actor_user_id TEXT NOT NULL,      -- immutable FK (§9.3)
 *       capability    TEXT NOT NULL,
 *       workspace_id  TEXT,
 *       allow_byte    INTEGER NOT NULL,
 *       deny_reason   TEXT,
 *       occurred_at   TEXT NOT NULL,      -- ISO 8601
 *       act           TEXT,               -- the act judged, on a decision by act
 *       PRIMARY KEY (org_id, seq)
 *     );
 *     CREATE TABLE audit_counters (
 *       org_id TEXT PRIMARY KEY,
 *       next   INTEGER NOT NULL
 *     );
 *
 * Design notes:
 *
 *   - **Gapless seq** — the counter row is read + incremented inside
 *     the same better-sqlite3 transaction as the entry insert, so
 *     concurrent appenders on the handle can't mint duplicates and a
 *     rolled-back insert rolls the counter back with it.
 *   - **ISO `occurred_at`** — `Date.toISOString()` output is
 *     fixed-width, so lexicographic string comparison IS chronological
 *     comparison; range scans need no epoch column.
 *   - **The report order is indexed** — the report surface reads the
 *     whole install newest or oldest first, a part at a time, and
 *     `audit_log_in_report_order` holds exactly its sort key: a part is
 *     a walk of the index from where the last one ended, never a scan
 *     and a sort of the table. The per-Org index serves the prune.
 *   - **Sync API satisfied async** — better-sqlite3 is synchronous;
 *     every method returns a resolved Promise to keep the host-neutral
 *     {@link AuditLog} contract. `append` runs its transaction before
 *     the promise exists, so the write lands on the handle in the
 *     caller's own tick — it is never deferred.
 *   - **Never inside another statement's iteration** — better-sqlite3
 *     refuses a write while any statement on the connection iterates,
 *     and the resolver's audit sink calls `append` from inside gate
 *     code. The law for every reader of the shared handle is therefore
 *     that no statement is open across a `yield`: a reader materializes
 *     before it yields to caller code (`SqlitePendingOutQueue.drain`'s
 *     one `all()`, `SqliteMutationLog`'s keyset pages).
 *
 * The standalone query/prune functions below serve the report surfaces
 * (`ohd audit`, the prune scheduler) that read the table without
 * an {@link AuditLog} instance.
 */

import type { AuditLogEntry } from '@openheaders/core/types';
import type { AuditLog, AuditLogAppendInput, AuditLogListOptions } from '@openheaders/oracle/sync/audit-log';
import type Database from 'better-sqlite3';

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS audit_log (
    org_id        TEXT NOT NULL,
    seq           INTEGER NOT NULL,
    entry_id      TEXT NOT NULL,
    actor_user_id TEXT NOT NULL,
    capability    TEXT NOT NULL,
    workspace_id  TEXT,
    allow_byte    INTEGER NOT NULL,
    deny_reason   TEXT,
    occurred_at   TEXT NOT NULL,
    act           TEXT,
    PRIMARY KEY (org_id, seq)
  )`,
  `CREATE INDEX IF NOT EXISTS audit_log_by_occurred_at
    ON audit_log (org_id, occurred_at)`,
  `CREATE INDEX IF NOT EXISTS audit_log_in_report_order
    ON audit_log (occurred_at, org_id, seq)`,
  `CREATE TABLE IF NOT EXISTS audit_counters (
    org_id TEXT PRIMARY KEY,
    next   INTEGER NOT NULL
  )`,
] as const;

/**
 * Idempotent — safe to call on every open. A table created before the
 * `act` column gains it in place; its rows keep none, since a
 * capability does not say which act was asked.
 */
export function ensureAuditLogSchema(db: Database.Database): void {
  db.exec(SCHEMA_STATEMENTS[0]);
  const columns = db.pragma('table_info(audit_log)') as Array<{ name: string }>;
  if (!columns.some((column) => column.name === 'act')) {
    db.exec(`ALTER TABLE audit_log ADD COLUMN act TEXT`);
  }
  for (const stmt of SCHEMA_STATEMENTS.slice(1)) db.exec(stmt);
}

interface AuditStatements {
  getCounter: Database.Statement<[string]>;
  putCounter: Database.Statement<[string, number]>;
  insert: Database.Statement<
    [string, number, string, string, string, string | null, number, string | null, string, string | null]
  >;
  listBySeq: Database.Statement<[string, number]>;
  pruneOrgBefore: Database.Statement<[string, string]>;
  pruneAllBefore: Database.Statement<[string]>;
}

function prepareStatements(db: Database.Database): AuditStatements {
  return {
    getCounter: db.prepare(`SELECT next FROM audit_counters WHERE org_id = ?`),
    putCounter: db.prepare(
      `INSERT INTO audit_counters (org_id, next) VALUES (?, ?)
       ON CONFLICT (org_id) DO UPDATE SET next = excluded.next`,
    ),
    insert: db.prepare(
      `INSERT INTO audit_log
        (org_id, seq, entry_id, actor_user_id, capability, workspace_id, allow_byte, deny_reason, occurred_at, act)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ),
    listBySeq: db.prepare(
      `SELECT * FROM audit_log
       WHERE org_id = ? AND seq > ?
       ORDER BY seq DESC`,
    ),
    pruneOrgBefore: db.prepare(
      `DELETE FROM audit_log
       WHERE org_id = ? AND occurred_at < ?`,
    ),
    pruneAllBefore: db.prepare(
      `DELETE FROM audit_log
       WHERE occurred_at < ?`,
    ),
  };
}

const PREPARED = new WeakMap<Database.Database, AuditStatements>();
function statementsFor(db: Database.Database): AuditStatements {
  let cached = PREPARED.get(db);
  if (!cached) {
    ensureAuditLogSchema(db);
    cached = prepareStatements(db);
    PREPARED.set(db, cached);
  }
  return cached;
}

interface Row {
  org_id: string;
  seq: number;
  entry_id: string;
  actor_user_id: string;
  capability: string;
  workspace_id: string | null;
  allow_byte: number;
  deny_reason: string | null;
  occurred_at: string;
  /** Absent on a table the report surface reads from before the column. */
  act?: string | null;
}

type AuditDenyReason = NonNullable<AuditLogEntry['decision']['reason']>;

function rowToEntry(row: Row): AuditLogEntry {
  return {
    id: row.entry_id,
    orgId: row.org_id,
    seq: row.seq,
    actorUserId: row.actor_user_id,
    capability: row.capability as AuditLogEntry['capability'],
    ...(typeof row.act === 'string' ? { act: row.act } : {}),
    ...(row.workspace_id !== null ? { workspaceId: row.workspace_id } : {}),
    decision: {
      allow: row.allow_byte === 1,
      ...(row.deny_reason !== null ? { reason: row.deny_reason as AuditDenyReason } : {}),
    },
    occurredAt: row.occurred_at,
  };
}

export class SqliteAuditLog implements AuditLog {
  private readonly db: Database.Database;
  private readonly appendTx: (input: AuditLogAppendInput) => AuditLogEntry;

  constructor(db: Database.Database) {
    this.db = db;
    const stmts = statementsFor(db);
    this.appendTx = db.transaction((input: AuditLogAppendInput): AuditLogEntry => {
      const existing = stmts.getCounter.get(input.orgId) as { next: number } | undefined;
      const seq = (existing?.next ?? 0) + 1;
      stmts.putCounter.run(input.orgId, seq);
      const entry: AuditLogEntry = {
        id: `${input.orgId}:${seq}`,
        orgId: input.orgId,
        seq,
        actorUserId: input.actorUserId,
        capability: input.capability,
        ...(input.act ? { act: input.act } : {}),
        ...(input.workspaceId ? { workspaceId: input.workspaceId } : {}),
        decision: input.decision,
        occurredAt: input.occurredAt,
      };
      stmts.insert.run(
        entry.orgId,
        seq,
        entry.id,
        entry.actorUserId,
        entry.capability,
        entry.workspaceId ?? null,
        entry.decision.allow ? 1 : 0,
        entry.decision.reason ?? null,
        entry.occurredAt,
        entry.act ?? null,
      );
      return entry;
    });
  }

  async append(input: AuditLogAppendInput): Promise<AuditLogEntry> {
    return this.appendTx(input);
  }

  async list(orgId: string, opts: AuditLogListOptions = {}): Promise<AuditLogEntry[]> {
    const stmts = statementsFor(this.db);
    const rows = stmts.listBySeq.all(orgId, opts.sinceSeq ?? 0) as Row[];
    const view = opts.limit !== undefined ? rows.slice(0, Math.max(0, opts.limit)) : rows;
    return view.map(rowToEntry);
  }

  async prune(orgId: string, beforeIso: string): Promise<number> {
    const stmts = statementsFor(this.db);
    return Number(stmts.pruneOrgBefore.run(orgId, beforeIso).changes);
  }
}

/**
 * Keyset-pagination cursor — the full sort key of the last row a
 * previous page returned. Rows strictly after that position (in the
 * query's `order` direction) come back, so pages never lose or repeat
 * rows that share an `occurred_at` timestamp the way a bare
 * `untilIso` window would.
 */
export interface AuditQueryCursor {
  occurredAt: string;
  orgId: string;
  seq: number;
}

/**
 * What a report is searched for. A row matches where the text stands,
 * case ignored, inside one of its own IDs or codes, or where one of its
 * values is among those given: the names the asker shows for a user, a
 * workspace, a capability, an act, a reason or an outcome are the
 * asker's to turn into the values this table holds.
 */
export interface AuditQuerySearch {
  text: string;
  actorUserIds?: readonly string[];
  workspaceIds?: readonly string[];
  capabilities?: readonly string[];
  acts?: readonly string[];
  reasons?: readonly string[];
  /** The outcomes whose name the text stands in: `true` allows, `false` denies. */
  allows?: readonly boolean[];
}

/** The columns a search's text is looked for in. */
const SEARCHED_COLUMNS = ['actor_user_id', 'capability', 'act', 'deny_reason', 'workspace_id', 'entry_id'] as const;

/** One clause a row matches a search by, and its parameters. */
function searchClause(search: AuditQuerySearch): { sql: string; params: (string | number)[] } {
  const any: string[] = [];
  const params: (string | number)[] = [];
  const sought = search.text.toLowerCase();
  for (const column of SEARCHED_COLUMNS) {
    any.push(`instr(lower(${column}), ?) > 0`);
    params.push(sought);
  }
  const among = (column: string, values: readonly (string | number)[] | undefined): void => {
    if (values === undefined || values.length === 0) return;
    any.push(`${column} IN (${values.map(() => '?').join(', ')})`);
    params.push(...values);
  };
  among('actor_user_id', search.actorUserIds);
  among('workspace_id', search.workspaceIds);
  among('capability', search.capabilities);
  among('act', search.acts);
  among('deny_reason', search.reasons);
  among(
    'allow_byte',
    search.allows?.map((allow) => (allow ? 1 : 0)),
  );
  return { sql: `(${any.join(' OR ')})`, params };
}

/**
 * Filters for the report surface. All optional; absent = unfiltered.
 * `since`/`until` compare against the ISO `occurred_at` column
 * (inclusive lower bound, exclusive upper bound).
 */
export interface AuditQueryFilter {
  actorUserId?: string;
  capability?: string;
  /** `true` = allows only, `false` = denies only. */
  allow?: boolean;
  workspaceId?: string;
  sinceIso?: string;
  untilIso?: string;
  /** Rows that match the search alone, beside every other filter. */
  search?: AuditQuerySearch;
  limit?: number;
  /** Row order by `occurred_at`; default `'desc'` (newest first). */
  order?: 'asc' | 'desc';
  /** Resume after this row (exclusive) in the current `order`. */
  after?: AuditQueryCursor;
}

/**
 * Cross-Org filtered read for `ohd audit list/export`. Composes
 * one WHERE clause from the given filters; unlike {@link AuditLog.list}
 * it spans every Org in the table (a daemon report covers the whole
 * install, and the seq tiebreak keeps within-Org order stable).
 */
export function queryAuditEntries(db: Database.Database, filter: AuditQueryFilter = {}): AuditLogEntry[] {
  // The report surface opens `oracle.db` read-only, so no schema
  // creation here — a database from before the audit plane simply has
  // no rows to report.
  const hasTable = db.prepare(`SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'audit_log'`).get();
  if (hasTable === undefined) return [];
  const { sql, params } = auditQueryStatement(filter);
  const rows = db.prepare(sql).all(...params) as Row[];
  return rows.map(rowToEntry);
}

/** The one statement a report's filter reads the table by, and its parameters. */
export function auditQueryStatement(filter: AuditQueryFilter): { sql: string; params: (string | number)[] } {
  const where: string[] = [];
  const params: (string | number)[] = [];
  if (filter.actorUserId !== undefined) {
    where.push('actor_user_id = ?');
    params.push(filter.actorUserId);
  }
  if (filter.capability !== undefined) {
    where.push('capability = ?');
    params.push(filter.capability);
  }
  if (filter.allow !== undefined) {
    where.push('allow_byte = ?');
    params.push(filter.allow ? 1 : 0);
  }
  if (filter.workspaceId !== undefined) {
    where.push('workspace_id = ?');
    params.push(filter.workspaceId);
  }
  if (filter.sinceIso !== undefined) {
    where.push('occurred_at >= ?');
    params.push(filter.sinceIso);
  }
  if (filter.untilIso !== undefined) {
    where.push('occurred_at < ?');
    params.push(filter.untilIso);
  }
  if (filter.search !== undefined) {
    const clause = searchClause(filter.search);
    where.push(clause.sql);
    params.push(...clause.params);
  }
  const order = filter.order ?? 'desc';
  if (filter.after !== undefined) {
    // Row-value keyset comparison against the full ORDER BY key — the
    // page boundary is exact even when rows share `occurred_at`.
    where.push(`(occurred_at, org_id, seq) ${order === 'asc' ? '>' : '<'} (?, ?, ?)`);
    params.push(filter.after.occurredAt, filter.after.orgId, filter.after.seq);
  }
  const sql =
    `SELECT * FROM audit_log` +
    (where.length > 0 ? ` WHERE ${where.join(' AND ')}` : '') +
    ` ORDER BY occurred_at ${order === 'asc' ? 'ASC' : 'DESC'}, org_id ${order === 'asc' ? 'ASC' : 'DESC'}, seq ${order === 'asc' ? 'ASC' : 'DESC'}` +
    (filter.limit !== undefined ? ` LIMIT ${Math.max(0, Math.floor(filter.limit))}` : '');
  return { sql, params };
}

/**
 * Retention sweep across every Org in one statement — SQLite needs no
 * per-Org cursor walk. Returns the removed row count.
 */
export function pruneAuditEntriesBefore(db: Database.Database, beforeIso: string): number {
  const stmts = statementsFor(db);
  return Number(stmts.pruneAllBefore.run(beforeIso).changes);
}
