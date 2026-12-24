/**
 * The engine re-made in place from its log (the Permissions plan,
 * section 5, the refusal): what log surgery owes the store, and how a
 * re-make is ordered against the applies around it.
 */

import {
  ENVIRONMENT_ENTITY_TYPE,
  type MutationBatch,
  type MutationEnvelope,
  type MutatorContext,
} from '@openheaders/core/sync';
import { seedEnvironment } from '@openheaders/core/sync-builders/projections/env-projection';
import type { Environment } from '@openheaders/core/types';
import { describe, expect, it } from 'vitest';
import { InMemoryBroadcast } from '../../src/sync/broadcast';
import { InMemoryMutationLog } from '../../src/sync/mutation-log';
import { EntityOracle } from '../../src/sync/oracle';
import { InMemoryPendingIntents } from '../../src/sync/pending-intents';
import type { WriteMaker } from '../../src/sync/write-source';

const ctx = (physicalMs: number): MutatorContext => ({
  workspaceId: 'ws-1',
  orgId: 'org-test',
  hlc: { physicalMs, logical: 0, nodeId: 'node-x' },
  surfaceId: 'workbench',
  deviceId: 'device-a',
});

const environment = (uid: string, name: string): Environment => ({
  schemaVersion: 5,
  uid,
  path: `environments/${name.toLowerCase()}-${uid}`,
  name,
  variables: [],
});

const staging = (): MutationBatch => seedEnvironment(environment('env00001', 'Staging'), ctx(1));
const production = (): MutationBatch => seedEnvironment(environment('env00002', 'Production'), ctx(2));

/** A log whose append can be held and whose read can fail. */
class SteppedLog extends InMemoryMutationLog {
  appendHeld: Promise<void> | null = null;
  readFails = false;

  override async appendAll(envs: MutationEnvelope[], madeBy?: WriteMaker): Promise<void> {
    if (this.appendHeld) await this.appendHeld;
    await super.appendAll(envs, madeBy);
  }

  override readAll(): AsyncIterable<MutationEnvelope> {
    if (this.readFails) throw new Error('the log cannot be read');
    return super.readAll();
  }
}

function engineOver(log: SteppedLog): { oracle: EntityOracle; heard: string[] } {
  const broadcast = new InMemoryBroadcast();
  const heard: string[] = [];
  // An item's envelopes are heard as one; every "re-made" is heard.
  broadcast.subscribe((event) => {
    const word = `event ${event.envelope.body.id}`;
    if (heard.at(-1) !== word) heard.push(word);
  });
  broadcast.subscribeRemade(() => {
    heard.push('re-made');
  });
  const oracle = new EntityOracle({
    workspaceId: 'ws-1',
    lock: async (_ws, _type, _id, fn) => fn(),
    log,
    intents: new InMemoryPendingIntents(),
    broadcast,
  });
  return { oracle, heard };
}

function rig(): { oracle: EntityOracle; heard: string[]; log: SteppedLog } {
  const log = new SteppedLog();
  return { ...engineOver(log), log };
}

function held(): { opened: Promise<void>; open: () => void } {
  let open = (): void => {};
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { opened, open: () => open() };
}

const turn = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

const idsOf = (batch: MutationBatch): string[] => batch.mutations.map((env) => env.mutationId);

const shown = (oracle: EntityOracle): string[] =>
  oracle
    .materializeAll()
    .filter((m) => m.type === ENVIRONMENT_ENTITY_TYPE)
    .map((m) => m.id);

async function rowsOf(log: InMemoryMutationLog): Promise<string[]> {
  const ids: string[] = [];
  for await (const env of log.readAll()) ids.push(env.mutationId);
  return ids;
}

describe('the engine re-made in place from its log', () => {
  it('reads as an engine booted over the same log', async () => {
    const { oracle, log } = rig();
    const kept = staging();
    const refused = production();
    await oracle.apply(kept, 'inbound');
    await oracle.apply(refused, 'person');
    expect(shown(oracle)).toEqual(['env00001', 'env00002']);

    await log.removeMutations(idsOf(refused));
    const replayed = await oracle.remakeFromLog();

    const booted = engineOver(log).oracle;
    await booted.hydrate(log.readAll());
    expect(replayed).toBe(kept.mutations.length);
    expect(shown(oracle)).toEqual(['env00001']);
    expect(oracle.materializeAll()).toEqual(booted.materializeAll());
  });

  it('runs the surgery it is given first, inside its hold', async () => {
    const { oracle, log } = rig();
    const refused = production();
    await oracle.apply(staging(), 'inbound');
    await oracle.apply(refused, 'person');

    await oracle.remakeFromLog(async () => {
      await log.removeMutations(idsOf(refused));
    });

    expect(shown(oracle)).toEqual(['env00001']);
  });

  it("forgets a removed write's id, so the same envelopes apply again", async () => {
    const { oracle, log } = rig();
    const refused = production();
    await oracle.apply(staging(), 'inbound');
    await oracle.apply(refused, 'person');
    await log.removeMutations(idsOf(refused));
    await oracle.remakeFromLog();

    const again = await oracle.apply(refused, 'inbound');

    expect(again.ok).toBe(true);
    expect(again.outcomes.map(({ outcome }) => outcome.status)).not.toContain('duplicate');
    expect(shown(oracle)).toEqual(['env00001', 'env00002']);
  });

  it('commits nothing: no row appended, no envelope told, one word on the bus, one revision', async () => {
    const { oracle, log, heard } = rig();
    await oracle.apply(staging(), 'inbound');
    const rows = await rowsOf(log);
    const revision = oracle.revision;
    heard.length = 0;

    await oracle.remakeFromLog();

    expect(heard).toEqual(['re-made']);
    expect(await rowsOf(log)).toEqual(rows);
    expect(oracle.revision).toBe(revision + 1);
  });

  it('waits for an apply already running, so the rows it reads hold that apply', async () => {
    const { oracle, log, heard } = rig();
    const append = held();
    log.appendHeld = append.opened;
    const applying = oracle.apply(production(), 'person');
    await turn();

    const remaking = oracle.remakeFromLog();
    await turn();
    expect(heard).toEqual([]);

    log.appendHeld = null;
    append.open();
    expect((await applying).ok).toBe(true);
    await remaking;
    expect(heard).toEqual(['event env00002', 're-made']);
    expect(shown(oracle)).toEqual(['env00002']);
  });

  it('holds back an apply that arrives while it runs, until the store is re-made', async () => {
    const { oracle, heard } = rig();
    await oracle.apply(staging(), 'inbound');
    heard.length = 0;
    const surgery = held();

    const remaking = oracle.remakeFromLog(() => surgery.opened);
    const arriving = oracle.apply(production(), 'person');
    await turn();
    expect(heard).toEqual([]);
    expect(shown(oracle)).toEqual(['env00001']);

    surgery.open();
    await remaking;
    expect((await arriving).ok).toBe(true);
    expect(heard).toEqual(['re-made', 'event env00002']);
    expect(shown(oracle)).toEqual(['env00001', 'env00002']);
  });

  it('holds back the eviction as it holds back an apply', async () => {
    const { oracle } = rig();
    await oracle.apply(staging(), 'inbound');
    const surgery = held();
    let evicted = false;

    const remaking = oracle.remakeFromLog(() => surgery.opened);
    const evicting = oracle.evictSetItem(ENVIRONMENT_ENTITY_TYPE, 'env00001', 'variables', 'var00001', []).then(() => {
      evicted = true;
    });
    await turn();
    expect(evicted).toBe(false);

    surgery.open();
    await remaking;
    await evicting;
    expect(evicted).toBe(true);
  });

  it('leaves the store as it was when the log cannot be read, and leaves the gate', async () => {
    const { oracle, log, heard } = rig();
    await oracle.apply(staging(), 'inbound');
    const revision = oracle.revision;
    heard.length = 0;
    log.readFails = true;

    await expect(oracle.remakeFromLog()).rejects.toThrow('the log cannot be read');

    expect(shown(oracle)).toEqual(['env00001']);
    expect(oracle.revision).toBe(revision);
    expect(heard).toEqual([]);
    log.readFails = false;
    expect((await oracle.apply(production(), 'person')).ok).toBe(true);
  });

  it('leaves the store as it was when the surgery fails, and leaves the gate', async () => {
    const { oracle, heard } = rig();
    await oracle.apply(staging(), 'inbound');
    const revision = oracle.revision;
    heard.length = 0;

    await expect(
      oracle.remakeFromLog(async () => {
        throw new Error('the removal failed');
      }),
    ).rejects.toThrow('the removal failed');

    expect(shown(oracle)).toEqual(['env00001']);
    expect(oracle.revision).toBe(revision);
    expect(heard).toEqual([]);
    expect((await oracle.apply(production(), 'person')).ok).toBe(true);
  });
});
