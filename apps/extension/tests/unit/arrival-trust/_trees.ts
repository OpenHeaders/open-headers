/**
 * Test fixture — collection trees for the trust-at-arrival suites: a
 * collection as the page holds it and the nodes under it.
 */

import type { CollectionTree, FolderNode, RequestNode, TreeNode } from '@openheaders/core/types';

export function makeTree(uid: string, tree: TreeNode[], overrides: Partial<CollectionTree> = {}): CollectionTree {
  return {
    schemaVersion: 5,
    uid,
    path: `requests/${uid}`,
    name: `Collection ${uid}`,
    variables: [],
    pinnedEnvironmentIds: [],
    defaultEnvironmentId: null,
    tree,
    ...overrides,
  };
}

export function folderNode(uid: string, children: TreeNode[]): FolderNode {
  return { type: 'folder', uid, name: `Folder ${uid}`, path: `requests/${uid}`, children };
}

export function requestNode(uid: string): RequestNode {
  return { type: 'request', uid, name: `Request ${uid}`, path: `requests/${uid}`, method: 'GET' };
}

export function sessionNode(type: 'graphql-request' | 'grpc-request' | 'mqtt-request', uid: string): TreeNode {
  return { type, uid, name: `Request ${uid}`, path: `requests/${uid}` };
}

export function websocketNode(uid: string): TreeNode {
  return { type: 'websocket-request', uid, name: `Request ${uid}`, path: `requests/${uid}`, flavor: 'raw' };
}
