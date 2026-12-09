/**
 * The people record's one writer (the Permissions plan, section 2 — a
 * row for every person a write names).
 *
 * A pass at a workspace's load, then each committed write that names a
 * person — only on a host that answers names, only in a workspace that
 * host speaks for.
 */

import { MIN_SCHEMA_VERSION } from '@openheaders/core/schemas';
import {
  type MutationBody,
  type MutatorContext,
  mintBatch,
  PEOPLE_ENTITY_TYPE,
  RULE_ENTITY_TYPE,
  setPerson,
} from '@openheaders/core/sync';
import type { People, Person } from '@openheaders/core/types';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type BroadcastEvent, InMemoryBroadcast } from '../../src/sync/broadcast';
import { buildLocalWriteValidator, buildSchemaRegistry, WORKSPACE_REGISTRY } from '../../src/sync/entity-registry';
import { InMemoryMutationLog } from '../../src/sync/mutation-log';
import { EntityOracle } from '../../src/sync/oracle';
import { InMemoryPendingIntents } from '../../src/sync/pending-intents';
import { createPeopleWriter, PEOPLE_WRITE_DEBOUNCE_MS, type PeopleWriterHost } from '../../src/sync/people-writer';
import { projectPeopleSingleton } from '../../src/sync/post-state/people-post-state';

const WORKSPACE = 'ws-1';
const JOHN = '0190a000-0000-7000-8000-00000000000a';
const JANE = '0190a000-0000-7000-8000-00000000000b';
const DEPLOYS = '0190a000-0000-7000-8000-00000000000c';
const STRANGER = '0190a000-0000-7000-8000-00000000dead';

const person = (id: string, name: string, kind = 'user'): Person => ({ id, name, kind });
const record = (...rows: Person[]): People => ({ schemaVersion: MIN_SCHEMA_VERSION, rows });

let clock = 1_000;
const ctx = (userId?: string): MutatorContext => ({
  workspaceId: WORKSPACE,
  orgId: 'org-test',
  hlc: { physicalMs: clock++, logical: 0, nodeId: 'node-server' },
  surfaceId: 'server',
  deviceId: 'device-server',
  ...(userId === undefined ? {} : { userId }),
});

/** A directory of three, asked by id. */
function directory(overrides: Record<string, Person | null> = {}) {
  const known: Record<string, Person | null> = {
    [JOHN]: person(JOHN, 'John Doe'),
    [JANE]: person(JANE, 'Jane Doe'),
    [DEPLOYS]: person(DEPLOYS, 'Deploys', 'service'),
    ...overrides,
  };
  return vi.fn(async (userId: string): Promise<Person | null> => known[userId] ?? null);
}

interface Rig {
  oracle: EntityOracle;
  broadcast: InMemoryBroadcast;
  events: BroadcastEvent[];
  resolve: ReturnType<typeof directory>;
  writer: ReturnType<typeof createPeopleWriter>;
  rows(): Person[];
}

const disposers: Array<() => void> = [];
afterEach(() => {
  for (const dispose of disposers.splice(0)) dispose();
});

function makeRig(host: Partial<PeopleWriterHost> = {}, resolve = directory()): Rig {
  const broadcast = new InMemoryBroadcast();
  const oracle = new EntityOracle({
    workspaceId: WORKSPACE,
    lock: async (_ws, _type, _id, fn) => fn(),
    log: new InMemoryMutationLog(),
    intents: new InMemoryPendingIntents(),
    broadcast,
    schemas: buildSchemaRegistry(WORKSPACE_REGISTRY),
    validateLocalWrite: buildLocalWriteValidator(WORKSPACE_REGISTRY),
  });
  const events: BroadcastEvent[] = [];
  broadcast.subscribe((event) => events.push(event));
  const writer = createPeopleWriter(WORKSPACE, oracle, broadcast, () => ctx(), {
    personResolver: () => resolve,
    speaksFor: () => true,
    ...host,
  });
  disposers.push(() => writer.dispose());
  return {
    oracle,
    broadcast,
    events,
    resolve,
    writer,
    rows: () => projectPeopleSingleton(oracle)?.people.rows ?? [],
  };
}

/** A peer's write as a hub commits it: stamped with the person, applied as inbound. */
function writeAs(rig: Rig, userId: string | undefined, id: string, bodies?: MutationBody[]) {
  const batch = mintBatch(
    ctx(userId),
    bodies ?? [{ kind: 'create', type: RULE_ENTITY_TYPE, id, payload: { uid: id, name: `Rule ${id}` } }],
  );
  return rig.oracle.apply(batch, 'inbound');
}

const afterDebounce = (): Promise<void> => new Promise((done) => setTimeout(done, PEOPLE_WRITE_DEBOUNCE_MS * 3));

describe("the people writer's pass at a workspace's load", () => {
  it('writes a row for every author of a field the workspace shows', async () => {
    const rig = makeRig();
    await writeAs(rig, JOHN, 'r1');
    await writeAs(rig, DEPLOYS, 'r2');
    await writeAs(rig, undefined, 'r3');

    await rig.writer.hydrateFromStorage();

    expect(projectPeopleSingleton(rig.oracle)).toEqual({
      people: record(person(JOHN, 'John Doe'), person(DEPLOYS, 'Deploys', 'service')),
    });
  });

  it('writes nothing where every row agrees with the directory', async () => {
    const rig = makeRig();
    await writeAs(rig, JOHN, 'r1');
    await rig.oracle.apply(setPerson(ctx(), { person: person(JOHN, 'John Doe') }).batch, 'inbound');
    const committed = rig.oracle.revision;

    await rig.writer.hydrateFromStorage();

    expect(rig.oracle.revision).toBe(committed);
    expect(rig.rows()).toEqual([person(JOHN, 'John Doe')]);
  });

  it('rewrites a row that differs from the directory, whoever it is of', async () => {
    const rig = makeRig();
    await rig.oracle.apply(setPerson(ctx(), { person: person(JANE, 'An older name') }).batch, 'inbound');
    await rig.oracle.apply(setPerson(ctx(), { person: person(DEPLOYS, 'Deploys', 'user') }).batch, 'inbound');

    await rig.writer.hydrateFromStorage();

    expect(rig.rows()).toEqual([person(JANE, 'Jane Doe'), person(DEPLOYS, 'Deploys', 'service')]);
  });

  it('gives no row to an id the directory does not know, and keeps a row of one it no longer knows', async () => {
    const rig = makeRig();
    await writeAs(rig, STRANGER, 'r1');
    await rig.oracle.apply(setPerson(ctx(), { person: person(STRANGER, 'Left long ago') }).batch, 'inbound');
    await writeAs(rig, '0190a000-0000-7000-8000-0000000000ff', 'r2');

    await rig.writer.hydrateFromStorage();

    expect(rig.rows()).toEqual([person(STRANGER, 'Left long ago')]);
  });

  it('leaves out a person whose only work is deleted', async () => {
    const rig = makeRig();
    await writeAs(rig, JOHN, 'r1');
    await writeAs(rig, undefined, 'r1', [{ kind: 'delete', type: RULE_ENTITY_TYPE, id: 'r1' }]);

    await rig.writer.hydrateFromStorage();

    expect(rig.rows()).toEqual([]);
  });

  it('writes as the host, naming nobody: a local write of the record, one a row', async () => {
    const rig = makeRig();
    await writeAs(rig, JOHN, 'r1');
    await writeAs(rig, JANE, 'r2');
    rig.events.length = 0;

    await rig.writer.hydrateFromStorage();

    expect(rig.events).toHaveLength(2);
    for (const event of rig.events) {
      expect(event.envelope.body.type).toBe(PEOPLE_ENTITY_TYPE);
      expect(event.envelope.origin.userId).toBeUndefined();
      expect(event.applyOrigin).toBe('local');
      expect(event.outcome.status).toBe('applied');
    }
  });
});

describe('the people writer on each committed write', () => {
  it('writes the row of a person a write names, after the pass', async () => {
    const rig = makeRig();
    await rig.writer.hydrateFromStorage();
    expect(rig.rows()).toEqual([]);

    await writeAs(rig, JOHN, 'r1');
    await afterDebounce();

    expect(rig.rows()).toEqual([person(JOHN, 'John Doe')]);
  });

  it('takes any write that names a person, a delete as well', async () => {
    const rig = makeRig();
    await writeAs(rig, undefined, 'r1');
    await rig.writer.hydrateFromStorage();

    await writeAs(rig, JANE, 'r1', [{ kind: 'delete', type: RULE_ENTITY_TYPE, id: 'r1' }]);
    await afterDebounce();

    expect(rig.rows()).toEqual([person(JANE, 'Jane Doe')]);
  });

  it('asks the directory once for a burst that names one person, and never again that load', async () => {
    const rig = makeRig();
    await rig.writer.hydrateFromStorage();

    await writeAs(rig, JOHN, 'r1');
    await writeAs(rig, JOHN, 'r2');
    await writeAs(rig, JOHN, 'r3');
    await afterDebounce();
    await writeAs(rig, JOHN, 'r4');
    await afterDebounce();

    expect(rig.resolve).toHaveBeenCalledTimes(1);
    expect(rig.rows()).toEqual([person(JOHN, 'John Doe')]);
  });

  it('does not ask again for a person the pass already wrote', async () => {
    const rig = makeRig();
    await writeAs(rig, JOHN, 'r1');
    await rig.writer.hydrateFromStorage();
    expect(rig.resolve).toHaveBeenCalledTimes(1);

    await writeAs(rig, JOHN, 'r2');
    await afterDebounce();

    expect(rig.resolve).toHaveBeenCalledTimes(1);
  });

  it('hears nothing in a write that names nobody', async () => {
    const rig = makeRig();
    await rig.writer.hydrateFromStorage();

    await writeAs(rig, undefined, 'r1');
    await afterDebounce();

    expect(rig.resolve).not.toHaveBeenCalled();
    expect(rig.rows()).toEqual([]);
  });

  it('does not hear a write of its own record, even one that names a person', async () => {
    const rig = makeRig();
    await rig.writer.hydrateFromStorage();

    await rig.oracle.apply(setPerson(ctx(JANE), { person: person(DEPLOYS, 'Deploys', 'service') }).batch, 'inbound');
    await afterDebounce();

    expect(rig.resolve).not.toHaveBeenCalled();
    expect(rig.rows()).toEqual([person(DEPLOYS, 'Deploys', 'service')]);
  });

  it('asks again at the next write of a person whose ask failed', async () => {
    const resolve = directory();
    resolve.mockRejectedValueOnce(new Error('the directory is busy'));
    const rig = makeRig({}, resolve);
    await rig.writer.hydrateFromStorage();

    await writeAs(rig, JOHN, 'r1');
    await afterDebounce();
    expect(rig.rows()).toEqual([]);

    await writeAs(rig, JOHN, 'r2');
    await afterDebounce();
    expect(rig.rows()).toEqual([person(JOHN, 'John Doe')]);
  });

  it('writes nothing once disposed', async () => {
    const rig = makeRig();
    await rig.writer.hydrateFromStorage();
    rig.writer.dispose();

    await writeAs(rig, JOHN, 'r1');
    await afterDebounce();

    expect(rig.rows()).toEqual([]);
  });
});

describe('where the people writer writes', () => {
  it('writes no row on a host that answers no names, at the pass or after it', async () => {
    const rig = makeRig({ personResolver: () => undefined });
    await writeAs(rig, JOHN, 'r1');
    await rig.writer.hydrateFromStorage();
    await writeAs(rig, JANE, 'r2');
    await afterDebounce();

    expect(rig.rows()).toEqual([]);
  });

  it('writes no row in a workspace this host does not speak for, at the pass or after it', async () => {
    const speaksFor = vi.fn(() => false);
    const rig = makeRig({ speaksFor });
    await writeAs(rig, JOHN, 'r1');
    await rig.writer.hydrateFromStorage();
    await writeAs(rig, JANE, 'r2');
    await afterDebounce();

    expect(speaksFor).toHaveBeenCalledWith(WORKSPACE);
    expect(rig.resolve).not.toHaveBeenCalled();
    expect(rig.rows()).toEqual([]);
  });

  it('keeps a row its back end sent, in a workspace it does not speak for', async () => {
    const rig = makeRig({ speaksFor: () => false });
    await rig.oracle.apply(setPerson(ctx(), { person: person(JOHN, 'A name the server gave') }).batch, 'inbound');

    await rig.writer.hydrateFromStorage();

    expect(rig.rows()).toEqual([person(JOHN, 'A name the server gave')]);
  });
});
