/**
 * The Rules tree's rows: each collection, and under an open one its
 * folders and rules in their one order, a folder's own under it while it
 * is open; an empty open container says so in a block under its row.
 *
 * A walk over the tree as the workspace holds it. A row carries what its
 * face reads of the rule, the folder or the collection it stands for —
 * the marks the sets say of it, read here once a row — and no more.
 */

import type { TreeNode as CoreTreeNode, Rule, RuleNode } from '@openheaders/core/types';
import { hasNestedPauseMarkers, type PauseMarkers } from '@openheaders/core/utils';
import type { TreeRow } from '../../rows/tree-row';
import { blockPlaces, type EmptyBlockPlaces } from '../empty-block';

export const RULES_TREE = 'rules';

interface CollectionFacts {
  readonly type: 'collection';
  readonly uid: string;
  readonly path: string;
  readonly paused: boolean;
  readonly ownMarker: boolean;
  readonly nestedMarkers: boolean;
}

interface FolderFacts {
  readonly type: 'folder';
  readonly uid: string;
  readonly path: string;
  readonly collectionId: string;
  readonly paused: boolean;
  readonly ownMarker: boolean;
  readonly nestedMarkers: boolean;
}

interface RuleFacts {
  readonly type: 'rule';
  readonly uid: string;
  readonly ruleType: RuleNode['ruleType'];
  readonly enabled: boolean;
  /** The rule's record; absent until it has reached the page. */
  readonly rule: Rule | undefined;
  readonly paused: boolean;
  /** The rule is among those whose references do not resolve. */
  readonly unresolvable: boolean;
  readonly dirty: boolean;
}

/** The block under an open container that holds nothing. */
interface EmptyFacts {
  readonly type: 'empty';
  readonly container: 'collection' | 'folder';
  readonly path: string;
  readonly collectionId: string;
}

export type RuleContainerFacts = CollectionFacts | FolderFacts;

export interface RulesRow extends TreeRow {
  readonly tree: typeof RULES_TREE;
  readonly of: RuleContainerFacts | RuleFacts | EmptyFacts;
}

export function isRulesRow(row: TreeRow): row is RulesRow {
  return row.tree === RULES_TREE;
}

export interface RulesRowsInput {
  trees: readonly { uid: string; name: string; path: string; tree: CoreTreeNode[] }[];
  rulesByUid: ReadonlyMap<string, Rule>;
  pauseMarkers: PauseMarkers;
  pausedUids: ReadonlySet<string>;
  unresolvableRuleUids: ReadonlySet<string>;
  dirtyRuleUids: ReadonlySet<string> | undefined;
  isExpandedKey: (id: string) => boolean;
  /** Lower-cased filter the rows are cut to; empty keeps every row its expansion shows. */
  lowerFilter: string;
  /** The places an empty container's block takes: what the person may add there decides it. */
  emptyPlaces: EmptyBlockPlaces;
}

/**
 * Filter-mode pruning: does this subtree contain a rule OR folder whose
 * name matches? Folders that fail this AND don't match by name drop out
 * entirely — a live filter must never surface empty containers.
 */
function subtreeHasRuleMatch(nodes: readonly CoreTreeNode[], lowerFilter: string): boolean {
  for (const node of nodes) {
    if (node.type === 'rule' && node.name.toLowerCase().includes(lowerFilter)) return true;
    if (node.type === 'folder') {
      if (node.name.toLowerCase().includes(lowerFilter)) return true;
      if (subtreeHasRuleMatch(node.children, lowerFilter)) return true;
    }
  }
  return false;
}

function emptyRow(
  containerId: string,
  depth: number,
  container: EmptyFacts['container'],
  path: string,
  collectionId: string,
  emptyPlaces: EmptyBlockPlaces,
): RulesRow {
  return {
    id: `${containerId}-empty`,
    tree: RULES_TREE,
    kind: 'placeholder',
    label: '',
    depth,
    expandable: false,
    parentId: containerId,
    ...blockPlaces(emptyPlaces[container]),
    of: { type: 'empty', container, path, collectionId },
  };
}

export function rulesRows(input: RulesRowsInput): RulesRow[] {
  const { lowerFilter } = input;
  const rows: RulesRow[] = [];

  const walk = (nodes: readonly CoreTreeNode[], depth: number, parentId: string, collectionId: string): number => {
    let listed = 0;
    for (const node of nodes) {
      if (node.type === 'folder') {
        if (
          lowerFilter &&
          !node.name.toLowerCase().includes(lowerFilter) &&
          !subtreeHasRuleMatch(node.children, lowerFilter)
        ) {
          continue;
        }
        const id = `folder-${node.uid}`;
        rows.push({
          id,
          tree: RULES_TREE,
          kind: 'folder',
          label: node.name,
          depth,
          expandable: true,
          parentId,
          of: {
            type: 'folder',
            uid: node.uid,
            path: node.path,
            collectionId,
            paused: input.pausedUids.has(node.uid),
            ownMarker: input.pauseMarkers.has(node.uid),
            nestedMarkers: hasNestedPauseMarkers(node.children, input.pauseMarkers),
          },
        });
        listed += 1;
        if (!input.isExpandedKey(id)) continue;
        const children = walk(node.children, depth + 1, id, collectionId);
        // The block only where the folder is TRULY empty in the data — a folder whose
        // children merely don't match the live filter shows nothing (the scaffold would lie).
        if (children === 0 && (!lowerFilter || node.children.length === 0)) {
          rows.push(emptyRow(id, depth + 1, 'folder', node.path, collectionId, input.emptyPlaces));
        }
      } else if (node.type === 'rule') {
        if (lowerFilter && !node.name.toLowerCase().includes(lowerFilter)) continue;
        rows.push({
          id: `rule-${node.uid}`,
          tree: RULES_TREE,
          kind: 'leaf',
          label: node.name,
          depth,
          expandable: false,
          parentId,
          of: {
            type: 'rule',
            uid: node.uid,
            ruleType: node.ruleType,
            enabled: node.enabled,
            rule: input.rulesByUid.get(node.uid),
            paused: input.pausedUids.has(node.uid),
            unresolvable: input.unresolvableRuleUids.has(node.uid),
            dirty: input.dirtyRuleUids?.has(node.uid) ?? false,
          },
        });
        listed += 1;
      }
    }
    return listed;
  };

  for (const collection of input.trees) {
    if (
      lowerFilter &&
      !collection.name.toLowerCase().includes(lowerFilter) &&
      !subtreeHasRuleMatch(collection.tree, lowerFilter)
    ) {
      continue;
    }
    const id = `col-${collection.uid}`;
    rows.push({
      id,
      tree: RULES_TREE,
      kind: 'group',
      label: collection.name,
      depth: 0,
      expandable: true,
      of: {
        type: 'collection',
        uid: collection.uid,
        path: collection.path,
        paused: input.pausedUids.has(collection.uid),
        ownMarker: input.pauseMarkers.has(collection.uid),
        nestedMarkers: hasNestedPauseMarkers(collection.tree, input.pauseMarkers),
      },
    });
    if (!input.isExpandedKey(id)) continue;
    const children = walk(collection.tree, 1, id, collection.uid);
    if (children === 0 && (!lowerFilter || collection.tree.length === 0)) {
      rows.push(emptyRow(id, 1, 'collection', collection.path, collection.uid, input.emptyPlaces));
    }
  }

  return rows;
}
