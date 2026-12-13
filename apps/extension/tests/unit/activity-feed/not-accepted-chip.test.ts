/**
 * The one word a "Not accepted" row says of its item's refused writes.
 * We verify:
 *   - writes that set, unset, add, take or move read as edited
 *   - a create among them reads as created, whatever was edited after
 *   - a delete as the last of them reads as deleted, a create before it
 *     included
 *   - a create after a delete reads as created: the item was made again
 *   - a workspace taken off the list reads as deleted, a rename before
 *     it included; a rename of it alone reads as edited
 *   - the kept copy of a workspace whose create was refused reads as
 *     created: the list's add does not tell a create from a rename, so
 *     the entry's own mark does
 */

import type { MutationBody } from '@openheaders/core/sync';
import {
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_ID,
  EXTENSION_WORKSPACES_SET_PATH,
  REQUEST_ENTITY_TYPE,
} from '@openheaders/core/sync';
import { notAcceptedChipKind } from '@openheaders/ui/workbench/components/panels/not-accepted/not-accepted-chip';
import { describe, expect, it } from 'vitest';

const ID = 'req-login';
const item = { type: REQUEST_ENTITY_TYPE, id: ID };

const created: MutationBody = { kind: 'create', ...item, payload: { name: 'Log in' } };
const renamed: MutationBody = { kind: 'setField', ...item, path: 'name', value: 'Sign in' };
const cleared: MutationBody = { kind: 'unsetField', ...item, path: 'description' };
const headerAdded: MutationBody = {
  kind: 'addToSet',
  ...item,
  path: 'headers',
  itemId: 'h1',
  item: { name: 'X-Team' },
};
const headerTaken: MutationBody = { kind: 'removeFromSet', ...item, path: 'headers', itemId: 'h1' };
const headerMoved: MutationBody = { kind: 'moveBefore', ...item, path: 'headers', itemId: 'h1', orderKey: 'a0' };
const deleted: MutationBody = { kind: 'delete', ...item };

const inTheList = {
  type: EXTENSION_WORKSPACE_ENTITY_TYPE,
  id: EXTENSION_WORKSPACE_ID,
  path: EXTENSION_WORKSPACES_SET_PATH,
  itemId: 'ws-team',
};
const workspaceRenamed: MutationBody = { kind: 'addToSet', ...inTheList, item: { id: 'ws-team', name: 'Team' } };
const workspaceRemoved: MutationBody = { kind: 'removeFromSet', ...inTheList };

const writesOf = (bodies: MutationBody[]) => bodies.map((body) => ({ body }));
const chipOf = (...bodies: MutationBody[]) => notAcceptedChipKind({ writes: writesOf(bodies) });
const chipOfAKeptCopy = (...bodies: MutationBody[]) =>
  notAcceptedChipKind({ writes: writesOf(bodies), keptAsCopy: true });

describe('the chip of a "Not accepted" row', () => {
  it.each([
    ['a field set', [renamed]],
    ['a field unset', [cleared]],
    ['a member added', [headerAdded]],
    ['a member taken', [headerTaken]],
    ['a member moved', [headerMoved]],
    ['several of them', [renamed, headerAdded, headerMoved, cleared]],
  ])('reads %s as edited', (_what, bodies) => {
    expect(chipOf(...bodies)).toBe('edit-entity');
  });

  it('reads an item made and then edited as created', () => {
    expect(chipOf(created)).toBe('create-entity');
    expect(chipOf(created, renamed, headerAdded)).toBe('create-entity');
  });

  it('reads writes that end in a delete as deleted, the item made in them included', () => {
    expect(chipOf(deleted)).toBe('delete-entity');
    expect(chipOf(renamed, deleted)).toBe('delete-entity');
    expect(chipOf(created, renamed, deleted)).toBe('delete-entity');
  });

  it('reads an item deleted and then made again as created', () => {
    expect(chipOf(deleted, created)).toBe('create-entity');
  });

  it('reads a workspace taken off the list as deleted, and a rename of it alone as edited', () => {
    expect(chipOf(workspaceRemoved)).toBe('delete-entity');
    expect(chipOf(workspaceRenamed, workspaceRemoved)).toBe('delete-entity');
    expect(chipOf(workspaceRenamed)).toBe('edit-entity');
  });

  it('reads the kept copy of a workspace whose create was refused as created, a rename after it included', () => {
    expect(chipOfAKeptCopy(workspaceRenamed)).toBe('create-entity');
    expect(chipOfAKeptCopy(workspaceRenamed, workspaceRenamed)).toBe('create-entity');
  });
});
