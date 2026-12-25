import { describe, expect, it } from 'vitest';
import {
  applyNotAcceptedAgain,
  compareHlc,
  type EntitySchemaRegistry,
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_ID,
  EXTENSION_WORKSPACES_SET_PATH,
  freshNotAcceptedWrites,
  InMemoryDocumentStore,
  keepNotAccepted,
  type MutationBody,
  type MutationEnvelope,
  type MutatorContext,
  NOT_ACCEPTED_ENTITY_TYPE,
  NOT_ACCEPTED_ENTRIES_PATH,
  NOT_ACCEPTED_ID,
  NOT_ACCEPTED_MUTATOR_VERSION,
  type NotAcceptedEntry,
  notAcceptedEntriesOf,
  notAcceptedEntryAppliesAgain,
  notAcceptedEntryKey,
  notAcceptedWorkspaceRemoval,
  PRE_BOOTSTRAP_ORG_ID,
  REQUEST_ENTITY_TYPE,
} from '../../../../src/sync';
import { deriveSideEffectsForEnvelope } from '../../../../src/sync/mutators/derive-side-effects';

const JOHN = '0190a000-0000-7000-8000-00000000000a';
const LOGIN = 'req-login';
const REFUSED_AT = 1_800_000_000_000;
const PRESSED_AT = REFUSED_AT + 3_600_000;

/** The host's context at the press, an hour after the refusal. */
const atThePress = (): MutatorContext => ({
  workspaceId: 'ws-1',
  orgId: 'org-now',
  hlc: { physicalMs: PRESSED_AT, logical: 4, nodeId: 'node-host' },
  surfaceId: 'host',
  deviceId: 'device-host',
  userId: JOHN,
});

let made = 0;
/** A write John Doe made on this host before the refusal, as its log held it. */
const write = (body: MutationBody, mutatorVersion = 1): MutationEnvelope => ({
  mutationId: `m-refused-${made++}`,
  hlc: { physicalMs: REFUSED_AT - 60_000 + made, logical: 0, nodeId: 'node-john' },
  origin: { surfaceId: 'workbench', deviceId: 'device-john', userId: JOHN },
  workspaceId: 'ws-1',
  orgId: 'org-then',
  mutatorVersion,
  body,
});

const RENAME: MutationBody = { kind: 'setField', type: REQUEST_ENTITY_TYPE, id: LOGIN, path: 'name', value: 'Sign in' };
const NEW_URL: MutationBody = {
  kind: 'setField',
  type: REQUEST_ENTITY_TYPE,
  id: LOGIN,
  path: 'url',
  value: 'https://api.openheaders.io/sign-in',
};

const editedTwice = (): NotAcceptedEntry => ({
  itemType: REQUEST_ENTITY_TYPE,
  itemId: LOGIN,
  name: 'Sign in',
  writes: [write(RENAME, 7), write(NEW_URL, 7)],
  refusedAt: REFUSED_AT,
});

/** The record's kind as the engine registers a singleton: there before any create. */
const AS_THE_ENGINE_HOLDS_IT: EntitySchemaRegistry = new Map([
  [NOT_ACCEPTED_ENTITY_TYPE, { setPaths: [NOT_ACCEPTED_ENTRIES_PATH], observableWithoutCreate: true }],
]);

function held(store: InMemoryDocumentStore): NotAcceptedEntry[] {
  return notAcceptedEntriesOf(
    store.liveOrderedSetItems(NOT_ACCEPTED_ENTITY_TYPE, NOT_ACCEPTED_ID, NOT_ACCEPTED_ENTRIES_PATH),
  );
}

describe('applyNotAcceptedAgain', () => {
  it("emits the entry's writes in their order, then the entry's own discard, as one batch with no side effect", () => {
    const entry = editedTwice();
    const intent = applyNotAcceptedAgain(atThePress(), { entry });

    expect(intent.batch.mutations.map((envelope) => envelope.body)).toEqual([
      RENAME,
      NEW_URL,
      {
        kind: 'removeFromSet',
        type: NOT_ACCEPTED_ENTITY_TYPE,
        id: NOT_ACCEPTED_ID,
        path: NOT_ACCEPTED_ENTRIES_PATH,
        itemId: notAcceptedEntryKey(entry),
      },
    ]);
    expect(intent.sideEffects).toEqual([]);
    expect(deriveSideEffectsForEnvelope(intent.batch.mutations[2])).toEqual([]);
  });

  it('mints every write fresh: a new id, the time of the press, and the host as it is now', () => {
    const entry = editedTwice();
    const { mutations } = applyNotAcceptedAgain(atThePress(), { entry }).batch;

    const refusedIds = new Set(entry.writes.map((refused) => refused.mutationId));
    expect(new Set(mutations.map((envelope) => envelope.mutationId)).size).toBe(3);
    for (const envelope of mutations) {
      expect(refusedIds.has(envelope.mutationId)).toBe(false);
      expect(envelope.hlc.physicalMs).toBe(PRESSED_AT);
      expect(envelope.origin).toEqual({ surfaceId: 'host', deviceId: 'device-host', userId: JOHN });
      expect(envelope.workspaceId).toBe('ws-1');
      expect(envelope.orgId).toBe('org-now');
    }
    expect(compareHlc(mutations[0].hlc, atThePress().hlc)).toBe(0);
    expect(compareHlc(mutations[0].hlc, mutations[1].hlc)).toBeLessThan(0);
    expect(compareHlc(mutations[1].hlc, mutations[2].hlc)).toBeLessThan(0);
  });

  it("keeps each write's own mutator version, and gives the discard the record's", () => {
    const { mutations } = applyNotAcceptedAgain(atThePress(), { entry: editedTwice() }).batch;
    expect(mutations.map((envelope) => envelope.mutatorVersion)).toEqual([7, 7, NOT_ACCEPTED_MUTATOR_VERSION]);
  });

  it("mints an entry's writes alone as it mints them in the batch, and none of the discard", () => {
    const entry = editedTwice();
    const alone = freshNotAcceptedWrites(atThePress(), entry);
    const { mutations } = applyNotAcceptedAgain(atThePress(), { entry }).batch;

    expect(alone).toHaveLength(2);
    const withoutId = ({ mutationId: _minted, ...rest }: MutationEnvelope) => rest;
    expect(alone.map(withoutId)).toEqual(mutations.slice(0, 2).map(withoutId));
    const refusedIds = new Set(entry.writes.map((refused) => refused.mutationId));
    for (const envelope of alone) expect(refusedIds.has(envelope.mutationId)).toBe(false);
  });

  it('takes the batch id it is handed, and makes one where it is handed none', () => {
    const entry = editedTwice();
    expect(applyNotAcceptedAgain({ ...atThePress(), batchId: 'batch-press' }, { entry }).batch.batchId).toBe(
      'batch-press',
    );
    const first = applyNotAcceptedAgain(atThePress(), { entry }).batch.batchId;
    const second = applyNotAcceptedAgain(atThePress(), { entry }).batch.batchId;
    expect(first).not.toBe(second);
  });

  it('names the pre-bootstrap Org on every write where the context names none', () => {
    const { orgId: _named, ...withNoOrg } = atThePress();
    const { mutations } = applyNotAcceptedAgain(withNoOrg, { entry: editedTwice() }).batch;

    expect(mutations.map((envelope) => envelope.orgId)).toEqual([
      PRE_BOOTSTRAP_ORG_ID,
      PRE_BOOTSTRAP_ORG_ID,
      PRE_BOOTSTRAP_ORG_ID,
    ]);
  });

  it("puts the person's fields over the item and takes the entry out of the record", () => {
    const store = new InMemoryDocumentStore(AS_THE_ENGINE_HOLDS_IT);
    store.apply(
      write({
        kind: 'create',
        type: REQUEST_ENTITY_TYPE,
        id: LOGIN,
        payload: { name: 'Log in', url: 'https://api.openheaders.io/login' },
      }),
    );
    const entry = editedTwice();
    for (const envelope of keepNotAccepted({ ...atThePress(), hlc: entry.writes[1].hlc }, { entry }).batch.mutations) {
      store.apply(envelope);
    }
    expect(held(store)).toEqual([entry]);

    for (const envelope of applyNotAcceptedAgain(atThePress(), { entry }).batch.mutations) store.apply(envelope);

    expect(store.materializeOne(REQUEST_ENTITY_TYPE, LOGIN)?.data).toMatchObject({
      name: 'Sign in',
      url: 'https://api.openheaders.io/sign-in',
    });
    expect(held(store)).toEqual([]);
  });
});

const BILLING = 'ws-billing';
const WORKSPACE_RENAMED: MutationBody = {
  kind: 'addToSet',
  type: EXTENSION_WORKSPACE_ENTITY_TYPE,
  id: EXTENSION_WORKSPACE_ID,
  path: EXTENSION_WORKSPACES_SET_PATH,
  itemId: BILLING,
  item: { id: BILLING, name: 'Billing' },
};
const WORKSPACE_REMOVED: MutationBody = {
  kind: 'removeFromSet',
  type: EXTENSION_WORKSPACE_ENTITY_TYPE,
  id: EXTENSION_WORKSPACE_ID,
  path: EXTENSION_WORKSPACES_SET_PATH,
  itemId: BILLING,
};

const ofTheWorkspaceList = (...bodies: MutationBody[]): NotAcceptedEntry => ({
  itemType: EXTENSION_WORKSPACE_ENTITY_TYPE,
  itemId: BILLING,
  name: 'Billing',
  writes: bodies.map((body) => write(body)),
  refusedAt: REFUSED_AT,
});

describe('the workspace an entry applied again deletes', () => {
  it("is the one the entry's last write takes off the workspace list", () => {
    expect(notAcceptedWorkspaceRemoval(ofTheWorkspaceList(WORKSPACE_REMOVED))).toBe(BILLING);
    expect(notAcceptedWorkspaceRemoval(ofTheWorkspaceList(WORKSPACE_RENAMED, WORKSPACE_REMOVED))).toBe(BILLING);
  });

  it('is none where the last write removes no workspace, and for an entry with no write', () => {
    expect(notAcceptedWorkspaceRemoval(ofTheWorkspaceList(WORKSPACE_RENAMED))).toBeUndefined();
    expect(notAcceptedWorkspaceRemoval(ofTheWorkspaceList(WORKSPACE_REMOVED, WORKSPACE_RENAMED))).toBeUndefined();
    expect(notAcceptedWorkspaceRemoval(editedTwice())).toBeUndefined();
    expect(notAcceptedWorkspaceRemoval(ofTheWorkspaceList())).toBeUndefined();
  });
});

describe('an entry that is applied again', () => {
  it("is every entry but the workspace list's, of which a workspace's removal alone is", () => {
    expect(notAcceptedEntryAppliesAgain(editedTwice())).toBe(true);
    expect(notAcceptedEntryAppliesAgain(ofTheWorkspaceList(WORKSPACE_RENAMED))).toBe(false);
    expect(notAcceptedEntryAppliesAgain(ofTheWorkspaceList(WORKSPACE_REMOVED, WORKSPACE_RENAMED))).toBe(false);
    expect(notAcceptedEntryAppliesAgain(ofTheWorkspaceList(WORKSPACE_REMOVED))).toBe(true);
    expect(notAcceptedEntryAppliesAgain(ofTheWorkspaceList(WORKSPACE_RENAMED, WORKSPACE_REMOVED))).toBe(true);
  });
});
