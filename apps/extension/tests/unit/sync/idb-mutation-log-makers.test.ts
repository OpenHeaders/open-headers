/**
 * `makersOf` on the IDB log: who made a write is kept beside its row as
 * the append said, answered for one workspace's rows alone, and gone
 * with the row. The database is shared by the file, so each case writes
 * under a workspace id and mutation ids of its own.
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

describe('IdbMutationLog.makersOf', () => {
  it('answers who made each row as its append said, and leaves out a row whose append said nothing', async () => {
    const ws = 'ws-makers-said';
    const log = new IdbMutationLog(ws);
    await log.append(env(ws, 'said-1', 1_000), 'person');
    await log.appendAll([env(ws, 'said-2', 2_000), env(ws, 'said-3', 3_000)], 'host');
    await log.appendAll([env(ws, 'said-4', 4_000)]);

    expect(await log.makersOf(['said-1', 'said-2', 'said-3', 'said-4', 'said-9'])).toEqual(
      new Map([
        ['said-1', 'person'],
        ['said-2', 'host'],
        ['said-3', 'host'],
      ]),
    );
    expect((await log.makersOf([])).size).toBe(0);
  });

  it("is scope-bound: another workspace's row under the same id answers its own maker", async () => {
    const here = new IdbMutationLog('ws-makers-here');
    const other = new IdbMutationLog('ws-makers-other');
    await here.appendAll([env('ws-makers-here', 'both', 1_000)], 'person');
    await other.appendAll([env('ws-makers-other', 'both', 1_000)], 'inbound');

    expect(await here.makersOf(['both'])).toEqual(new Map([['both', 'person']]));
    expect(await other.makersOf(['both'])).toEqual(new Map([['both', 'inbound']]));
  });

  it('a removed row has no maker left, and the same envelope appended again takes the new one', async () => {
    const ws = 'ws-makers-removed';
    const log = new IdbMutationLog(ws);
    await log.appendAll([env(ws, 'removed-1', 1_000)], 'person');
    await log.removeMutations(['removed-1']);
    expect((await log.makersOf(['removed-1'])).size).toBe(0);

    await log.appendAll([env(ws, 'removed-1', 1_000)], 'inbound');

    expect(await log.makersOf(['removed-1'])).toEqual(new Map([['removed-1', 'inbound']]));
  });
});
