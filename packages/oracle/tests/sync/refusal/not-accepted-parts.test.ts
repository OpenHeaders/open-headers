/**
 * What an undo is about to take, cut into the entries a "Not accepted"
 * record keeps: an item a part in a workspace's scope, a workspace a
 * part in the workspace list.
 */

import {
  ENVIRONMENT_ENTITY_TYPE,
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  EXTENSION_WORKSPACE_ID,
  EXTENSION_WORKSPACES_SET_PATH,
  type MaterializedEntity,
  type MutationBody,
  type MutationEnvelope,
  WORKSPACE_VARIABLES_ENTITY_TYPE,
} from '@openheaders/core/sync';
import { describe, expect, it } from 'vitest';
import { refusedParts } from '../../../src/sync/refusal/not-accepted/parts';

const WS = 'ws-1';
const JOHN = '0190a000-0000-7000-8000-00000000000a';

let clock = 1_000;

/** A write John Doe made on this host, as its log held it. */
const write = (mutationId: string, workspaceId: string, body: MutationBody): MutationEnvelope => ({
  mutationId,
  hlc: { physicalMs: clock++, logical: 0, nodeId: 'node-john' },
  origin: { surfaceId: 'workbench', deviceId: 'device-john', userId: JOHN },
  workspaceId,
  orgId: 'org-test',
  mutatorVersion: 1,
  body,
});

const asRead = (type: string, id: string, data: unknown): MaterializedEntity => ({ type, id, data, fieldOrigins: {} });

describe("the parts of a workspace's scope", () => {
  const renamed = (mutationId: string, id: string, name: string): MutationEnvelope =>
    write(mutationId, WS, { kind: 'setField', type: ENVIRONMENT_ENTITY_TYPE, id, path: 'name', value: name });

  it('is one part an item, each with its own writes in order and its name as left', () => {
    const first = renamed('m-1', 'env00002', 'Live');
    const second = renamed('m-2', 'env00001', 'Test');
    const third = renamed('m-3', 'env00002', 'Prod');

    const parts = refusedParts(WS, {
      writes: [first, second, third],
      items: [
        {
          type: ENVIRONMENT_ENTITY_TYPE,
          id: 'env00002',
          asLeft: asRead(ENVIRONMENT_ENTITY_TYPE, 'env00002', { name: 'Prod' }),
        },
        {
          type: ENVIRONMENT_ENTITY_TYPE,
          id: 'env00001',
          asLeft: asRead(ENVIRONMENT_ENTITY_TYPE, 'env00001', { name: 'Test' }),
        },
      ],
    });

    expect(parts).toEqual([
      { workspaceId: WS, itemType: ENVIRONMENT_ENTITY_TYPE, itemId: 'env00002', name: 'Prod', writes: [first, third] },
      { workspaceId: WS, itemType: ENVIRONMENT_ENTITY_TYPE, itemId: 'env00001', name: 'Test', writes: [second] },
    ]);
  });

  it('has no name where the item did not read, and none where its data holds none', () => {
    const deleted = write('m-1', WS, { kind: 'delete', type: ENVIRONMENT_ENTITY_TYPE, id: 'env00001' });
    const variable = write('m-2', WS, {
      kind: 'setField',
      type: WORKSPACE_VARIABLES_ENTITY_TYPE,
      id: 'workspace-variables',
      path: 'note',
      value: 'kept',
    });

    const parts = refusedParts(WS, {
      writes: [deleted, variable],
      items: [
        { type: ENVIRONMENT_ENTITY_TYPE, id: 'env00001', asLeft: null },
        {
          type: WORKSPACE_VARIABLES_ENTITY_TYPE,
          id: 'workspace-variables',
          asLeft: asRead(WORKSPACE_VARIABLES_ENTITY_TYPE, 'workspace-variables', { note: 'kept' }),
        },
      ],
    });

    expect(parts).toEqual([
      { workspaceId: WS, itemType: ENVIRONMENT_ENTITY_TYPE, itemId: 'env00001', writes: [deleted] },
      {
        workspaceId: WS,
        itemType: WORKSPACE_VARIABLES_ENTITY_TYPE,
        itemId: 'workspace-variables',
        writes: [variable],
      },
    ]);
  });
});

describe('the parts of the workspace list', () => {
  const GLOBAL = EXTENSION_WORKSPACE_GLOBAL_SCOPE;
  const slot = (id: string, name: string) => ({ id, kind: 'team', name, orgId: 'org-test' });
  const set = (mutationId: string, id: string, name: string): MutationEnvelope =>
    write(mutationId, GLOBAL, {
      kind: 'addToSet',
      type: EXTENSION_WORKSPACE_ENTITY_TYPE,
      id: EXTENSION_WORKSPACE_ID,
      path: EXTENSION_WORKSPACES_SET_PATH,
      itemId: id,
      item: slot(id, name),
      orderKey: 'm',
    });
  const moved = (mutationId: string, id: string): MutationEnvelope =>
    write(mutationId, GLOBAL, {
      kind: 'moveBefore',
      type: EXTENSION_WORKSPACE_ENTITY_TYPE,
      id: EXTENSION_WORKSPACE_ID,
      path: EXTENSION_WORKSPACES_SET_PATH,
      itemId: id,
      orderKey: 'g',
    });
  const listAsLeft = (...slots: Array<ReturnType<typeof slot>>) => ({
    type: EXTENSION_WORKSPACE_ENTITY_TYPE,
    id: EXTENSION_WORKSPACE_ID,
    asLeft: asRead(EXTENSION_WORKSPACE_ENTITY_TYPE, EXTENSION_WORKSPACE_ID, { [EXTENSION_WORKSPACES_SET_PATH]: slots }),
  });

  it('is one part a workspace named, kept in that workspace, with its name from its slot as left', () => {
    const renameTeam = set('m-1', 'ws-team', 'Renamed');
    const moveDocs = moved('m-2', 'ws-docs');
    const flipTeam = set('m-3', 'ws-team', 'Renamed');

    const parts = refusedParts(GLOBAL, {
      writes: [renameTeam, moveDocs, flipTeam],
      items: [listAsLeft(slot('ws-team', 'Renamed'), slot('ws-docs', 'Docs'))],
    });

    expect(parts).toEqual([
      {
        workspaceId: 'ws-team',
        itemType: EXTENSION_WORKSPACE_ENTITY_TYPE,
        itemId: 'ws-team',
        name: 'Renamed',
        writes: [renameTeam, flipTeam],
      },
      {
        workspaceId: 'ws-docs',
        itemType: EXTENSION_WORKSPACE_ENTITY_TYPE,
        itemId: 'ws-docs',
        name: 'Docs',
        writes: [moveDocs],
      },
    ]);
  });

  it('has no name where the list as left holds no slot of the workspace', () => {
    const moveDocs = moved('m-1', 'ws-docs');

    const parts = refusedParts(GLOBAL, { writes: [moveDocs], items: [listAsLeft(slot('ws-team', 'Team'))] });

    expect(parts).toEqual([
      { workspaceId: 'ws-docs', itemType: EXTENSION_WORKSPACE_ENTITY_TYPE, itemId: 'ws-docs', writes: [moveDocs] },
    ]);
  });

  it('cuts a removal to the workspace it took off the list, with no name to read', () => {
    const removeTeam = write('m-1', GLOBAL, {
      kind: 'removeFromSet',
      type: EXTENSION_WORKSPACE_ENTITY_TYPE,
      id: EXTENSION_WORKSPACE_ID,
      path: EXTENSION_WORKSPACES_SET_PATH,
      itemId: 'ws-team',
    });

    const parts = refusedParts(GLOBAL, { writes: [removeTeam], items: [listAsLeft(slot('ws-docs', 'Docs'))] });

    expect(parts).toEqual([
      { workspaceId: 'ws-team', itemType: EXTENSION_WORKSPACE_ENTITY_TYPE, itemId: 'ws-team', writes: [removeTeam] },
    ]);
  });

  it('throws where a write of the list names no workspace', () => {
    const stray = write('m-stray', GLOBAL, {
      kind: 'setField',
      type: EXTENSION_WORKSPACE_ENTITY_TYPE,
      id: EXTENSION_WORKSPACE_ID,
      path: 'activeId',
      value: 'ws-team',
    });

    expect(() => refusedParts(GLOBAL, { writes: [stray], items: [listAsLeft()] })).toThrow(
      'write m-stray of the workspace list names no workspace',
    );
  });
});
