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
 * No plan for a place that starts no key, an entry of a flow collection,
 * a key that does not start its line (an entry on a sequence's `- `),
 * the only entry of a mapping nothing names, and a text that would no
 * longer read with the lines gone — an alias left to an anchor they
 * held.
 *
 * An item of a list (`yaml-list`) is taken out the same way: its own
 * lines, from the line its `- ` is on. The list's last item takes the
 * list's key with it, and no entry above: where the key was all its
 * mapping said, the mapping is written as an empty one, so what named
 * it still names a mapping.
 */

import type { YAMLMap } from 'yaml';
import { isMap, parseDocument, visit } from 'yaml';
import type { SpecReplacement } from './spec-insertion';
import { type YamlEntry, yamlEntryAt } from './yaml-entry';
import { lineStart, nodeRange } from './yaml-insert';
import type { YamlList } from './yaml-list';

/** Whether a text reads: it parses to a mapping, and every alias in it names an anchor it holds. */
function reads(content: string): boolean {
  const doc = parseDocument(content);
  if (doc.errors.length > 0 || !isMap(doc.contents)) return false;
  let whole = true;
  visit(doc, {
    Alias: (_key, alias) => {
      if (alias.resolve(doc) !== undefined) return undefined;
      whole = false;
      return visit.BREAK;
    },
  });
  return whole;
}

/**
 * Where the lines that end at a place end. The place itself where it
 * starts a line, and that line's start where nothing but its
 * indentation stands before the place: the parser ends a node a
 * comment follows where the next thing starts, on a line that is not
 * the node's. Anywhere else, where the next line starts.
 */
function lineEnd(content: string, offset: number): number {
  const start = lineStart(content, offset);
  if (content.slice(start, offset).trim() === '') return start;
  const newline = content.indexOf('\n', offset);
  return newline === -1 ? content.length : newline + 1;
}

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

/** A stretch written anew, where the text left still reads. */
function whole(content: string, plan: SpecReplacement): SpecReplacement | null {
  return reads(content.slice(0, plan.offset) + plan.text + content.slice(plan.end)) ? plan : null;
}

/** Where the lines of an entry end: the start of the line after its value's last. */
function entryEnd(content: string, entry: YamlEntry): number {
  return lineEnd(content, Math.max(entry.end, nodeRange(entry.pair.value)?.[2] ?? 0));
}

/** An entry's own lines taken out of `content`, with the blank lines that would stand doubled. */
function takeOut(content: string, target: YamlEntry): SpecReplacement | null {
  if (target.map.flow === true) return null;
  const start = lineStart(content, target.start);
  if (content.slice(start, target.start).trim() !== '') return null;
  const end = entryEnd(content, target);
  const before = blankLinesBefore(content, start);
  const after = blankLinesAfter(content, end);
  const from = after === content.length ? before : start;
  const to = after === content.length || before < start || start === 0 ? after : end;
  return whole(content, { offset: from, end: to, text: '' });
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
  const end = entryEnd(content, entry);
  const lineBreak = /\r?\n$/.exec(content.slice(holder.end, end))?.[0] ?? '';
  return whole(content, { offset: holder.end, end, text: `: {}${lineBreak}` });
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
    return whole(content, { offset: start, end: lineEnd(content, Math.max(range[1], range[2])), text: '' });
  }
  const entry = list.key === null ? null : yamlEntryAt(root, list.key);
  if (entry === null) return null;
  return entry.map.items.length > 1 ? takeOut(content, entry) : emptyMapping(content, entry);
}
