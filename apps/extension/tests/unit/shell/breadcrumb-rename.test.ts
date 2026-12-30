/**
 * The breadcrumb's name — `breadcrumbRenameOffered`.
 *
 * Pins:
 *   - a new tab's name is the draft's own: editable for a read-only
 *     member too — and so is the name of a request no collection holds
 *     yet, under its own tab mode;
 *   - a saved thing's name is editable for who holds every act and plain
 *     text for a read-only member, on each of the thirteen kinds of
 *     saved tab;
 *   - a collection's or folder's tab follows its own tree, said by the
 *     tab's id: who may rename in the rules tree alone renames no
 *     request collection;
 *   - a tab with no name to edit has none for anyone.
 */

import {
  buildEmptyGraphqlRequest,
  buildEmptyGrpcRequest,
  buildEmptyMqttRequest,
  buildEmptyWebSocketRequest,
} from '@openheaders/core/utils';
import type { CollectionFamily } from '@openheaders/ui/shared/variables';
import { breadcrumbRenameOffered } from '@openheaders/ui/workbench/components/shell/breadcrumb-rename';
import { type ContainerKind, containerTabId } from '@openheaders/ui/workbench/hooks/tab-openers/container-tab';
import { editorOffersOf } from '@openheaders/ui/workbench/offers/editor-offers';
import type { TabMode, UnsavedRequest, WorkbenchTab } from '@openheaders/ui/workbench/types';
import { describe, expect, it } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS, aPersonWhoHolds } from '../../helpers/held-acts';

const OWNER = editorOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING).rename;
const READER = editorOffersOf(A_PERSON_WHO_ONLY_READS).rename;

const tab = (mode: TabMode): WorkbenchTab => ({ id: `tab-${mode}`, label: 'A name', ruleType: '', dirty: false, mode });

const containerTab = (family: CollectionFamily, kind: ContainerKind): WorkbenchTab => ({
  id: containerTabId(family, kind, 'abc12345'),
  label: 'A name',
  ruleType: '',
  dirty: false,
  mode: kind === 'collection' ? 'collection-overview' : 'folder-overview',
  entityId: 'abc12345',
});

const NEW_TABS: readonly TabMode[] = ['request-create', 'rule-create', 'live-workflow-create'];

const AT = { uid: 'req00001', name: 'A name', path: 'requests/draft/a-name-req00001' };

const UNSAVED_REQUESTS: readonly (readonly [TabMode, UnsavedRequest])[] = [
  ['grpc-edit', { kind: 'grpc', request: buildEmptyGrpcRequest(AT) }],
  ['websocket-edit', { kind: 'websocket', request: buildEmptyWebSocketRequest({ ...AT, flavor: 'raw' }) }],
  ['mqtt-edit', { kind: 'mqtt', request: buildEmptyMqttRequest(AT) }],
  ['graphql-edit', { kind: 'graphql', request: buildEmptyGraphqlRequest(AT) }],
];

const SAVED_TABS: readonly TabMode[] = [
  'edit',
  'collection-overview',
  'folder-overview',
  'env-edit',
  'spec-edit',
  'mock-edit',
  'request-edit',
  'grpc-edit',
  'websocket-edit',
  'mqtt-edit',
  'graphql-edit',
  'live-variable-edit',
  'live-workflow-edit',
];

const TABS_WITH_NO_NAME: readonly TabMode[] = [
  'settings',
  'template-edit',
  'rules-file',
  'vault',
  'live-variable-create',
];

describe('the breadcrumb’s name', () => {
  it.each(NEW_TABS)('is the draft’s own on a new tab (%s): editable for a read-only member', (mode) => {
    expect(breadcrumbRenameOffered(tab(mode), READER)).toBe(true);
  });

  it.each(UNSAVED_REQUESTS)(
    'is the tab’s own on a request no collection holds yet (%s): editable for a read-only member',
    (mode, unsavedRequest) => {
      expect(breadcrumbRenameOffered({ ...tab(mode), unsavedRequest }, READER)).toBe(true);
    },
  );

  it.each(SAVED_TABS)('of a saved thing (%s) is editable for who holds every act, plain text for a reader', (mode) => {
    expect(breadcrumbRenameOffered(tab(mode), OWNER)).toBe(true);
    expect(breadcrumbRenameOffered(tab(mode), READER)).toBe(false);
  });

  it('of a collection or folder follows its own tree, said by the tab’s id', () => {
    const rulesAlone = editorOffersOf(aPersonWhoHolds(['workspace:read', 'rule:update'])).rename;

    for (const kind of ['collection', 'folder'] as const) {
      expect(breadcrumbRenameOffered(containerTab('rule', kind), rulesAlone)).toBe(true);
      expect(breadcrumbRenameOffered(containerTab('request', kind), rulesAlone)).toBe(false);
      expect(breadcrumbRenameOffered(containerTab('template', kind), rulesAlone)).toBe(false);
      for (const family of ['rule', 'request', 'template'] as const) {
        expect(breadcrumbRenameOffered(containerTab(family, kind), OWNER)).toBe(true);
        expect(breadcrumbRenameOffered(containerTab(family, kind), READER)).toBe(false);
      }
    }
  });

  it.each(TABS_WITH_NO_NAME)('is not editable on a tab with no name to edit (%s)', (mode) => {
    expect(breadcrumbRenameOffered(tab(mode), OWNER)).toBe(false);
  });
});
