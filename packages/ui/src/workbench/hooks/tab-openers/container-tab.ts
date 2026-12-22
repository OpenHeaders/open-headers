/**
 * The tab of a collection or of a folder, and the tree it belongs to.
 *
 * `collection-overview` and `folder-overview` are one tab mode each for
 * the rules, requests and templates trees, and such a tab holds only the
 * thing's uid. Its id says the tree: the id of the thing's sidebar row,
 * led by the tree's prefix. The openers make their ids here and every
 * reader asks here, so a tab reads as its own tree's from its first
 * draw, before that tree holds the thing.
 */

import type { CollectionFamily } from '@openheaders/ui/shared/variables';

export type ContainerKind = 'collection' | 'folder';

const ID_PREFIX: Readonly<Record<CollectionFamily, Readonly<Record<ContainerKind, string>>>> = {
  rule: { collection: 'col-', folder: 'folder-' },
  request: { collection: 'req-col-', folder: 'req-folder-' },
  template: { collection: 'tpl-col-', folder: 'tpl-folder-' },
};

export function containerTabId(family: CollectionFamily, kind: ContainerKind, uid: string): string {
  return `${ID_PREFIX[family][kind]}${uid}`;
}

const ledBy = (tabId: string, family: CollectionFamily): boolean =>
  tabId.startsWith(ID_PREFIX[family].collection) || tabId.startsWith(ID_PREFIX[family].folder);

/**
 * The tree a collection's or folder's tab belongs to. The rules tree's
 * prefix names no tree, so an id led by neither other tree's is its.
 */
export function containerTabFamily(tabId: string): CollectionFamily {
  if (ledBy(tabId, 'request')) return 'request';
  if (ledBy(tabId, 'template')) return 'template';
  return 'rule';
}
