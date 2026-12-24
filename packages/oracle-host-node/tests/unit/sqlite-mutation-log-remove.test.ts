/**
 * `removeMutations` on the SQLite log: the named envelopes leave one
 * scope's rows on every branch, come back in stored order, and are
 * forgotten by the dedup index — in two statements whatever the list's
 * size.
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

const idsOf = async (read: AsyncIterable<MutationEnvelope>): Promise<string[]> => {
  const out: string[] = [];
  for await (const e of read) out.push(e.mutationId);
  return out;
};

beforeEach(() => {
  db = openSqliteDatabase(':memory:');
  ensureMutationLogSchema(db);
  log = new SqliteMutationLog(db, 'ws-1');
});

afterEach(() => {
  db.close();
});

describe('SqliteMutationLog.removeMutations', () => {
  it('takes out exactly the named envelopes and returns them in stored order', async () => {
    await log.appendAll([env('m3', 3_000), env('m1', 1_000), env('m2', 2_000)]);

    const removed = await log.removeMutations(['m3', 'm1']);

    expect(removed).toEqual([env('m1', 1_000), env('m3', 3_000)]);
    expect(await idsOf(log.readAll())).toEqual(['m2']);
  });

  it('returns them in stored order where their ids sort the other way', async () => {
    await log.appendAll([env('a-newest', 3_000), env('z-oldest', 1_000)]);

    const removed = await log.removeMutations(['a-newest', 'z-oldest']);

    expect(removed.map((e) => e.mutationId)).toEqual(['z-oldest', 'a-newest']);
  });

  it('forgets the dedup ids, so the same envelope appends again', async () => {
    await log.append(env('m1', 1_000));
    await log.removeMutations(['m1']);
    expect(await log.hasMutation('m1')).toBe(false);
    expect((await log.knownMutationIds(['m1'])).size).toBe(0);

    await log.append(env('m1', 1_000));

    expect(await idsOf(log.readAll())).toEqual(['m1']);
  });

  it("is scope-bound: another workspace's row under the same id stays", async () => {
    const other = new SqliteMutationLog(db, 'ws-2');
    await log.append(env('shared', 1_000));
    await other.append(env('shared', 1_000, 'ws-2'));

    const removed = await log.removeMutations(['shared']);

    expect(removed.map((e) => e.workspaceId)).toEqual(['ws-1']);
    expect(await idsOf(log.readAll())).toEqual([]);
    expect(await idsOf(other.readAll())).toEqual(['shared']);
  });

  it('spans branches: a row another branch stamped leaves too', async () => {
    log.setActiveBranch('main');
    await log.append(env('m1', 1_000));
    log.setActiveBranch('feature');
    await log.append(env('m2', 2_000));

    const removed = await log.removeMutations(['m1', 'm2']);

    expect(removed.map((e) => e.mutationId)).toEqual(['m1', 'm2']);
    expect(await idsOf(log.readAll())).toEqual([]);
  });

  it('skips an id the scope does not hold; an empty list removes nothing', async () => {
    await log.append(env('m1', 1_000));
    expect(await log.removeMutations(['m9'])).toEqual([]);
    expect(await log.removeMutations([])).toEqual([]);
    expect(await idsOf(log.readAll())).toEqual(['m1']);
  });

  it('a list wider than the bind-parameter limit rides one statement', async () => {
    const ids = Array.from({ length: 2_000 }, (_, i) => `m${i}`);
    await log.appendAll(ids.map((id, i) => env(id, 1_000 + i)));

    const removed = await log.removeMutations(ids.slice(0, 1_500));

    expect(removed).toHaveLength(1_500);
    expect(await idsOf(log.readAll())).toHaveLength(500);
    expect(await log.hasMutation('m1499')).toBe(false);
    expect(await log.hasMutation('m1500')).toBe(true);
  });
});
