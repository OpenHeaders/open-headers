/**
 * `removeMutations` on the IDB log: the named envelopes leave one
 * workspace's rows and no other's, come back in stored order, and are
 * forgotten by the dedup index. The database is shared by the file, so
 * each case writes under a workspace id and mutation ids of its own.
 */

import type { MutationEnvelope } from '@openheaders/core/sync';
import { IdbMutationLog } from '@openheaders/oracle-host-browser/sync/idb-mutation-log';
import { describe, expect, it } from 'vitest';

const env = (workspaceId: string, id: string, ms: number): MutationEnvelope => ({
  mutationId: id,
  hlc: { physicalMs: ms, logical: 0, nodeId: 'n0' },
  origin: { surfaceId: 's', deviceId: 'd' },
  workspaceId,
  orgId: 'org-test',
  mutatorVersion: 1,
  body: { kind: 'setField', type: 'rule', id: 'r1', path: 'name', value: id },
});

const idsOf = async (log: IdbMutationLog): Promise<string[]> => {
  const out: string[] = [];
  for await (const e of log.readAll()) out.push(e.mutationId);
  return out;
};

describe('IdbMutationLog.removeMutations', () => {
  it('takes out exactly the named envelopes and returns them in stored order', async () => {
    const ws = 'ws-remove-named';
    const log = new IdbMutationLog(ws);
    await log.appendAll([env(ws, 'named-3', 3_000), env(ws, 'named-1', 1_000), env(ws, 'named-2', 2_000)]);

    const removed = await log.removeMutations(['named-3', 'named-1']);

    expect(removed).toEqual([env(ws, 'named-1', 1_000), env(ws, 'named-3', 3_000)]);
    expect(await idsOf(log)).toEqual(['named-2']);
  });

  it('forgets the dedup ids, so the same envelope appends again', async () => {
    const ws = 'ws-remove-dedup';
    const log = new IdbMutationLog(ws);
    await log.append(env(ws, 'dedup-1', 1_000));
    await log.removeMutations(['dedup-1']);
    expect(await log.hasMutation('dedup-1')).toBe(false);
    expect((await log.knownMutationIds(['dedup-1'])).size).toBe(0);

    await log.append(env(ws, 'dedup-1', 1_000));

    expect(await idsOf(log)).toEqual(['dedup-1']);
  });

  it("is scope-bound: another workspace's row under the same id stays", async () => {
    const here = new IdbMutationLog('ws-remove-here');
    const other = new IdbMutationLog('ws-remove-other');
    await here.appendAll([env('ws-remove-here', 'shared', 1_000)]);
    await other.appendAll([env('ws-remove-other', 'shared', 1_000)]);

    const removed = await here.removeMutations(['shared']);

    expect(removed.map((e) => e.workspaceId)).toEqual(['ws-remove-here']);
    expect(await idsOf(here)).toEqual([]);
    expect(await idsOf(other)).toEqual(['shared']);
  });

  it('skips an id the scope does not hold; an empty list removes nothing', async () => {
    const ws = 'ws-remove-absent';
    const log = new IdbMutationLog(ws);
    await log.appendAll([env(ws, 'absent-1', 1_000)]);
    expect(await log.removeMutations(['absent-9'])).toEqual([]);
    expect(await log.removeMutations([])).toEqual([]);
    expect(await idsOf(log)).toEqual(['absent-1']);
  });
});
