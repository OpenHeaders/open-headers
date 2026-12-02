/**
 * The tree a collection lands as, before it lands — what a dialog draws
 * beside its fields. Two landings, a builder each.
 *
 * A parsed section follows the landing loop (`land-collections.ts`)
 * step for step: every folder is made before any request, the
 * shallower first, so a container reads its folders and then its
 * requests, each in the order the source names them; a folder whose
 * parent the section never declares is not made, and a request filed
 * under a folder that was not made sits in the collection itself.
 *
 * A plan that lands group by group (a service, a root type, a family
 * of requests) makes a group's folder and at once its requests; a
 * group with no folder files its requests in the collection itself.
 */

import type { SectionedCollection } from './land-collections';

/** What leads a request's row: an HTTP request's method, another kind's own tag. */
export type PlannedRequestLead = { kind: 'http'; method: string } | { kind: 'grpc' | 'websocket' | 'mqtt' | 'graphql' };

export interface PlannedRequestNode {
  kind: 'request';
  key: string;
  name: string;
  lead: PlannedRequestLead;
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

export interface PlannedGroup {
  /** The folder the group's requests land in; null files them in the collection itself. */
  folder: string | null;
  lead: PlannedRequestLead;
  requests: ReadonlyArray<{ name: string }>;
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
    parent.push({
      kind: 'request',
      key: `request:${index}`,
      name: request.name,
      lead: { kind: 'http', method: request.method },
    });
  });
  return { children: root, folderCount, requestCount: section.requests.length };
}

export function plannedGroupsTree(groups: readonly PlannedGroup[]): PlannedCollectionTree {
  const root: PlannedNode[] = [];
  let folderCount = 0;
  let requestCount = 0;
  for (const group of groups) {
    let into = root;
    if (group.folder !== null) {
      into = [];
      root.push({ kind: 'folder', key: `folder:${group.folder}`, name: group.folder, children: into });
      folderCount++;
    }
    for (const request of group.requests) {
      into.push({ kind: 'request', key: `request:${requestCount}`, name: request.name, lead: group.lead });
      requestCount++;
    }
  }
  return { children: root, folderCount, requestCount };
}
