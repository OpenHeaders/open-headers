/**
 * Where the engine asks the door: of a batch a person made and of no
 * other, under its lock, of the writes it does not hold yet, before any
 * of them is stored — and a refusal is a failed apply that leaves
 * nothing behind.
 */

import type { MutatorContext } from '@openheaders/core/sync';
import { PEOPLE_ENTITY_TYPE, PEOPLE_ID, PEOPLE_ROWS_PATH, setPerson } from '@openheaders/core/sync';
import type { Person } from '@openheaders/core/types';
import { describe, expect, it, vi } from 'vitest';
import { type BroadcastEvent, InMemoryBroadcast } from '../../../src/sync/broadcast';
import type { PersonWriteJudge, WriteRefusal } from '../../../src/sync/door';
import { InMemoryMutationLog } from '../../../src/sync/mutation-log';
import { EntityOracle } from '../../../src/sync/oracle';
import { InMemoryPendingIntents } from '../../../src/sync/pending-intents';
import { madeFor, type WriteSource } from '../../../src/sync/write-source';

const WORKSPACE = 'ws-1';
const JOHN: Person = { id: '0190a000-0000-7000-8000-00000000000a', name: 'John Doe', kind: 'user' };
const JANE: Person = { id: '0190a000-0000-7000-8000-00000000000b', name: 'Jane Doe', kind: 'user' };
const FOR_JANE_DOE = madeFor({ userId: JANE.id, snapshot: null });

let clock = 1_000;
const ctx = (): MutatorContext => ({
  workspaceId: WORKSPACE,
  orgId: 'org-test',
  hlc: { physicalMs: clock++, logical: 0, nodeId: 'node-x' },
  surfaceId: 'workbench',
  deviceId: 'device-a',
});

const aRowFor = (person: Person) => setPerson(ctx(), { person }).batch;

const REFUSAL: WriteRefusal = { mutationId: 'mutation-refused', status: 'permission-denied', detail: 'not theirs' };

function engineWith(judge: PersonWriteJudge) {
  const log = new InMemoryMutationLog();
  const broadcast = new InMemoryBroadcast();
  const events: BroadcastEvent[] = [];
  broadcast.subscribe((event) => {
    events.push(event);
  });
  const locks: string[] = [];
  const engine = new EntityOracle({
    workspaceId: WORKSPACE,
    lock: async (_ws, type, id, fn) => {
      locks.push(`${type}:${id}`);
      try {
        return await fn();
      } finally {
        locks.pop();
      }
    },
    log,
    intents: new InMemoryPendingIntents(),
    broadcast,
    judgePersonWrite: judge,
  });
  return { engine, log, events, locks };
}

const rowsHeldBy = (engine: EntityOracle): unknown[] =>
  engine.liveSetItems(PEOPLE_ENTITY_TYPE, PEOPLE_ID, PEOPLE_ROWS_PATH).map((entry) => entry.item);

describe('the engine at its door', () => {
  it.each<[string, WriteSource]>([
    ["the host's own person's", 'person'],
    ["a named person's", FOR_JANE_DOE],
  ])('asks of a batch that is %s, as that person', async (_said, source) => {
    const judge = vi.fn<PersonWriteJudge>(() => null);
    const { engine } = engineWith(judge);
    const batch = aRowFor(JOHN);

    expect((await engine.apply(batch, source)).ok).toBe(true);

    expect(judge).toHaveBeenCalledTimes(1);
    expect(judge).toHaveBeenCalledWith(batch.mutations, source, expect.anything());
  });

  it.each<[string, WriteSource]>([
    ["the host's own", 'host'],
    ['inbound', 'inbound'],
  ])('asks nothing of a batch that is %s', async (_said, source) => {
    const judge = vi.fn<PersonWriteJudge>(() => REFUSAL);
    const { engine } = engineWith(judge);

    expect((await engine.apply(aRowFor(JOHN), source)).ok).toBe(true);

    expect(judge).not.toHaveBeenCalled();
    expect(rowsHeldBy(engine)).toEqual([JOHN]);
  });

  it('asks under the lock of what the batch touches', async () => {
    let heldAtTheAsk: string[] = [];
    const { engine, locks } = engineWith(() => {
      heldAtTheAsk = [...locks];
      return null;
    });

    await engine.apply(aRowFor(JOHN), 'person');

    expect(heldAtTheAsk).toEqual([`${PEOPLE_ENTITY_TYPE}:${PEOPLE_ID}`]);
  });

  it('asks only of the writes it does not hold yet, and nothing of a batch it holds whole', async () => {
    const judge = vi.fn<PersonWriteJudge>(() => null);
    const { engine } = engineWith(judge);
    const held = aRowFor(JOHN);
    await engine.apply(held, 'inbound');

    const added = aRowFor(JANE);
    await engine.apply({ batchId: added.batchId, mutations: [...held.mutations, ...added.mutations] }, 'person');
    expect(judge).toHaveBeenCalledTimes(1);
    expect(judge).toHaveBeenLastCalledWith(added.mutations, 'person', expect.anything());

    expect((await engine.apply(held, 'person')).ok).toBe(true);
    expect(judge).toHaveBeenCalledTimes(1);
  });

  it('hands over what it holds before the write: a member it holds, and none the batch itself adds', async () => {
    const read: unknown[] = [];
    const { engine } = engineWith((_writes, _by, prior) => {
      const rows = { workspaceId: WORKSPACE, type: PEOPLE_ENTITY_TYPE, id: PEOPLE_ID, path: PEOPLE_ROWS_PATH };
      read.push(prior.setMember({ ...rows, itemId: JOHN.id }), prior.setMember({ ...rows, itemId: JANE.id }));
      return null;
    });
    await engine.apply(aRowFor(JOHN), 'inbound');

    await engine.apply(aRowFor(JANE), 'person');

    expect(read).toEqual([JOHN, undefined]);
  });

  it('answers a refusal as a failed apply, and stores, logs and broadcasts nothing', async () => {
    const { engine, log, events } = engineWith(() => REFUSAL);
    const batch = aRowFor(JOHN);

    const result = await engine.apply(batch, 'person');

    expect(result).toEqual({ ok: false, outcomes: [], failure: REFUSAL });
    expect(rowsHeldBy(engine)).toEqual([]);
    expect(engine.revision).toBe(0);
    expect(await log.knownMutationIds(batch.mutations.map((env) => env.mutationId))).toEqual(new Set());
    expect(events).toEqual([]);
  });
});
