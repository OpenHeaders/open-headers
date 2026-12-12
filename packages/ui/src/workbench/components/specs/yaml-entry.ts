/**
 * An entry of a YAML text found by where its key is written — the place
 * an outline row has for its part. What is done with the entry is its
 * caller's: its key written anew (`yaml-rename`), its lines taken out
 * (`yaml-remove`). An entry also says the names that lead to it, which
 * is how a reference to it names it, and where its lines end. This
 * module knows nothing of any format.
 */

import type { Pair, YAMLMap } from 'yaml';
import { isMap, isScalar, isSeq } from 'yaml';
import { keyString, lineStart, nodeRange } from './yaml-insert';

export interface YamlEntry {
  map: YAMLMap;
  pair: Pair;
  /** Where the key is written: from its first character up to its last. */
  start: number;
  end: number;
  /** The entry whose value is the mapping this one is in; null for an entry of the root mapping, and of a mapping a sequence lists. */
  holder: YamlEntry | null;
  /**
   * The nearest entry the text writes this one under: the one that
   * holds it, or — for an entry of a mapping a sequence lists — the one
   * whose value that sequence is. Null for an entry of the root mapping.
   */
  above: YamlEntry | null;
}

/**
 * The names from the root mapping down to an entry, its own last; null
 * for an entry a sequence stands above, which no chain of names leads
 * to, and for one whose name, or a name above it, is no plain text.
 */
export function yamlEntryPath(root: YAMLMap, entry: YamlEntry): string[] | null {
  const names: string[] = [];
  let top = entry;
  for (let at: YamlEntry | null = entry; at !== null; at = at.holder) {
    const name = keyString(at.pair);
    if (name === null) return null;
    names.unshift(name);
    top = at;
  }
  return top.map === root ? names : null;
}

/**
 * Where the lines that end at a place end. The place itself where it
 * starts a line, and that line's start where nothing but its
 * indentation stands before the place: the parser ends a node a
 * comment follows where the next thing starts, on a line that is not
 * the node's. Anywhere else, where the next line starts.
 */
export function yamlLinesEnd(content: string, offset: number): number {
  const start = lineStart(content, offset);
  if (content.slice(start, offset).trim() === '') return start;
  const newline = content.indexOf('\n', offset);
  return newline === -1 ? content.length : newline + 1;
}

/** Where the lines of an entry end: the start of the line after its value's last. */
export function yamlEntryEnd(content: string, entry: YamlEntry): number {
  return yamlLinesEnd(content, Math.max(entry.end, nodeRange(entry.pair.value)?.[2] ?? 0));
}

/**
 * The entry whose key starts at `offset`, looked for under `node`:
 * `holder` is the entry whose value `node` is, where it is a mapping,
 * and `above` the nearest entry `node` is written under.
 */
export function yamlEntryAt(
  node: unknown,
  offset: number,
  holder: YamlEntry | null = null,
  above: YamlEntry | null = holder,
): YamlEntry | null {
  if (isSeq(node)) {
    for (const item of node.items) {
      // A mapping a sequence lists is held by no entry, and written under the one the sequence is the value of.
      const found = yamlEntryAt(item, offset, null, above);
      if (found !== null) return found;
    }
    return null;
  }
  if (!isMap(node)) return null;
  for (const pair of node.items) {
    const range = isScalar(pair.key) ? pair.key.range : null;
    const entry: YamlEntry | null = range ? { map: node, pair, start: range[0], end: range[1], holder, above } : null;
    if (entry !== null && entry.start === offset) return entry;
    const found = yamlEntryAt(pair.value, offset, entry, entry ?? above);
    if (found !== null) return found;
  }
  return null;
}
