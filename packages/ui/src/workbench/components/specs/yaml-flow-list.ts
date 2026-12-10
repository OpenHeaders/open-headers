/**
 * A list of a YAML text written in flow style on one line — `[a, b]` —
 * found by where it is written, with an item written as its last and
 * an item taken out. A list written as lines is `yaml-list`'s. This
 * module knows nothing of any format.
 *
 * The list is the one written at a place: the names, and a sequence's
 * indices, from the root down to its key. It is one only where the
 * mapping its key is written in is in block style, the list stands
 * whole on one line, and every item is a plain value — a word, a
 * number, true or false, nothing — with a comma and space alone between
 * two: an item's stretch is then its own. A list that runs over lines,
 * one that holds a collection or an alias, and one whose item carries
 * an anchor or a tag are none here.
 *
 * An item is written after the last, a comma before it; the first of a
 * list with none straight after its bracket. A word is quoted only
 * where the text needs it — where a comma or a bracket would end it,
 * too. An item taken out goes with the comma that parted it from the
 * next; the last one with the comma before it. The only item is not
 * taken that way: a list left with none says another thing than a key
 * that is not there, and the key's own lines are `yaml-remove`'s to
 * take. Where its caller says the list stays, the only item goes by
 * itself and the brackets are left with none (`planYamlFlowEmptied`).
 */

import type { Scalar } from 'yaml';
import { isMap, isScalar, isSeq, parseDocument } from 'yaml';
import type { SpecInsertion, SpecReplacement } from './spec-insertion';
import { findPair, nodeRange, yamlScalar } from './yaml-insert';

export interface YamlFlowList {
  /** Where the list's key is written. */
  key: number;
  /** Where the key of the nearest entry above the list starts; null for a list written under the root. */
  holder: number | null;
  /** The items, each as the text writes it. */
  items: readonly Scalar[];
  /** Where each item is written: from its first character up to its last, its quotes with it. */
  stretches: readonly (readonly [start: number, end: number])[];
  /** Where the first item of a list with none is written: after its opening bracket. */
  inside: number;
}

const SPACE = /^[ \t]*$/;
const COMMA = /^[ \t]*,[ \t]*$/;

/** The list written in flow style at `path` under `root`, in the text `content`; null where the text writes none there. */
export function yamlFlowListAt(root: unknown, content: string, path: readonly string[]): YamlFlowList | null {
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
  if (keyword === undefined || !isMap(node) || node.flow) return null;
  const pair = findPair(node, keyword);
  const key = nodeRange(pair?.key)?.[0];
  const value = pair?.value;
  const range = nodeRange(value);
  if (key === undefined || range === null || !isSeq(value) || !value.flow) return null;
  const [start, end] = range;
  if (/[\r\n]/.test(content.slice(start, end))) return null;
  const items: Scalar[] = [];
  const stretches: (readonly [number, number])[] = [];
  let from = start + 1;
  for (const item of value.items) {
    const written = nodeRange(item);
    if (!isScalar(item) || written === null) return null;
    // What stands before an item is space after the bracket, and a comma with space after another item;
    // after the last, the syntax itself takes nothing but space and a comma.
    if (!(items.length === 0 ? SPACE : COMMA).test(content.slice(from, written[0]))) return null;
    items.push(item);
    stretches.push([written[0], written[1]]);
    from = written[1];
  }
  return { key, holder, items, stretches, inside: start + 1 };
}

/**
 * A word as one item of a flow list, quoted only where the text needs
 * it: a comma or a bracket would end a plain one. It is written plain
 * where a list of that one item reads it back whole.
 */
export function yamlFlowWord(word: string): string {
  const plain = yamlScalar(word);
  const { contents } = parseDocument(`[${plain}]`);
  const read = isSeq(contents) && contents.items.length === 1 ? contents.items[0] : undefined;
  return isScalar(read) && read.value === word ? plain : JSON.stringify(word);
}

/** An item written as the list's last, which is what ends up selected: `written` is the item as the text writes it. */
export function planYamlFlowItem(list: YamlFlowList, written: string): SpecInsertion {
  const last = list.stretches[list.stretches.length - 1];
  const lead = last === undefined ? '' : ', ';
  const offset = last === undefined ? list.inside : last[1];
  const selectionStart = offset + lead.length;
  return { offset, text: `${lead}${written}`, selectionStart, selectionEnd: selectionStart + written.length };
}

/** The item at `index` taken out of a list that holds another; null for the only item, and for one it does not hold. */
export function planYamlFlowItemRemoval(list: YamlFlowList, index: number): SpecReplacement | null {
  const { stretches } = list;
  const item = stretches[index];
  if (item === undefined || stretches.length < 2) return null;
  const next = stretches[index + 1];
  return next !== undefined
    ? { offset: item[0], end: next[0], text: '' }
    : { offset: stretches[index - 1][1], end: item[1], text: '' };
}

/** The only item of a list taken out, the list left one of no item; null for a list that holds another, or none. */
export function planYamlFlowEmptied(list: YamlFlowList): SpecReplacement | null {
  const [only, ...others] = list.stretches;
  return only === undefined || others.length > 0 ? null : { offset: list.inside, end: only[1], text: '' };
}
