/**
 * Append-only contract for the in-memory MutationLog reference impl
 * (R5 test surface). The IDB-backed impl's removal by id has its own
 * suite (`idb-mutation-log-remove.test.ts`); the rest of it is
 * exercised E2E.
 */

import type { MutationEnvelope } from '@openheaders/core/sync';
import { InMemoryMutationLog } from '@openheaders/oracle/sync/mutation-log';
import { describe, expect, it } from 'vitest';

const env = (id: string, ms: number, nodeId = 'n0', orgId = 'org-test'): MutationEnvelope => ({
  mutationId: id,
  hlc: { physicalMs: ms, logical: 0, nodeId },
  origin: { surfaceId: 's', deviceId: 'd' },
  workspaceId: 'ws-1',
  orgId,
  mutatorVersion: 1,
  body: { kind: 'setField', type: 'rule', id: 'r1', path: 'name', value: id },
});

const collect = async (it: AsyncIterable<MutationEnvelope>): Promise<MutationEnvelope[]> => {
  const out: MutationEnvelope[] = [];
  for await (const e of it) out.push(e);
  return out;
};

describe('InMemoryMutationLog', () => {
  it('append + readSince(null) returns entries oldest-first by HLC', async () => {
    const log = new InMemoryMutationLog();
    await log.append(env('m1', 1_000));
    await log.append(env('m3', 3_000));
    await log.append(env('m2', 2_000));
    const all = await collect(log.readSince(null));
    expect(all.map((e) => e.mutationId)).toEqual(['m1', 'm2', 'm3']);
  });

  it('append is idempotent on mutationId', async () => {
    const log = new InMemoryMutationLog();
    await log.append(env('m1', 1_000));
    await log.append(env('m1', 1_000));
    const all = await collect(log.readSince(null));
    expect(all).toHaveLength(1);
    expect(await log.hasMutation('m1')).toBe(true);
  });

  it('readSince filters by HLC string codec watermark', async () => {
    const log = new InMemoryMutationLog();
    await log.append(env('m1', 1_000));
    await log.append(env('m2', 2_000));
    const allKeys = await collect(log.readSince(null));
    const watermark = (await import('@openheaders/core/sync')).hlcToString(allKeys[0].hlc);
    const after = await collect(log.readSince(watermark));
    expect(after.map((e) => e.mutationId)).toEqual(['m2']);
  });

  it('truncateBefore drops earlier entries and forgets their dedup ids', async () => {
    const log = new InMemoryMutationLog();
    await log.append(env('m1', 1_000));
    await log.append(env('m2', 2_000));
    const all = await collect(log.readSince(null));
    const middleKey = (await import('@openheaders/core/sync')).hlcToString(all[1].hlc);
    await log.truncateBefore(middleKey);
    const remaining = await collect(log.readSince(null));
    expect(remaining.map((e) => e.mutationId)).toEqual(['m2']);
    expect(await log.hasMutation('m1')).toBe(false);
  });

  it('purgeOrg drops exactly that org, forgets dedup ids, and returns the purged mutationIds', async () => {
    const log = new InMemoryMutationLog();
    await log.append(env('m1', 1_000, 'daemon-node', 'org-evicted'));
    await log.append(env('m2', 2_000, 'n0', 'org-home'));
    await log.append(env('m3', 3_000, 'daemon-node', 'org-evicted'));

    const purged = await log.purgeOrg('org-evicted');

    expect(purged.sort()).toEqual(['m1', 'm3']);
    const remaining = await collect(log.readSince(null));
    expect(remaining.map((e) => e.mutationId)).toEqual(['m2']);
    // Forgotten dedup — the SAME envelope re-appends on a later re-join.
    expect(await log.hasMutation('m1')).toBe(false);
    await log.append(env('m1', 1_000, 'daemon-node', 'org-evicted'));
    expect(await log.hasMutation('m1')).toBe(true);
  });

  it('purgeOrg on a scope with no matching rows returns empty', async () => {
    const log = new InMemoryMutationLog();
    await log.append(env('m1', 1_000));
    expect(await log.purgeOrg('org-absent')).toEqual([]);
    expect((await collect(log.readSince(null))).map((e) => e.mutationId)).toEqual(['m1']);
  });

  it('knownMutationIds returns exactly the queried ids the log holds; an empty query reads nothing', async () => {
    const log = new InMemoryMutationLog();
    await log.append(env('m1', 1_000));
    await log.append(env('m2', 2_000));
    expect([...(await log.knownMutationIds(['m2', 'm9', 'm1']))].sort()).toEqual(['m1', 'm2']);
    expect((await log.knownMutationIds([])).size).toBe(0);
    await log.purgeOrg('org-test');
    expect((await log.knownMutationIds(['m1', 'm2'])).size).toBe(0);
  });

  it('removeMutations takes out exactly the named envelopes and returns them in stored order', async () => {
    const log = new InMemoryMutationLog();
    await log.append(env('m3', 3_000));
    await log.append(env('m1', 1_000));
    await log.append(env('m2', 2_000));

    const removed = await log.removeMutations(['m3', 'm1']);

    expect(removed).toEqual([env('m1', 1_000), env('m3', 3_000)]);
    expect((await collect(log.readAll())).map((e) => e.mutationId)).toEqual(['m2']);
  });

  it('removeMutations forgets the dedup ids, so the same envelope appends again', async () => {
    const log = new InMemoryMutationLog();
    await log.append(env('m1', 1_000));
    await log.removeMutations(['m1']);
    expect(await log.hasMutation('m1')).toBe(false);
    expect((await log.knownMutationIds(['m1'])).size).toBe(0);

    await log.append(env('m1', 1_000));

    expect((await collect(log.readAll())).map((e) => e.mutationId)).toEqual(['m1']);
  });

  it('removeMutations skips an id the log does not hold; an empty list removes nothing', async () => {
    const log = new InMemoryMutationLog();
    await log.append(env('m1', 1_000));
    expect(await log.removeMutations(['m9'])).toEqual([]);
    expect(await log.removeMutations([])).toEqual([]);
    expect((await collect(log.readAll())).map((e) => e.mutationId)).toEqual(['m1']);
  });

  it('makersOf answers who made each row as its append said, and leaves out a row whose append said nothing', async () => {
    const log = new InMemoryMutationLog();
    await log.append(env('m1', 1_000), 'person');
    await log.appendAll([env('m2', 2_000), env('m3', 3_000)], 'host');
    await log.append(env('m4', 4_000));

    expect(await log.makersOf(['m1', 'm2', 'm3', 'm4', 'm9'])).toEqual(
      new Map([
        ['m1', 'person'],
        ['m2', 'host'],
        ['m3', 'host'],
      ]),
    );
  });

  it('a removed row has no maker left, and the same envelope appended again takes the new one', async () => {
    const log = new InMemoryMutationLog();
    await log.append(env('m1', 1_000), 'person');
    await log.removeMutations(['m1']);
    expect((await log.makersOf(['m1'])).size).toBe(0);

    await log.append(env('m1', 1_000), 'inbound');

    expect(await log.makersOf(['m1'])).toEqual(new Map([['m1', 'inbound']]));
  });
});
