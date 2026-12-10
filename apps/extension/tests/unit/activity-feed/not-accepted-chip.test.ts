/**
 * The one word a "Not accepted" row says of its item's refused writes.
 * We verify:
 *   - writes that set, unset, add, take or move read as edited
 *   - a create among them reads as created, whatever was edited after
 *   - a delete as the last of them reads as deleted, a create before it
 *     included
 *   - a create after a delete reads as created: the item was made again
 */

import type { MutationBody } from '@openheaders/core/sync';
import { REQUEST_ENTITY_TYPE } from '@openheaders/core/sync';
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

const chipOf = (...bodies: MutationBody[]) => notAcceptedChipKind(bodies.map((body) => ({ body })));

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
});
