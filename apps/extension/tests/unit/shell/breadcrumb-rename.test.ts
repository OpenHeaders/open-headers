/**
 * The breadcrumb's name — `breadcrumbRenameOffered`.
 *
 * Pins:
 *   - a new tab's name is the draft's own: editable for a read-only
 *     member too;
 *   - a saved thing's name is editable for who holds every act and plain
 *     text for a read-only member, on each of the thirteen kinds of
 *     saved tab;
 *   - a collection's or folder's tab follows its own tree: who may
 *     rename in the rules tree alone renames no request collection;
 *   - a tab with no name to edit has none for anyone, and the tree is
 *     asked about for a collection's or folder's tab alone.
 */

import type { CollectionFamily } from '@openheaders/ui/shared/variables';
import { breadcrumbRenameOffered } from '@openheaders/ui/workbench/components/shell/breadcrumb-rename';
import { editorOffersOf } from '@openheaders/ui/workbench/offers/editor-offers';
import type { TabMode, WorkbenchTab } from '@openheaders/ui/workbench/types';
import { describe, expect, it, vi } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS, aPersonWhoHolds } from '../../helpers/held-acts';

const OWNER = editorOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING).rename;
const READER = editorOffersOf(A_PERSON_WHO_ONLY_READS).rename;

const tab = (mode: TabMode): WorkbenchTab => ({ id: `tab-${mode}`, label: 'A name', ruleType: '', dirty: false, mode });

const inTree = (family: CollectionFamily) => (): CollectionFamily => family;

const NEW_TABS: readonly TabMode[] = ['request-create', 'rule-create', 'live-workflow-create'];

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
    expect(breadcrumbRenameOffered(tab(mode), READER, inTree('rule'))).toBe(true);
  });

  it.each(SAVED_TABS)('of a saved thing (%s) is editable for who holds every act, plain text for a reader', (mode) => {
    expect(breadcrumbRenameOffered(tab(mode), OWNER, inTree('rule'))).toBe(true);
    expect(breadcrumbRenameOffered(tab(mode), READER, inTree('rule'))).toBe(false);
  });

  it('of a collection or folder follows its own tree', () => {
    const rulesAlone = editorOffersOf(aPersonWhoHolds(['workspace:read', 'rule:update'])).rename;

    for (const mode of ['collection-overview', 'folder-overview'] as const) {
      expect(breadcrumbRenameOffered(tab(mode), rulesAlone, inTree('rule'))).toBe(true);
      expect(breadcrumbRenameOffered(tab(mode), rulesAlone, inTree('request'))).toBe(false);
      expect(breadcrumbRenameOffered(tab(mode), rulesAlone, inTree('template'))).toBe(false);
    }
  });

  it.each(TABS_WITH_NO_NAME)('is not editable on a tab with no name to edit (%s)', (mode) => {
    expect(breadcrumbRenameOffered(tab(mode), OWNER, inTree('rule'))).toBe(false);
  });

  it('asks which tree for a collection’s or folder’s tab alone', () => {
    const familyOf = vi.fn((): CollectionFamily => 'rule');

    breadcrumbRenameOffered(tab('edit'), OWNER, familyOf);
    breadcrumbRenameOffered(tab('rule-create'), OWNER, familyOf);
    breadcrumbRenameOffered(tab('settings'), OWNER, familyOf);
    expect(familyOf).not.toHaveBeenCalled();

    breadcrumbRenameOffered(tab('folder-overview'), OWNER, familyOf);
    expect(familyOf).toHaveBeenCalledTimes(1);
  });
});
