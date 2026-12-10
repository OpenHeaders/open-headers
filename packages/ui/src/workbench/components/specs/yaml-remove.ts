/**
 * A named entry of a YAML text taken out — its own lines, from the line
 * its key is on to its last, and nothing else of the text. This module
 * knows nothing of any format.
 *
 * The entry is the one whose key starts at a place in the text, the
 * place its outline row has (`yaml-entry`). An entry that is the only
 * one of its mapping takes the mapping's own entry with it, upward: a
 * key left with nothing under it says another thing than a key that is
 * not there. Where blank lines stood on both sides of the lines taken,
 * those after go too, and a text never ends on the blank lines that led
 * to its last entry.
 *
 * An entry whose key stands on a sequence's `- ` — the first of the
 * mapping an item is — has no line of its own to go with: it is taken
 * out up to the key of the entry after it, which then stands on the
 * `- `. What is written between the two keys goes with it, a comment
 * line too: no line is left for it to stand on.
 *
 * No plan for a place that starts no key, an entry of a flow collection,
 * a key that stands after anything else on its line, the only entry of
 * a mapping nothing names, and a text that would no longer read with
 * the lines gone — an alias left to an anchor they held (`yaml-reads`).
 *
 * An entry is taken out with no entry above it, too
 * (`planYamlEntryRemoval`): where it was all its mapping said, the
 * mapping is written as an empty one, so what named it still names a
 * mapping.
 *
 * An item of a list (`yaml-list`) is taken out the same way: its own
 * lines, from the line its `- ` is on. The list's last item takes the
 * list's key with it, and no entry above — or, where its caller says
 * the list stays, leaves the key saying an empty list on its own line
 * (`planYamlListEmptied`), so what the key named is still a list.
 */

import type { YAMLMap } from 'yaml';
import type { SpecReplacement } from './spec-insertion';
import { type YamlEntry, yamlEntryAt, yamlEntryEnd, yamlLinesEnd } from './yaml-entry';
import { lineStart, nodeRange } from './yaml-insert';
import { type YamlList, yamlOnItemMarker } from './yaml-list';
import { yamlWrittenWhole } from './yaml-reads';

/** Where the blank lines that end at a line's start begin. */
function blankLinesBefore(content: string, offset: number): number {
  let at = offset;
  while (at > 0) {
    const start = lineStart(content, at - 1);
    if (content.slice(start, at).trim() !== '') break;
    at = start;
  }
  return at;
}

/** Where the blank lines that begin at a line's start end. */
function blankLinesAfter(content: string, offset: number): number {
  let at = offset;
  while (at < content.length) {
    const newline = content.indexOf('\n', at);
    const end = newline === -1 ? content.length : newline + 1;
    if (content.slice(at, end).trim() !== '') break;
    at = end;
  }
  return at;
}

/** The entry to take out for `entry` to be gone: itself, or the nearest one above that would be left with nothing. */
function emptied(entry: YamlEntry): YamlEntry | null {
  let target = entry;
  while (target.map.items.length === 1) {
    if (target.holder === null) return null;
    target = target.holder;
  }
  return target;
}

/** An entry on a sequence's `- ` taken out of `content`, up to the key of the entry after it. */
function takeOffMarker(content: string, target: YamlEntry): SpecReplacement | null {
  if (!yamlOnItemMarker(content, target.start)) return null;
  const after = target.map.items[target.map.items.indexOf(target.pair) + 1];
  const end = nodeRange(after?.key)?.[0];
  return end === undefined ? null : yamlWrittenWhole(content, { offset: target.start, end, text: '' });
}

/** An entry's own lines taken out of `content`, with the blank lines that would stand doubled. */
function takeOut(content: string, target: YamlEntry): SpecReplacement | null {
  if (target.map.flow === true) return null;
  const start = lineStart(content, target.start);
  if (content.slice(start, target.start).trim() !== '') return takeOffMarker(content, target);
  const end = yamlEntryEnd(content, target);
  const before = blankLinesBefore(content, start);
  const after = blankLinesAfter(content, end);
  const from = after === content.length ? before : start;
  const to = after === content.length || before < start || start === 0 ? after : end;
  return yamlWrittenWhole(content, { offset: from, end: to, text: '' });
}

/** The entry whose key starts at `offset` taken out of `content`, whose root mapping is `root`. */
export function planYamlRemoval(content: string, root: YAMLMap, offset: number): SpecReplacement | null {
  const entry = yamlEntryAt(root, offset);
  const target = entry === null ? null : emptied(entry);
  return target === null ? null : takeOut(content, target);
}

/** The mapping an entry is all of, written as an empty one on the line of the key that names it. */
function emptyMapping(content: string, entry: YamlEntry): SpecReplacement | null {
  const { holder } = entry;
  if (holder === null) return null;
  const end = yamlEntryEnd(content, entry);
  const lineBreak = /\r?\n$/.exec(content.slice(holder.end, end))?.[0] ?? '';
  return yamlWrittenWhole(content, { offset: holder.end, end, text: `: {}${lineBreak}` });
}

/**
 * The entry whose key starts at `offset` taken out of `content`, whose
 * root mapping is `root`, and no entry above it: its own lines, or —
 * where it was all its mapping said — the mapping written as an empty
 * one.
 */
export function planYamlEntryRemoval(content: string, root: YAMLMap, offset: number): SpecReplacement | null {
  const entry = yamlEntryAt(root, offset);
  if (entry === null) return null;
  return entry.map.items.length > 1 ? takeOut(content, entry) : emptyMapping(content, entry);
}

/**
 * The item at `index` of `list` taken out of `content`, whose root
 * mapping is `root`: its own lines, or the list's key with them where
 * it is the list's last.
 */
export function planYamlItemRemoval(
  content: string,
  root: YAMLMap,
  list: YamlList,
  index: number,
): SpecReplacement | null {
  const range = nodeRange(list.items[index]);
  if (range === null) return null;
  if (list.items.length > 1) {
    const start = lineStart(content, range[0]);
    return yamlWrittenWhole(content, {
      offset: start,
      end: yamlLinesEnd(content, Math.max(range[1], range[2])),
      text: '',
    });
  }
  return list.key === null ? null : planYamlEntryRemoval(content, root, list.key);
}

/**
 * The only item of `list` taken out of `content`, whose root mapping is
 * `root`, and the list's key left: the list written as an empty one on
 * the line of its key. Null for a list that holds another item, or
 * none.
 */
export function planYamlListEmptied(content: string, root: YAMLMap, list: YamlList): SpecReplacement | null {
  const entry = list.key === null || list.items.length !== 1 ? null : yamlEntryAt(root, list.key);
  if (entry === null) return null;
  const end = yamlEntryEnd(content, entry);
  const lineBreak = /\r?\n$/.exec(content.slice(entry.end, end))?.[0] ?? '';
  return yamlWrittenWhole(content, { offset: entry.end, end, text: `: []${lineBreak}` });
}
