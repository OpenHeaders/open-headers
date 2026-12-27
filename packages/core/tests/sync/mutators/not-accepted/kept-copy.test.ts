import { describe, expect, it } from 'vitest';
import {
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_ID,
  EXTENSION_WORKSPACES_SET_PATH,
  type MutationBody,
  type MutationEnvelope,
  type NotAcceptedEntry,
  notAcceptedKeptCopyOf,
  REQUEST_ENTITY_TYPE,
  REQUEST_FOLDER_ENTITY_TYPE,
  REQUEST_FOLDER_ITEMS_PATH,
} from '../../../../src/sync';

const JOHN = '0190a000-0000-7000-8000-00000000000a';
const REFUSED = 'ws-payments';
const COPY = 'ws-payments-copy';

let made = 0;
/** A write John Doe made on this host, as its log held it. */
const write = (body: MutationBody): MutationEnvelope => ({
  mutationId: `m-refused-${made++}`,
  hlc: { physicalMs: 1_800_000_000_000 + made, logical: 0, nodeId: 'node-john' },
  origin: { surfaceId: 'workbench', deviceId: 'device-john', userId: JOHN },
  workspaceId: '__global__',
  orgId: 'org-team',
  mutatorVersion: 1,
  body,
});

const SLOT_ADDED: MutationBody = {
  kind: 'addToSet',
  type: EXTENSION_WORKSPACE_ENTITY_TYPE,
  id: EXTENSION_WORKSPACE_ID,
  path: EXTENSION_WORKSPACES_SET_PATH,
  itemId: REFUSED,
  item: { id: REFUSED, name: 'Payments API' },
};
const RENAME: MutationBody = {
  kind: 'setField',
  type: REQUEST_ENTITY_TYPE,
  id: 'req-login',
  path: 'name',
  value: 'Sign in',
};
const PLACED_IN_A_FOLDER: MutationBody = {
  kind: 'addToSet',
  type: REQUEST_FOLDER_ENTITY_TYPE,
  id: 'folder-auth',
  path: REQUEST_FOLDER_ITEMS_PATH,
  itemId: 'req-login',
  item: { id: 'req-login' },
};

const entryOf = (bodies: MutationBody[], keptAsCopy: boolean): NotAcceptedEntry => ({
  itemType: EXTENSION_WORKSPACE_ENTITY_TYPE,
  itemId: COPY,
  name: 'Payments API',
  writes: bodies.map(write),
  refusedAt: 1_800_000_000_000,
  ...(keptAsCopy ? { keptAsCopy: true } : {}),
});

describe('the workspace a kept copy was kept from', () => {
  it('is the refused workspace its writes of the list name, not the copy', () => {
    expect(notAcceptedKeptCopyOf(entryOf([SLOT_ADDED], true))).toBe(REFUSED);
  });

  it('is read past a write that names no workspace', () => {
    expect(notAcceptedKeptCopyOf(entryOf([RENAME, SLOT_ADDED], true))).toBe(REFUSED);
  });

  it('is read past a write to another list, whatever item that write names', () => {
    expect(notAcceptedKeptCopyOf(entryOf([PLACED_IN_A_FOLDER, SLOT_ADDED], true))).toBe(REFUSED);
  });

  it('is none for an entry that is not a kept copy, whatever its writes name', () => {
    expect(notAcceptedKeptCopyOf(entryOf([SLOT_ADDED], false))).toBeUndefined();
  });

  it('is none where a kept copy holds no write of the list', () => {
    expect(notAcceptedKeptCopyOf(entryOf([RENAME], true))).toBeUndefined();
  });
});
