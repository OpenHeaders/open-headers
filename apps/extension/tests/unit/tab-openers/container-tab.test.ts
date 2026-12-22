/**
 * A collection's or folder's tab says its tree by its id.
 *
 * Pins:
 *   - the six ids, as the sidebar's rows spell them, and each read back
 *     as its own tree;
 *   - the breadcrumb's root is the tab's own tree's before any tree
 *     holds the thing: a new request collection never reads "Rules";
 *   - a folder's way down comes from its own tree once that tree holds
 *     it, and from no other tree.
 */

import type { CollectionTree, FolderNode, TreeNode } from '@openheaders/core/types';
import { DEFAULT_LOCALE, getTranslator } from '@openheaders/i18n';
import type { CollectionFamily } from '@openheaders/ui/shared/variables';
import { computeBreadcrumbs } from '@openheaders/ui/workbench/breadcrumbs';
import {
  type ContainerKind,
  containerTabFamily,
  containerTabId,
} from '@openheaders/ui/workbench/hooks/tab-openers/container-tab';
import type { WorkbenchTab } from '@openheaders/ui/workbench/types';
import { describe, expect, it } from 'vitest';

const t = getTranslator(DEFAULT_LOCALE);

const FAMILIES: readonly CollectionFamily[] = ['rule', 'request', 'template'];
const KINDS: readonly ContainerKind[] = ['collection', 'folder'];
const ROOT: Record<CollectionFamily, string> = { rule: 'Rules', request: 'API Requests', template: 'Templates' };

function makeTab(family: CollectionFamily, kind: ContainerKind, uid: string, label: string): WorkbenchTab {
  return {
    id: containerTabId(family, kind, uid),
    label,
    ruleType: '',
    dirty: false,
    mode: kind === 'collection' ? 'collection-overview' : 'folder-overview',
    entityId: uid,
  };
}

function makeFolder(overrides: Partial<FolderNode> = {}): FolderNode {
  return {
    type: 'folder',
    uid: 'fld00001',
    name: 'Invoices',
    path: 'requests/billing/invoices',
    children: [],
    ...overrides,
  };
}

function makeTree(tree: TreeNode[], overrides: Partial<CollectionTree> = {}): CollectionTree {
  return {
    schemaVersion: 5,
    uid: 'col00001',
    path: 'requests/billing',
    name: 'Billing',
    variables: [],
    pinnedEnvironmentIds: [],
    defaultEnvironmentId: null,
    tree,
    ...overrides,
  };
}

interface Trees {
  rule?: CollectionTree[];
  request?: CollectionTree[];
  template?: CollectionTree[];
}

const crumbs = (tab: WorkbenchTab, trees: Trees = {}): string[] =>
  computeBreadcrumbs(tab, tab.label, [], trees.rule ?? [], trees.request ?? [], [], trees.template ?? [], t);

describe('a container tab’s id', () => {
  it('is the sidebar row’s id, led by its tree’s prefix', () => {
    expect(containerTabId('rule', 'collection', 'abc12345')).toBe('col-abc12345');
    expect(containerTabId('rule', 'folder', 'abc12345')).toBe('folder-abc12345');
    expect(containerTabId('request', 'collection', 'abc12345')).toBe('req-col-abc12345');
    expect(containerTabId('request', 'folder', 'abc12345')).toBe('req-folder-abc12345');
    expect(containerTabId('template', 'collection', 'abc12345')).toBe('tpl-col-abc12345');
    expect(containerTabId('template', 'folder', 'abc12345')).toBe('tpl-folder-abc12345');
  });

  it.each(FAMILIES)('reads back as its own tree (%s)', (family) => {
    for (const kind of KINDS) expect(containerTabFamily(containerTabId(family, kind, 'abc12345'))).toBe(family);
  });

  it('reads as its tree whatever the uid spells', () => {
    expect(containerTabFamily(containerTabId('rule', 'collection', 'req-col-'))).toBe('rule');
    expect(containerTabFamily(containerTabId('rule', 'folder', 'tpl-fold'))).toBe('rule');
  });
});

describe('the breadcrumb of a collection’s or folder’s tab', () => {
  it.each(FAMILIES)('names its own tree before any tree holds the thing (%s)', (family) => {
    expect(crumbs(makeTab(family, 'collection', 'col00001', 'New Collection'))).toEqual([
      ROOT[family],
      'New Collection',
    ]);
    expect(crumbs(makeTab(family, 'folder', 'fld00001', 'New Folder'))).toEqual([ROOT[family], 'New Folder']);
  });

  it.each(FAMILIES)('gives a folder its way down once its own tree holds it (%s)', (family) => {
    const inner = makeFolder({ uid: 'fld00002', name: 'Refunds' });
    const tree = makeTree([makeFolder({ children: [inner] })]);
    const tab = makeTab(family, 'folder', 'fld00002', 'Refunds');
    expect(crumbs(tab, { [family]: [tree] })).toEqual([ROOT[family], 'Billing', 'Invoices', 'Refunds']);
  });

  it('keeps a collection’s root when its tree arrives', () => {
    const tab = makeTab('request', 'collection', 'col00001', 'Billing');
    expect(crumbs(tab, { request: [makeTree([])] })).toEqual(['API Requests', 'Billing']);
  });

  it('looks for a folder in its own tree alone', () => {
    const tab = makeTab('request', 'folder', 'fld00001', 'Invoices');
    expect(crumbs(tab, { rule: [makeTree([makeFolder()])] })).toEqual(['API Requests', 'Invoices']);
  });
});
