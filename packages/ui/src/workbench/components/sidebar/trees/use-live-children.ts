/**
 * useLiveChildren — what a collection or a folder holds, as the tree
 * stands when a row is pressed.
 *
 * A container's row carries no list of its children: the tree makes
 * them anew at every build, and a row that held them would never be the
 * row it was. The few presses that act on a container's subtree read it
 * here, from the newest tree.
 */

import type { TreeNode as CoreTreeNode } from '@openheaders/core/types';
import { useCallback, useRef } from 'react';

export interface ContainerRef {
  kind: 'collection' | 'folder';
  uid: string;
}

export type ChildrenOf = (container: ContainerRef) => CoreTreeNode[];

type Trees = readonly { uid: string; tree: CoreTreeNode[] }[];

const NONE: CoreTreeNode[] = [];

function folderChildren(nodes: readonly CoreTreeNode[], uid: string): CoreTreeNode[] | null {
  for (const node of nodes) {
    if (node.type !== 'folder') continue;
    if (node.uid === uid) return node.children;
    const within = folderChildren(node.children, uid);
    if (within !== null) return within;
  }
  return null;
}

export function childrenOfContainer(trees: Trees, container: ContainerRef): CoreTreeNode[] {
  if (container.kind === 'collection') return trees.find((tree) => tree.uid === container.uid)?.tree ?? NONE;
  for (const tree of trees) {
    const children = folderChildren(tree.tree, container.uid);
    if (children !== null) return children;
  }
  return NONE;
}

export function useLiveChildren(trees: Trees): ChildrenOf {
  const newest = useRef(trees);
  newest.current = trees;
  return useCallback((container) => childrenOfContainer(newest.current, container), []);
}
