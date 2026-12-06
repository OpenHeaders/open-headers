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
 */

import type { YAMLMap } from 'yaml';
import { isMap, parseDocument, visit } from 'yaml';
import type { SpecReplacement } from './spec-insertion';
import { type YamlEntry, yamlEntryAt } from './yaml-entry';
import { lineStart, nodeRange } from './yaml-insert';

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

/** Where the line after the one a place is on starts; the place itself where it starts a line. */
function lineEnd(content: string, offset: number): number {
  if (offset === 0 || content[offset - 1] === '\n') return offset;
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

/** The entry whose key starts at `offset` taken out of `content`, whose root mapping is `root`. */
export function planYamlRemoval(content: string, root: YAMLMap, offset: number): SpecReplacement | null {
  const entry = yamlEntryAt(root, offset);
  const target = entry === null ? null : emptied(entry);
  if (target === null || target.map.flow === true) return null;
  const start = lineStart(content, target.start);
  if (content.slice(start, target.start).trim() !== '') return null;
  const end = lineEnd(content, Math.max(target.end, nodeRange(target.pair.value)?.[2] ?? 0));
  const before = blankLinesBefore(content, start);
  const after = blankLinesAfter(content, end);
  const from = after === content.length ? before : start;
  const to = after === content.length || before < start || start === 0 ? after : end;
  if (!reads(content.slice(0, from) + content.slice(to))) return null;
  return { offset: from, end: to, text: '' };
}
