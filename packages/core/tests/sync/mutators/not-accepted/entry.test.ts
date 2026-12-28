import { describe, expect, it } from 'vitest';
import {
  type MutationBody,
  type MutationEnvelope,
  notAcceptedEntryWritesItem,
  REQUEST_COLLECTION_ENTITY_TYPE,
  REQUEST_ENTITY_TYPE,
  REQUEST_FOLDER_CHILDREN_PATH,
  REQUEST_FOLDER_ENTITY_TYPE,
  REQUEST_FOLDER_ITEMS_PATH,
} from '../../../../src/sync';

const JOHN = '0190a000-0000-7000-8000-00000000000a';
const LOGIN = 'req-login';
const COLLECTION = 'col00001';

let hlcMs = 1_000;

/** A write John Doe made on this host, as its log held it. */
const write = (body: MutationBody): MutationEnvelope => ({
  mutationId: `m-${hlcMs}`,
  hlc: { physicalMs: hlcMs++, logical: 0, nodeId: 'node-john' },
  origin: { surfaceId: 'workbench', deviceId: 'device-john', userId: JOHN },
  workspaceId: 'ws-1',
  orgId: 'org-test',
  mutatorVersion: 1,
  body,
});

const renamed = (): MutationEnvelope =>
  write({ kind: 'setField', type: REQUEST_ENTITY_TYPE, id: LOGIN, path: 'name', value: 'Sign in' });
const moved = (): MutationEnvelope =>
  write({
    kind: 'moveBefore',
    type: REQUEST_COLLECTION_ENTITY_TYPE,
    id: COLLECTION,
    path: REQUEST_FOLDER_ITEMS_PATH,
    itemId: LOGIN,
    orderKey: 'g',
  });

describe('notAcceptedEntryWritesItem', () => {
  const login = { itemType: REQUEST_ENTITY_TYPE, itemId: LOGIN };

  it('is true where one of the writes is of the item itself', () => {
    expect(notAcceptedEntryWritesItem({ ...login, writes: [renamed()] })).toBe(true);
    expect(notAcceptedEntryWritesItem({ ...login, writes: [moved(), renamed()] })).toBe(true);
  });

  it("is false where every write is of its parent's order", () => {
    expect(notAcceptedEntryWritesItem({ ...login, writes: [moved()] })).toBe(false);
  });

  it('is false where a write names its id under another kind', () => {
    const ofAnotherKind = write({
      kind: 'setField',
      type: REQUEST_COLLECTION_ENTITY_TYPE,
      id: LOGIN,
      path: 'name',
      value: 'Sign in',
    });

    expect(notAcceptedEntryWritesItem({ ...login, writes: [ofAnotherKind] })).toBe(false);
  });

  it('is false where a folder is only moved inside a folder', () => {
    const movedInItsFolder = write({
      kind: 'moveBefore',
      type: REQUEST_FOLDER_ENTITY_TYPE,
      id: 'fol00001',
      path: REQUEST_FOLDER_CHILDREN_PATH,
      itemId: 'fol00002',
      orderKey: 'g',
    });

    expect(
      notAcceptedEntryWritesItem({
        itemType: REQUEST_FOLDER_ENTITY_TYPE,
        itemId: 'fol00002',
        writes: [movedInItsFolder],
      }),
    ).toBe(false);
  });
});
