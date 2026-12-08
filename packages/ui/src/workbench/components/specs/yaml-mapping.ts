/**
 * A mapping of a YAML text found by where it is written — one a page
 * can write an entry under by itself, as its last lines (`yaml-insert`).
 * This module knows nothing of any format.
 *
 * The mapping is the one written at a place: the names, and a
 * sequence's indices, from the root down to it. It is one only where it
 * is in block style: such a mapping holds an entry at least, whose line
 * says where the next starts. One in flow style would have to be
 * written anew, not added to — and whatever stands under a collection
 * in flow style is in flow style too, so the mapping says it for all it
 * is written under.
 */

import type { YAMLMap } from 'yaml';
import { isMap, isSeq } from 'yaml';
import { findPair } from './yaml-insert';

/** The mapping written at `path` under `root`; null where a page can write no entry under one there. */
export function yamlMappingAt(root: unknown, path: readonly string[]): YAMLMap | null {
  let node: unknown = root;
  for (const segment of path) {
    if (isMap(node)) node = findPair(node, segment)?.value;
    else if (isSeq(node)) node = node.items[Number(segment)];
    else return null;
  }
  return isMap(node) && !node.flow ? node : null;
}
