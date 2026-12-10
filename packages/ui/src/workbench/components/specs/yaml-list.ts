/**
 * A list of a YAML text found by where it is written — one a page can
 * add an item to and take one from by itself. What is done with it is
 * its caller's: an item written as its last (`yaml-insert`), an item's
 * lines taken out (`yaml-remove`). This module knows nothing of any
 * format.
 *
 * The list is the one written at a place: the names, and a sequence's
 * indices, from the root down to its key. It is one only where the
 * mapping its key is written in is in block style, and the list itself
 * is a sequence in block style whose every item starts on the line of
 * its own `- `: an item's lines are then its own. A key with nothing
 * after it, and a mapping that holds no such key yet, are a list of no
 * item. A list in flow style, a value that is no list and a key written
 * as nothing in so many words (`~`, `null`) are none here: the text
 * would have to be written anew, not added to.
 *
 * An item of such a list is found by where it starts too — the place an
 * outline row has for a part a list holds (`yamlItemAt`): the list it
 * is of, and which of the list's items it is.
 */

import { isMap, isScalar, isSeq } from 'yaml';
import { findPair, keyString, lineStart, nodeRange } from './yaml-insert';

export interface YamlList {
  /** Where the list's key is written; null where its mapping holds no such key yet. */
  key: number | null;
  /**
   * Where the key of the nearest entry above the list starts — the
   * entry the list is written under, or the one whose sequence holds
   * the mapping it is written in: a place above every line of the
   * list; null for a list written under the root.
   */
  holder: number | null;
  /** The items, each as the text writes it. */
  items: readonly unknown[];
}

const MARKER = /^[ \t]*-[ \t]*$/;

/** Whether what starts at `offset` stands on the line of a sequence's `- `, with nothing but that marker before it. */
export function yamlOnItemMarker(content: string, offset: number): boolean {
  return MARKER.test(content.slice(lineStart(content, offset), offset));
}

/** The list written at `path` under `root`, in the text `content`; null where a page can change none there. */
export function yamlListAt(root: unknown, content: string, path: readonly string[]): YamlList | null {
  let node: unknown = root;
  let holder: number | null = null;
  for (const segment of path.slice(0, -1)) {
    if (isMap(node)) {
      const pair = findPair(node, segment);
      holder = nodeRange(pair?.key)?.[0] ?? null;
      node = pair?.value;
    } else if (isSeq(node)) {
      node = node.items[Number(segment)];
    } else {
      return null;
    }
  }
  const keyword = path[path.length - 1];
  // Whatever stands under a mapping in flow style is in flow style too: the last mapping says it for them all.
  if (keyword === undefined || !isMap(node) || node.flow) return null;
  const pair = findPair(node, keyword);
  if (pair === null) return { key: null, holder, items: [] };
  const key = nodeRange(pair.key)?.[0];
  if (key === undefined) return null;
  const { value } = pair;
  if (isScalar(value)) {
    const range = nodeRange(value);
    return value.value === null && range !== null && range[0] === range[1] ? { key, holder, items: [] } : null;
  }
  if (!isSeq(value) || value.flow) return null;
  const marked = value.items.every((item) => {
    const start = nodeRange(item)?.[0];
    return start !== undefined && yamlOnItemMarker(content, start);
  });
  return marked ? { key, holder, items: value.items } : null;
}

/** Where the list is written whose item starts at `offset`, looked for under `node`, and which item it is. */
function itemPlace(node: unknown, offset: number, path: readonly string[]): { path: string[]; index: number } | null {
  if (isSeq(node)) {
    for (const [index, item] of node.items.entries()) {
      const found = itemPlace(item, offset, [...path, String(index)]);
      if (found !== null) return found;
    }
    return null;
  }
  if (!isMap(node)) return null;
  for (const pair of node.items) {
    const name = keyString(pair);
    if (name === null) continue;
    const { value } = pair;
    // An item's first key starts where the item does: the list is asked before what its items hold.
    const index = isSeq(value) ? value.items.findIndex((item) => nodeRange(item)?.[0] === offset) : -1;
    if (index !== -1) return { path: [...path, name], index };
    const found = itemPlace(value, offset, [...path, name]);
    if (found !== null) return found;
  }
  return null;
}

export interface YamlItem {
  /** The list the item is of; null where it is one a page cannot change by itself. */
  list: YamlList | null;
  /** Which of the list's items it is. */
  index: number;
}

/** The item of a list that starts at `offset`, under `root` in the text `content`; null where none starts there. */
export function yamlItemAt(root: unknown, content: string, offset: number): YamlItem | null {
  const place = itemPlace(root, offset, []);
  return place === null ? null : { list: yamlListAt(root, content, place.path), index: place.index };
}
