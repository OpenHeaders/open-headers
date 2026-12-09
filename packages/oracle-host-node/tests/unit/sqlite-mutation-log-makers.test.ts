/**
 * `makersOf` on the SQLite log: who made a write is kept beside its row
 * as the append said, answered for one scope alone, and gone with the
 * row; a table from before the column gains it in place, its rows made
 * by nobody known.
 */

import type { MutationEnvelope } from '@openheaders/core/sync';
import { ensureMutationLogSchema, SqliteMutationLog } from '@openheaders/oracle-host-node/sync/sqlite-mutation-log';
import type Database from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openSqliteDatabase } from '../../src/sync/sqlite-database';

let db: Database.Database;
let log: SqliteMutationLog;

const env = (id: string, ms: number, workspaceId = 'ws-1'): MutationEnvelope => ({
  mutationId: id,
  hlc: { physicalMs: ms, logical: 0, nodeId: 'n0' },
  origin: { surfaceId: 's', deviceId: 'd' },
  workspaceId,
  orgId: 'org-test',
  mutatorVersion: 1,
  body: { kind: 'setField', type: 'rule', id: 'r1', path: 'name', value: id },
});

beforeEach(() => {
  db = openSqliteDatabase(':memory:');
  ensureMutationLogSchema(db);
  log = new SqliteMutationLog(db, 'ws-1');
});

afterEach(() => {
  db.close();
});

describe('SqliteMutationLog.makersOf', () => {
  it('answers who made each row as its append said, and leaves out a row whose append said nothing', async () => {
    await log.append(env('m1', 1_000), 'person');
    await log.appendAll([env('m2', 2_000), env('m3', 3_000)], 'host');
    await log.append(env('m4', 4_000));
    await log.appendAll([env('m5', 5_000)]);

    expect(await log.makersOf(['m1', 'm2', 'm3', 'm4', 'm5', 'm9'])).toEqual(
      new Map([
        ['m1', 'person'],
        ['m2', 'host'],
        ['m3', 'host'],
      ]),
    );
    expect((await log.makersOf([])).size).toBe(0);
  });

  it("is scope-bound: another workspace's row under the same id answers its own maker", async () => {
    const other = new SqliteMutationLog(db, 'ws-2');
    await log.append(env('both', 1_000), 'person');
    await other.append(env('both', 1_000, 'ws-2'), 'inbound');

    expect(await log.makersOf(['both'])).toEqual(new Map([['both', 'person']]));
    expect(await other.makersOf(['both'])).toEqual(new Map([['both', 'inbound']]));
  });

  it('an envelope appended twice keeps the maker its first append said', async () => {
    await log.append(env('m1', 1_000), 'person');
    await log.append(env('m1', 1_000), 'inbound');

    expect(await log.makersOf(['m1'])).toEqual(new Map([['m1', 'person']]));
  });

  it('a removed row has no maker left, and the same envelope appended again takes the new one', async () => {
    await log.append(env('m1', 1_000), 'person');
    await log.removeMutations(['m1']);
    expect((await log.makersOf(['m1'])).size).toBe(0);

    await log.append(env('m1', 1_000), 'inbound');

    expect(await log.makersOf(['m1'])).toEqual(new Map([['m1', 'inbound']]));
  });

  it('a value this build does not know is left out', async () => {
    await log.append(env('m1', 1_000), 'person');
    db.prepare(`UPDATE mutation_log SET made_by = ? WHERE mutation_id = ?`).run('agent', 'm1');

    expect((await log.makersOf(['m1'])).size).toBe(0);
  });

  it('a table from before the column gains it in place; its rows have no maker, a new append keeps its own', async () => {
    const legacy = openSqliteDatabase(':memory:');
    legacy.exec(
      `CREATE TABLE mutation_log (
        scope TEXT NOT NULL, org_id TEXT NOT NULL, branch TEXT NOT NULL DEFAULT '', hlc_key TEXT NOT NULL,
        mutation_id TEXT NOT NULL, envelope_json TEXT NOT NULL,
        PRIMARY KEY (scope, hlc_key, mutation_id)
      )`,
    );
    legacy
      .prepare(`INSERT INTO mutation_log (scope, org_id, hlc_key, mutation_id, envelope_json) VALUES (?, ?, ?, ?, ?)`)
      .run('ws-1', 'org-test', '0001', 'legacy-1', JSON.stringify(env('legacy-1', 1_000)));

    ensureMutationLogSchema(legacy);
    const upgraded = new SqliteMutationLog(legacy, 'ws-1');
    await upgraded.append(env('m2', 2_000), 'person');

    expect(await upgraded.makersOf(['legacy-1', 'm2'])).toEqual(new Map([['m2', 'person']]));
    expect(await upgraded.hasMutation('legacy-1')).toBe(true);
    legacy.close();
  });
});
