/**
 * The "Not accepted" record at the engine (the Permissions plan, section
 * 5 — what a person changed on this host and the server refused).
 *
 * It is one record a workspace, there before any create. An entry the
 * host writes is held, told on the broadcast event under its own key and
 * shown while it is kept; its member's pass at a load discards an entry
 * past its time; and no write of it leaves the host.
 */

import {
  discardNotAccepted,
  keepNotAccepted,
  type MutationEnvelope,
  type MutatorContext,
  NOT_ACCEPTED_ENTITY_TYPE,
  NOT_ACCEPTED_ENTRIES_PATH,
  NOT_ACCEPTED_ID,
  NOT_ACCEPTED_KEPT_MS,
  type NotAcceptedEntry,
  notAcceptedEntriesOf,
  REQUEST_ENTITY_TYPE,
} from '@openheaders/core/sync';
import { describe, expect, it } from 'vitest';
import { InMemoryBroadcast } from '../../src/sync/broadcast';
import {
  buildLocalWriteValidator,
  buildProjectorPipeline,
  buildSchemaRegistry,
  GLOBAL_REGISTRY,
  NOT_ACCEPTED_REGISTRATION,
  WORKSPACE_REGISTRY,
} from '../../src/sync/entity-registry';
import { InMemoryMutationLog } from '../../src/sync/mutation-log';
import { EntityOracle } from '../../src/sync/oracle';
import { evaluateOutboundEnvelope } from '../../src/sync/outbound-gate';
import { InMemoryPendingIntents } from '../../src/sync/pending-intents';
import { projectNotAcceptedSingleton } from '../../src/sync/post-state/not-accepted-post-state';
import { createNotAcceptedKeeper } from '../../src/sync/refusal/not-accepted/keeper';
import type { WriteMaker } from '../../src/sync/write-source';

const WORKSPACE = 'ws-1';
const JOHN = '0190a000-0000-7000-8000-00000000000a';
const HOUR_MS = 60 * 60 * 1000;

let clock = 1_000;
const ctx = (): MutatorContext => ({
  workspaceId: WORKSPACE,
  orgId: 'org-test',
  hlc: { physicalMs: clock++, logical: 0, nodeId: 'node-host' },
  surfaceId: 'host',
  deviceId: 'device-host',
});

/** A write John Doe made on this host, as its log held it. */
const renameOf = (id: string, name: string): MutationEnvelope => ({
  mutationId: `m-${id}-${name}`,
  hlc: { physicalMs: clock++, logical: 0, nodeId: 'node-john' },
  origin: { surfaceId: 'workbench', deviceId: 'device-john', userId: JOHN },
  workspaceId: WORKSPACE,
  orgId: 'org-test',
  mutatorVersion: 1,
  body: { kind: 'setField', type: REQUEST_ENTITY_TYPE, id, path: 'name', value: name },
});

const renamed = (id: string, name: string, refusedAt: number): NotAcceptedEntry => ({
  itemType: REQUEST_ENTITY_TYPE,
  itemId: id,
  name,
  writes: [renameOf(id, name)],
  refusedAt,
  act: 'request:update',
});

/** A log whose append can be held. */
class SteppedLog extends InMemoryMutationLog {
  appendHeld: Promise<void> | null = null;

  override async appendAll(envs: MutationEnvelope[], madeBy?: WriteMaker): Promise<void> {
    if (this.appendHeld) await this.appendHeld;
    await super.appendAll(envs, madeBy);
  }
}

function latch(): { opened: Promise<void>; open: () => void } {
  let open = (): void => {};
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { opened, open: () => open() };
}

const turn = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

function makeEngine({
  log = new InMemoryMutationLog(),
  validateLocalWrite = buildLocalWriteValidator(WORKSPACE_REGISTRY),
}: {
  log?: InMemoryMutationLog;
  validateLocalWrite?: (type: string, data: unknown) => string | null;
} = {}): { oracle: EntityOracle; log: InMemoryMutationLog } {
  const oracle = new EntityOracle({
    workspaceId: WORKSPACE,
    lock: async (_ws, _type, _id, fn) => fn(),
    log,
    intents: new InMemoryPendingIntents(),
    broadcast: new InMemoryBroadcast(),
    schemas: buildSchemaRegistry(WORKSPACE_REGISTRY),
    validateLocalWrite,
  });
  return { oracle, log };
}

async function keep(oracle: EntityOracle, entry: NotAcceptedEntry): Promise<MutationEnvelope> {
  const { batch } = keepNotAccepted(ctx(), { entry });
  const written = await oracle.apply(batch, 'host');
  expect(written.failure).toBeUndefined();
  return batch.mutations[0];
}

/** Every entry the record holds, kept or past its time. */
function held(oracle: EntityOracle): NotAcceptedEntry[] {
  return notAcceptedEntriesOf(
    oracle.liveOrderedSetItems(NOT_ACCEPTED_ENTITY_TYPE, NOT_ACCEPTED_ID, NOT_ACCEPTED_ENTRIES_PATH),
  );
}

async function stored(log: InMemoryMutationLog): Promise<MutationEnvelope[]> {
  const envelopes: MutationEnvelope[] = [];
  for await (const envelope of log.readAll()) envelopes.push(envelope);
  return envelopes;
}

describe('the "Not accepted" record at the engine', () => {
  it("is a singleton of a workspace and no record of the workspace list's scope: there before any create, its entries a set", () => {
    expect(WORKSPACE_REGISTRY).toContain(NOT_ACCEPTED_REGISTRATION);
    expect(GLOBAL_REGISTRY).not.toContain(NOT_ACCEPTED_REGISTRATION);
    expect(NOT_ACCEPTED_REGISTRATION.localWriteSchema).toBeNull();
    expect(buildSchemaRegistry(WORKSPACE_REGISTRY).get(NOT_ACCEPTED_ENTITY_TYPE)).toEqual({
      setPaths: [NOT_ACCEPTED_ENTRIES_PATH],
      observableWithoutCreate: true,
    });
  });

  it('holds an entry the host writes with no create, and tells it on the broadcast event under its own key', async () => {
    const { oracle } = makeEngine();
    const project = buildProjectorPipeline(oracle, WORKSPACE_REGISTRY);
    const entry = renamed('req-login', 'Log in', Date.now());

    const envelope = await keep(oracle, entry);

    expect(projectNotAcceptedSingleton(oracle)).toEqual({ entries: [entry] });
    expect(project(envelope)).toEqual({ notAcceptedPostState: { entries: [entry] } });
  });

  it('shows the latest refusal first, and leaves out an entry past its time', async () => {
    const { oracle } = makeEngine();
    const now = Date.now();
    const older = renamed('req-login', 'Log in', now - 48 * HOUR_MS);
    const latest = renamed('req-search', 'Search', now - HOUR_MS);
    const past = renamed('req-past', 'Past its time', now - NOT_ACCEPTED_KEPT_MS - HOUR_MS);
    await keep(oracle, older);
    await keep(oracle, past);
    await keep(oracle, latest);

    expect(projectNotAcceptedSingleton(oracle)?.entries).toEqual([latest, older]);
    expect(held(oracle)).toHaveLength(3);
  });

  it("takes an entry out at a person's Discard, and tells what is left", async () => {
    const { oracle } = makeEngine();
    const project = buildProjectorPipeline(oracle, WORKSPACE_REGISTRY);
    const now = Date.now();
    const login = renamed('req-login', 'Log in', now - HOUR_MS);
    const search = renamed('req-search', 'Search', now);
    await keep(oracle, login);
    await keep(oracle, search);

    const { batch } = discardNotAccepted(ctx(), search);
    const discarded = await oracle.apply(batch, 'person');

    expect(discarded.failure).toBeUndefined();
    expect(project(batch.mutations[0])).toEqual({ notAcceptedPostState: { entries: [login] } });
  });

  it('is withheld at the leave as host-local, whoever is signed in', async () => {
    const { oracle } = makeEngine();
    const kept = await keep(oracle, renamed('req-login', 'Log in', Date.now()));
    const discard = discardNotAccepted(ctx(), { itemType: REQUEST_ENTITY_TYPE, itemId: 'req-login' }).batch
      .mutations[0];

    for (const envelope of [kept, discard]) {
      expect(evaluateOutboundEnvelope(envelope)).toEqual({
        allow: false,
        layer: 'local',
        reason: `${NOT_ACCEPTED_ENTITY_TYPE} is host-local`,
      });
    }
  });
});

describe("the record's pass at a workspace's load", () => {
  it('discards every entry kept past its time, as a write the host makes, and leaves the others', async () => {
    const { oracle, log } = makeEngine();
    const now = 1_800_000_000_000;
    const keptOne = renamed('req-login', 'Log in', now - NOT_ACCEPTED_KEPT_MS + 1);
    const pastOne = renamed('req-search', 'Search', now - NOT_ACCEPTED_KEPT_MS);
    const pastTwo = renamed('req-export', 'Export', now - 2 * NOT_ACCEPTED_KEPT_MS);
    await keep(oracle, keptOne);
    await keep(oracle, pastOne);
    await keep(oracle, pastTwo);
    const before = (await stored(log)).length;
    const keeper = createNotAcceptedKeeper(WORKSPACE, oracle, ctx, () => now);

    await keeper.hydrateFromStorage();

    expect(held(oracle)).toEqual([keptOne]);
    const discards = (await stored(log)).slice(before);
    expect(discards.map((envelope) => envelope.body.kind)).toEqual(['removeFromSet', 'removeFromSet']);
    const makers = await log.makersOf(discards.map((envelope) => envelope.mutationId));
    expect([...makers.values()]).toEqual(['host', 'host']);
  });

  it('writes nothing where every entry is still kept, and nothing where there is none', async () => {
    const { oracle, log } = makeEngine();
    const now = 1_800_000_000_000;
    const keeper = createNotAcceptedKeeper(WORKSPACE, oracle, ctx, () => now);

    await keeper.hydrateFromStorage();
    expect(await stored(log)).toEqual([]);

    const entry = renamed('req-login', 'Log in', now - HOUR_MS);
    await keep(oracle, entry);
    const before = (await stored(log)).length;
    await keeper.hydrateFromStorage();

    expect(await stored(log)).toHaveLength(before);
    expect(held(oracle)).toEqual([entry]);
  });

  it('is run by the member the registration builds for a workspace', async () => {
    const { oracle } = makeEngine();
    const now = Date.now();
    const keptOne = renamed('req-login', 'Log in', now - HOUR_MS);
    const pastOne = renamed('req-search', 'Search', now - NOT_ACCEPTED_KEPT_MS - HOUR_MS);
    await keep(oracle, keptOne);
    await keep(oracle, pastOne);
    const member = NOT_ACCEPTED_REGISTRATION.createCache(WORKSPACE, oracle, new InMemoryBroadcast(), ctx);

    await member.hydrateFromStorage();

    expect(held(oracle)).toEqual([keptOne]);
  });

  it('goes on to the next entry where a discard is refused, and leaves the refused one held', async () => {
    let refusing = false;
    const { oracle } = makeEngine({
      // The local-write gate refuses the first write it is asked about once it is armed.
      validateLocalWrite: () => {
        if (!refusing) return null;
        refusing = false;
        return 'refused for this case';
      },
    });
    const now = 1_800_000_000_000;
    const refusedOne = renamed('req-export', 'Export', now - 3 * NOT_ACCEPTED_KEPT_MS);
    const pastOne = renamed('req-search', 'Search', now - 2 * NOT_ACCEPTED_KEPT_MS);
    await keep(oracle, refusedOne);
    await keep(oracle, pastOne);
    const keeper = createNotAcceptedKeeper(WORKSPACE, oracle, ctx, () => now);
    refusing = true;

    await keeper.hydrateFromStorage();

    expect(held(oracle)).toEqual([refusedOne]);
  });

  it('is not done while a discard is still on its way into the log', async () => {
    const log = new SteppedLog();
    const { oracle } = makeEngine({ log });
    const now = 1_800_000_000_000;
    await keep(oracle, renamed('req-search', 'Search', now - 2 * NOT_ACCEPTED_KEPT_MS));
    const keeper = createNotAcceptedKeeper(WORKSPACE, oracle, ctx, () => now);
    const append = latch();
    log.appendHeld = append.opened;
    let done = false;

    const pass = keeper.hydrateFromStorage().then(() => {
      done = true;
    });
    await turn();
    expect(done).toBe(false);

    append.open();
    await pass;
    expect(held(oracle)).toEqual([]);
  });
});
