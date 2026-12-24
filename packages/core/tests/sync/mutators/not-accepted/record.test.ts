import { describe, expect, it } from 'vitest';
import {
  discardNotAccepted,
  type EntitySchemaRegistry,
  InMemoryDocumentStore,
  isNotAcceptedEntry,
  isNotAcceptedEntryKept,
  keepNotAccepted,
  type MutationBody,
  type MutationEnvelope,
  type MutatorContext,
  type MutatorIntent,
  NOT_ACCEPTED_ENTITY_TYPE,
  NOT_ACCEPTED_ENTRIES_PATH,
  NOT_ACCEPTED_ID,
  NOT_ACCEPTED_KEPT_MS,
  NOT_ACCEPTED_MUTATOR_VERSION,
  type NotAcceptedEntry,
  notAcceptedEntriesOf,
  notAcceptedEntriesShown,
  notAcceptedEntryKey,
  PRE_BOOTSTRAP_ORG_ID,
  REQUEST_ENTITY_TYPE,
  RULE_ENTITY_TYPE,
} from '../../../../src/sync';
import { deriveSideEffectsForEnvelope } from '../../../../src/sync/mutators/derive-side-effects';

let hlcMs = 1_000;
const nextHlcMs = (): number => {
  hlcMs += 1_000;
  return hlcMs;
};
const ctx = (): MutatorContext => ({
  workspaceId: 'ws-1',
  orgId: 'org-test',
  hlc: { physicalMs: nextHlcMs(), logical: 0, nodeId: 'node-host' },
  surfaceId: 'host',
  deviceId: 'device-host',
});

const JOHN = '0190a000-0000-7000-8000-00000000000a';
const LOGIN = 'req-login';
const SEARCH = 'req-search';
const REFUSED_AT = 1_800_000_000_000;

/** A write John Doe made on this host, as its log held it. */
const write = (mutationId: string, body: MutationBody): MutationEnvelope => ({
  mutationId,
  hlc: { physicalMs: nextHlcMs(), logical: 0, nodeId: 'node-john' },
  origin: { surfaceId: 'workbench', deviceId: 'device-john', userId: JOHN },
  workspaceId: 'ws-1',
  orgId: 'org-test',
  mutatorVersion: 1,
  body,
});

const renamed = (id: string, name: string, refusedAt = REFUSED_AT): NotAcceptedEntry => ({
  itemType: REQUEST_ENTITY_TYPE,
  itemId: id,
  name,
  writes: [write(`m-${id}-${name}`, { kind: 'setField', type: REQUEST_ENTITY_TYPE, id, path: 'name', value: name })],
  refusedAt,
  act: 'request:update',
});

/** The kind as the engine registers a singleton: there before any create. */
const AS_A_SINGLETON: EntitySchemaRegistry = new Map([
  [NOT_ACCEPTED_ENTITY_TYPE, { setPaths: [NOT_ACCEPTED_ENTRIES_PATH], observableWithoutCreate: true }],
]);

function held(store: InMemoryDocumentStore): NotAcceptedEntry[] {
  return notAcceptedEntriesOf(
    store.liveOrderedSetItems(NOT_ACCEPTED_ENTITY_TYPE, NOT_ACCEPTED_ID, NOT_ACCEPTED_ENTRIES_PATH),
  );
}

function apply(store: InMemoryDocumentStore, intent: MutatorIntent): void {
  for (const envelope of intent.batch.mutations) store.apply(envelope);
}

describe('keepNotAccepted', () => {
  it("emits one addToSet on the singleton keyed by the item's kind and id, with no order key and no side effect", () => {
    const entry = renamed(LOGIN, 'Log in');
    const intent = keepNotAccepted(ctx(), { entry });
    expect(intent.batch.mutations).toHaveLength(1);
    const envelope = intent.batch.mutations[0];
    expect(envelope.mutatorVersion).toBe(NOT_ACCEPTED_MUTATOR_VERSION);
    expect(envelope.body).toEqual({
      kind: 'addToSet',
      type: NOT_ACCEPTED_ENTITY_TYPE,
      id: NOT_ACCEPTED_ID,
      path: NOT_ACCEPTED_ENTRIES_PATH,
      itemId: `${REQUEST_ENTITY_TYPE}:${LOGIN}`,
      item: entry,
    });
    expect(intent.sideEffects).toEqual([]);
    expect(deriveSideEffectsForEnvelope(envelope)).toEqual([]);
  });
});

describe('discardNotAccepted', () => {
  it("emits one removeFromSet on the member the item's kind and id name, with no side effect", () => {
    const intent = discardNotAccepted(ctx(), { itemType: REQUEST_ENTITY_TYPE, itemId: LOGIN });
    expect(intent.batch.mutations).toHaveLength(1);
    const envelope = intent.batch.mutations[0];
    expect(envelope.mutatorVersion).toBe(NOT_ACCEPTED_MUTATOR_VERSION);
    expect(envelope.body).toEqual({
      kind: 'removeFromSet',
      type: NOT_ACCEPTED_ENTITY_TYPE,
      id: NOT_ACCEPTED_ID,
      path: NOT_ACCEPTED_ENTRIES_PATH,
      itemId: notAcceptedEntryKey({ itemType: REQUEST_ENTITY_TYPE, itemId: LOGIN }),
    });
    expect(intent.sideEffects).toEqual([]);
    expect(deriveSideEffectsForEnvelope(envelope)).toEqual([]);
  });
});

describe('a write of the record', () => {
  it("carries its context's org, or the one that stands in where the context names none, and gives its batch the id the context names", () => {
    const entry = renamed(LOGIN, 'Log in');
    const { orgId: _orgId, ...namingNoOrg } = ctx();

    const kept = keepNotAccepted({ ...ctx(), batchId: 'batch-1' }, { entry });
    expect(kept.batch.batchId).toBe('batch-1');
    expect(kept.batch.mutations[0].orgId).toBe('org-test');

    const discarded = discardNotAccepted(namingNoOrg, entry);
    expect(discarded.batch.mutations[0].orgId).toBe(PRE_BOOTSTRAP_ORG_ID);
  });
});

describe('the record, written an entry at a time', () => {
  it('is read back with no create ever written, where the kind is a singleton', () => {
    const store = new InMemoryDocumentStore(AS_A_SINGLETON);
    expect(held(store)).toEqual([]);
    const entry = renamed(LOGIN, 'Log in');
    apply(store, keepNotAccepted(ctx(), { entry }));
    expect(held(store)).toEqual([entry]);
  });

  it('holds one entry an item: a later keep of the item replaces its entry', () => {
    const store = new InMemoryDocumentStore(AS_A_SINGLETON);
    const first = renamed(LOGIN, 'Log in');
    apply(store, keepNotAccepted(ctx(), { entry: first }));
    const second: NotAcceptedEntry = {
      ...first,
      name: 'Sign in',
      writes: [...first.writes, ...renamed(LOGIN, 'Sign in').writes],
      refusedAt: REFUSED_AT + 60_000,
    };
    apply(store, keepNotAccepted(ctx(), { entry: second }));
    expect(held(store)).toEqual([second]);
  });

  it('holds two items of two kinds under one id as two entries', () => {
    const store = new InMemoryDocumentStore(AS_A_SINGLETON);
    const request = renamed('shared-id', 'Log in');
    const rule: NotAcceptedEntry = { ...request, itemType: RULE_ENTITY_TYPE, name: 'Add a header' };
    apply(store, keepNotAccepted(ctx(), { entry: request }));
    apply(store, keepNotAccepted(ctx(), { entry: rule }));
    expect(held(store)).toHaveLength(2);
    expect(held(store)).toEqual(expect.arrayContaining([request, rule]));
  });

  it('takes the discarded entry out and leaves the others', () => {
    const store = new InMemoryDocumentStore(AS_A_SINGLETON);
    const login = renamed(LOGIN, 'Log in');
    const search = renamed(SEARCH, 'Search');
    apply(store, keepNotAccepted(ctx(), { entry: login }));
    apply(store, keepNotAccepted(ctx(), { entry: search }));
    apply(store, discardNotAccepted(ctx(), login));
    expect(held(store)).toEqual([search]);
  });

  it('holds an item again where it is refused after its entry was discarded', () => {
    const store = new InMemoryDocumentStore(AS_A_SINGLETON);
    apply(store, keepNotAccepted(ctx(), { entry: renamed(LOGIN, 'Log in') }));
    apply(store, discardNotAccepted(ctx(), { itemType: REQUEST_ENTITY_TYPE, itemId: LOGIN }));
    expect(held(store)).toEqual([]);
    const again = renamed(LOGIN, 'Sign in', REFUSED_AT + 60_000);
    apply(store, keepNotAccepted(ctx(), { entry: again }));
    expect(held(store)).toEqual([again]);
  });

  it('leaves out a member that is not an entry', () => {
    const store = new InMemoryDocumentStore(AS_A_SINGLETON);
    const login = renamed(LOGIN, 'Log in');
    apply(store, keepNotAccepted(ctx(), { entry: login }));
    apply(store, keepNotAccepted(ctx(), { entry: { ...renamed(SEARCH, 'Search'), writes: [] } }));
    expect(held(store)).toEqual([login]);
  });
});

describe('an entry', () => {
  it('reads with a name and an act, and with neither', () => {
    const entry = renamed(LOGIN, 'Log in');
    expect(isNotAcceptedEntry(entry)).toBe(true);
    expect(
      isNotAcceptedEntry({
        itemType: entry.itemType,
        itemId: entry.itemId,
        writes: entry.writes,
        refusedAt: entry.refusedAt,
      }),
    ).toBe(true);
  });

  it('is not one with no item, no write, a write with no stamp or a time that is no whole number', () => {
    const entry = renamed(LOGIN, 'Log in');
    const { hlc: _hlc, ...unstamped } = entry.writes[0];
    expect(isNotAcceptedEntry({ ...entry, itemType: '' })).toBe(false);
    expect(isNotAcceptedEntry({ ...entry, itemId: '' })).toBe(false);
    expect(isNotAcceptedEntry({ ...entry, writes: [] })).toBe(false);
    expect(isNotAcceptedEntry({ ...entry, writes: [unstamped] })).toBe(false);
    expect(isNotAcceptedEntry({ ...entry, refusedAt: 1.5 })).toBe(false);
    expect(isNotAcceptedEntry(null)).toBe(false);
  });

  it('is not one with a name or an act that is no text, or a time before zero', () => {
    const entry = renamed(LOGIN, 'Log in');
    expect(isNotAcceptedEntry({ ...entry, name: 7 })).toBe(false);
    expect(isNotAcceptedEntry({ ...entry, act: 7 })).toBe(false);
    expect(isNotAcceptedEntry({ ...entry, refusedAt: -1 })).toBe(false);
  });

  it('reads with the mark of a kept copy, and is not one where the mark says anything but yes', () => {
    const entry = renamed(LOGIN, 'Log in');
    expect(isNotAcceptedEntry({ ...entry, keptAsCopy: true })).toBe(true);
    expect(isNotAcceptedEntry({ ...entry, keptAsCopy: false })).toBe(false);
    expect(isNotAcceptedEntry({ ...entry, keptAsCopy: 'yes' })).toBe(false);
  });

  it('is keyed by the kind and the id of its item', () => {
    expect(notAcceptedEntryKey(renamed(LOGIN, 'Log in'))).toBe(`${REQUEST_ENTITY_TYPE}:${LOGIN}`);
  });
});

describe('how long an entry is kept', () => {
  it('is 30 days from its latest refusal', () => {
    expect(NOT_ACCEPTED_KEPT_MS).toBe(30 * 24 * 60 * 60 * 1000);
    const entry = renamed(LOGIN, 'Log in');
    expect(isNotAcceptedEntryKept(entry, REFUSED_AT)).toBe(true);
    expect(isNotAcceptedEntryKept(entry, REFUSED_AT + NOT_ACCEPTED_KEPT_MS - 1)).toBe(true);
    expect(isNotAcceptedEntryKept(entry, REFUSED_AT + NOT_ACCEPTED_KEPT_MS)).toBe(false);
  });

  it('shows the entries still kept, the latest refusal first, and leaves the list it read as it was', () => {
    const now = REFUSED_AT + NOT_ACCEPTED_KEPT_MS;
    const past = renamed('req-past', 'Past its time', REFUSED_AT);
    const older = renamed(LOGIN, 'Log in', REFUSED_AT + 1_000);
    const latest = renamed(SEARCH, 'Search', REFUSED_AT + 2_000);
    const entries = [past, older, latest];
    expect(notAcceptedEntriesShown(entries, now)).toEqual([latest, older]);
    expect(entries).toEqual([past, older, latest]);
  });
});

describe("the record's names", () => {
  it("are the ones a host's log already holds: the kind, the record's id and the set of its entries", () => {
    expect(NOT_ACCEPTED_ENTITY_TYPE).toBe('not-accepted');
    expect(NOT_ACCEPTED_ID).toBe('not-accepted');
    expect(NOT_ACCEPTED_ENTRIES_PATH).toBe('entries');
  });
});
