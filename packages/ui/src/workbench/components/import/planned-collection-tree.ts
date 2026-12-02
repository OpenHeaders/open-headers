/**
 * The tree a parsed collection section lands as, before it lands — what
 * a dialog draws beside its choices. It follows the landing loop
 * (`land-collections.ts`) step for step: every folder is made before
 * any request, the shallower first, so a container reads its folders
 * and then its requests, each in the order the source names them; a
 * folder whose parent the section never declares is not made, and a
 * request filed under a folder that was not made sits in the
 * collection itself.
 */

import type { SectionedCollection } from './land-collections';

export interface PlannedRequestNode {
  kind: 'request';
  key: string;
  name: string;
  method: string;
}

export interface PlannedFolderNode {
  kind: 'folder';
  key: string;
  name: string;
  children: PlannedNode[];
}

export type PlannedNode = PlannedFolderNode | PlannedRequestNode;

export interface PlannedCollectionTree {
  children: PlannedNode[];
  folderCount: number;
  requestCount: number;
}

export function plannedCollectionTree(
  section: Pick<SectionedCollection, 'folders' | 'requests'>,
): PlannedCollectionTree {
  const root: PlannedNode[] = [];
  const childrenByFolder = new Map<string, PlannedNode[]>([['', root]]);
  let folderCount = 0;
  for (const folder of [...section.folders].sort((a, b) => a.path.length - b.path.length)) {
    const parent = childrenByFolder.get(folder.path.slice(0, -1).join('/'));
    const name = folder.path[folder.path.length - 1];
    if (parent === undefined || !name) continue;
    const key = folder.path.join('/');
    const children: PlannedNode[] = [];
    parent.push({ kind: 'folder', key: `folder:${key}`, name, children });
    childrenByFolder.set(key, children);
    folderCount++;
  }
  section.requests.forEach(({ folderPath, request }, index) => {
    const parent = childrenByFolder.get(folderPath.join('/')) ?? root;
    parent.push({ kind: 'request', key: `request:${index}`, name: request.name, method: request.method });
  });
  return { children: root, folderCount, requestCount: section.requests.length };
}
