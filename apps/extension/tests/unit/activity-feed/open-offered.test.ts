/**
 * Which "Not accepted" entries are offered Open. Pins:
 *   - an "Edited" entry of every kind whose editor holds a draft is;
 *   - a rule folder's and a template folder's is not, and neither is a
 *     "Created" entry, a "Deleted" entry, one of an item only moved or
 *     one of a kind with no version;
 *   - every kind offered Open has a route in Activity's router, so a
 *     press always has a tab to open.
 */

import { isNotAcceptedVersionKind, type NotAcceptedVersionKind } from '@openheaders/core/protocol';
import * as sync from '@openheaders/core/sync';
import { editorHoldsDraftOf } from '@openheaders/ui/shared/editor-shell/handed-draft-kinds';
import {
  type ActivityViewRoutes,
  isViewableEntityType,
  viewActivityEntity,
} from '@openheaders/ui/workbench/components/panels/activity-view-router';
import { notAcceptedOpenOffered } from '@openheaders/ui/workbench/components/panels/not-accepted/open-offered';
import { describe, expect, it, vi } from 'vitest';

const JOHN = '01900000-0000-7000-8000-0000000000e1';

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

const edited = (itemType: string) => ({
  itemType,
  itemId: 'item-1',
  writes: [write({ kind: 'setField', type: itemType, id: 'item-1', path: 'name', value: 'Sign in' })],
});
const created = (itemType: string) => ({
  itemType,
  itemId: 'item-1',
  writes: [write({ kind: 'create', type: itemType, id: 'item-1', payload: { name: 'Sign in' } })],
});
const deleted = (itemType: string) => ({
  itemType,
  itemId: 'item-1',
  writes: [
    write({ kind: 'setField', type: itemType, id: 'item-1', path: 'name', value: 'Sign in' }),
    write({ kind: 'delete', type: itemType, id: 'item-1' }),
  ],
});

/** An item whose place in its parent's order a person changed, and nothing of the item. */
const moved = (itemType: string) => ({
  itemType,
  itemId: 'item-1',
  writes: [
    write({
      kind: 'moveBefore',
      type: sync.REQUEST_COLLECTION_ENTITY_TYPE,
      id: 'col00001',
      path: sync.REQUEST_FOLDER_ITEMS_PATH,
      itemId: 'item-1',
      orderKey: 'g',
    }),
  ],
});

/** Every kind with a version, read from the sync module's own constants. */
function versionKinds(): NotAcceptedVersionKind[] {
  const kinds: NotAcceptedVersionKind[] = [];
  for (const [name, value] of Object.entries(sync)) {
    if (!name.endsWith('_ENTITY_TYPE') || typeof value !== 'string') continue;
    if (isNotAcceptedVersionKind(value)) kinds.push(value);
  }
  return kinds;
}

function everyRoute(): ActivityViewRoutes {
  return {
    openEditTab: vi.fn(),
    openEnvironmentEdit: vi.fn(),
    openSpecEdit: vi.fn(),
    openMockEdit: vi.fn(),
    openRequestEditTab: vi.fn(),
    openGrpcRequestEditTab: vi.fn(),
    openWebSocketRequestEditTab: vi.fn(),
    openMqttRequestEditTab: vi.fn(),
    openGraphqlRequestEditTab: vi.fn(),
    openTemplateEditTab: vi.fn(),
    openLiveVariableEdit: vi.fn(),
    openLiveWorkflowEdit: vi.fn(),
    openVault: vi.fn(),
    openWorkspaceVariables: vi.fn(),
    openCollectionOverview: vi.fn(),
    openRequestCollectionOverview: vi.fn(),
    openTemplateCollectionOverview: vi.fn(),
    openFolderOverview: vi.fn(),
    openRequestFolderOverview: vi.fn(),
    openTemplateFolderOverview: vi.fn(),
  };
}

describe('Open, by the entry', () => {
  const kinds = versionKinds();
  const holding = kinds.filter((kind) => editorHoldsDraftOf(kind));

  it('reads seventeen kinds whose editor holds a draft, of nineteen with a version', () => {
    expect(kinds).toHaveLength(19);
    expect(holding).toHaveLength(17);
  });

  it('is offered on an Edited entry of every kind whose editor holds a draft', () => {
    expect(holding.filter((kind) => !notAcceptedOpenOffered(edited(kind)))).toEqual([]);
  });

  it("is not offered on a rule folder's or a template folder's Edited entry", () => {
    expect(notAcceptedOpenOffered(edited(sync.FOLDER_ENTITY_TYPE))).toBe(false);
    expect(notAcceptedOpenOffered(edited(sync.TEMPLATE_FOLDER_ENTITY_TYPE))).toBe(false);
  });

  it('is not offered on a Created or a Deleted entry of any kind', () => {
    expect(kinds.filter((kind) => notAcceptedOpenOffered(created(kind)))).toEqual([]);
    expect(kinds.filter((kind) => notAcceptedOpenOffered(deleted(kind)))).toEqual([]);
  });

  it('is not offered on an entry of an item only moved, of any kind', () => {
    expect(kinds.filter((kind) => notAcceptedOpenOffered(moved(kind)))).toEqual([]);
  });

  it('is not offered on an entry of a kind with no version', () => {
    expect(notAcceptedOpenOffered(edited(sync.VAULT_ENTITY_TYPE))).toBe(false);
    expect(notAcceptedOpenOffered(edited('a-kind-nobody-knows'))).toBe(false);
  });

  it("has a route in Activity's router for every kind it is offered on", () => {
    expect(holding.filter((kind) => !isViewableEntityType(kind))).toEqual([]);
    expect(holding.filter((kind) => !viewActivityEntity(kind, 'item-1', everyRoute()))).toEqual([]);
  });
});
