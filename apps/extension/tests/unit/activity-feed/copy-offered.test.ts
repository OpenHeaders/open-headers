/**
 * Which "Not accepted" entries are offered Copy. Pins:
 *   - an "Edited" and a "Created" entry of a kind with a version are;
 *   - a "Deleted" entry is not, and neither is one of an item only
 *     moved or one of a kind with no version.
 */

import * as sync from '@openheaders/core/sync';
import { notAcceptedCopyOffered } from '@openheaders/ui/workbench/components/panels/not-accepted/copy-offered';
import { describe, expect, it } from 'vitest';

const JOHN = '01900000-0000-7000-8000-0000000000e1';
const LOGIN = 'req00001';

let minted = 0;

/** A write John Doe made in the workbench of this host. */
function write(body: sync.MutationBody): sync.MutationEnvelope {
  minted += 1;
  return {
    mutationId: `m-${minted}`,
    hlc: { physicalMs: minted, logical: 0, nodeId: 'workbench-john' },
    origin: { surfaceId: 'workbench', deviceId: 'device-john', userId: JOHN },
    workspaceId: 'ws-1',
    orgId: 'org-test',
    mutatorVersion: 1,
    body,
  };
}

const placed = (): sync.MutationEnvelope =>
  write({
    kind: 'addToSet',
    type: sync.REQUEST_COLLECTION_ENTITY_TYPE,
    id: 'col00001',
    path: sync.REQUEST_FOLDER_ITEMS_PATH,
    itemId: LOGIN,
    item: { uid: LOGIN, type: sync.REQUEST_ENTITY_TYPE },
  });
const entry = (itemType: string, writes: sync.MutationEnvelope[]) => ({ itemType, itemId: LOGIN, writes });

describe('Copy, by the entry', () => {
  it('is offered on an Edited entry and on a Created one with its slot', () => {
    const renamed = write({
      kind: 'setField',
      type: sync.REQUEST_ENTITY_TYPE,
      id: LOGIN,
      path: 'name',
      value: 'Sign in',
    });
    const made = write({ kind: 'create', type: sync.REQUEST_ENTITY_TYPE, id: LOGIN, payload: { name: 'Sign in' } });

    expect(notAcceptedCopyOffered(entry(sync.REQUEST_ENTITY_TYPE, [renamed]))).toBe(true);
    expect(notAcceptedCopyOffered(entry(sync.REQUEST_ENTITY_TYPE, [made, placed()]))).toBe(true);
  });

  it('is not offered on a Deleted entry', () => {
    const deleted = write({ kind: 'delete', type: sync.REQUEST_ENTITY_TYPE, id: LOGIN });

    expect(notAcceptedCopyOffered(entry(sync.REQUEST_ENTITY_TYPE, [deleted]))).toBe(false);
  });

  it('is not offered on an entry of an item only moved', () => {
    const moved = write({
      kind: 'moveBefore',
      type: sync.REQUEST_COLLECTION_ENTITY_TYPE,
      id: 'col00001',
      path: sync.REQUEST_FOLDER_ITEMS_PATH,
      itemId: LOGIN,
      orderKey: 'g',
    });

    expect(notAcceptedCopyOffered(entry(sync.REQUEST_ENTITY_TYPE, [moved]))).toBe(false);
  });

  it('is not offered on an entry of a kind with no version', () => {
    const edited = write({ kind: 'setField', type: sync.VAULT_ENTITY_TYPE, id: LOGIN, path: 'name', value: 'Keys' });

    expect(notAcceptedCopyOffered(entry(sync.VAULT_ENTITY_TYPE, [edited]))).toBe(false);
  });
});
