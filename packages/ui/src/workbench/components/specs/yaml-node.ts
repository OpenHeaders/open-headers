/**
 * What a YAML text writes at a place — the node found by the names, and
 * a sequence's indices, from the root down to it, in whatever style it
 * is written. This module knows nothing of any format.
 */

import { isMap, isSeq } from 'yaml';
import { findPair } from './yaml-insert';

/** The node written at `path` under `root`; undefined where the text writes none there. */
export function yamlNodeAt(root: unknown, path: readonly string[]): unknown {
  let node: unknown = root;
  for (const segment of path) {
    if (isMap(node)) node = findPair(node, segment)?.value;
    else if (isSeq(node)) node = node.items[Number(segment)];
    else return undefined;
  }
  return node;
}
