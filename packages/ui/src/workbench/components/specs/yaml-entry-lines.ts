/**
 * An entry of a YAML text given lines to say — whatever it said before,
 * or where its mapping holds none of its name yet — and an entry taken
 * out with all it says. This module knows nothing of any format.
 *
 * The entry is the one written at a place: the names, and a sequence's
 * indices, from the root down to its key. A page writes it by itself
 * only where the mapping it is written in is in block style
 * (`yaml-mapping`) and, where that mapping holds the key, the key starts
 * its line: the entry's lines are then its own. A key written on a
 * sequence's `- ` shares its line and is none here; nor is a key the
 * root mapping does not hold, which is a section an Add writes.
 *
 * The lines are given as the entry reads, its key first, at a 2-space
 * relative indent. They are written over the entry's own lines, from
 * the line its key is on to its last, at the margin its key stands at;
 * or, where the mapping holds no such key, as the mapping's last lines
 * (`yaml-insert`). An entry taken out goes with no entry above it
 * (`yaml-remove`): where it was all its mapping said, the mapping is
 * written as an empty one. A comment on the entry's lines goes with
 * them.
 *
 * No plan for a place a page writes no entry at, for an entry to take
 * out that is not there, and for a text that would no longer read
 * (`yaml-reads`).
 *
 * An entry also says what it says as the text writes it
 * (`yamlEntrySaidAt`), for a format that writes it again under another
 * key: its lines then stand as they did, each as far in from its new
 * key as it was from its own.
 */

import type { YAMLMap } from 'yaml';
import type { SpecInsertion, SpecReplacement, SpecSnippet } from './spec-insertion';
import { type YamlEntry, yamlEntryAt, yamlEntryEnd } from './yaml-entry';
import { findPair, lineStart, nodeRange, placeYamlSnippet } from './yaml-insert';
import { yamlMappingAt } from './yaml-mapping';
import { yamlWrittenWhole } from './yaml-reads';
import { planYamlEntryRemoval } from './yaml-remove';

export type YamlEntryPlan =
  /** Lines the mapping did not hold, written as its last; the snippet's token is what ends up selected. */
  | { kind: 'add'; plan: SpecInsertion }
  /**
   * The entry's own lines written over, or taken out. `caret`: a place
   * of the text as it was and of the text left, above every line the
   * stretch changes — the key of the nearest entry this one is written
   * under, a sequence between them or not, and the text's start for an
   * entry of the root mapping.
   */
  | { kind: 'over'; plan: SpecReplacement; caret: number };

/** Where an entry a page can write is written: its key's place, null where its mapping holds none of its name yet. */
function keyAt(root: unknown, content: string, path: readonly string[]): { key: number | null } | null {
  const keyword = path[path.length - 1];
  const map = keyword === undefined ? null : yamlMappingAt(root, path.slice(0, -1));
  if (keyword === undefined || map === null) return null;
  const pair = findPair(map, keyword);
  if (pair === null) return path.length > 1 ? { key: null } : null;
  const key = nodeRange(pair.key)?.[0];
  if (key === undefined) return null;
  return content.slice(lineStart(content, key), key).trim() === '' ? { key } : null;
}

/** Whether a page can write by itself the entry at `path` under `root`, in the text `content`. */
export function yamlEntryTakesAt(root: unknown, content: string, path: readonly string[]): boolean {
  return keyAt(root, content, path) !== null;
}

/** Lines written over an entry's own, at the margin its key stands at; an empty line stays empty. */
function writtenOver(content: string, entry: YamlEntry, lines: readonly string[]): SpecReplacement | null {
  const start = lineStart(content, entry.start);
  const end = yamlEntryEnd(content, entry);
  const margin = content.slice(start, entry.start);
  const lineBreak = content.includes('\r\n') ? '\r\n' : '\n';
  // The last line of a text may end on no line break: what the entry ended on is kept.
  const tail = /\r?\n$/.exec(content.slice(start, end))?.[0] ?? '';
  const text = `${lines.map((line) => (line === '' ? '' : `${margin}${line}`)).join(lineBreak)}${tail}`;
  return yamlWrittenWhole(content, { offset: start, end, text });
}

/**
 * What the entry at `path` under `root` says, as `content` writes it:
 * what follows its key on the key's line, the colon first, then every
 * line after it, set against the margin its key stands at. Null for an
 * entry a page cannot write by itself, and for one the text does not
 * hold.
 */
export function yamlEntrySaidAt(root: YAMLMap, content: string, path: readonly string[]): string[] | null {
  const place = keyAt(root, content, path);
  const entry = place === null || place.key === null ? null : yamlEntryAt(root, place.key);
  if (entry === null) return null;
  const margin = entry.start - lineStart(content, entry.start);
  const written = content.slice(entry.end, yamlEntryEnd(content, entry)).replace(/\r?\n$/, '');
  const [first, ...rest] = written.split(/\r?\n/);
  return [first, ...rest.map((line) => line.slice(Math.min(margin, line.length - line.trimStart().length)))];
}

/**
 * The entry at `path` saying the lines of `snippet`, or — for null —
 * taken out of `content`, whose root mapping is `root`.
 */
export function planYamlEntryLines(
  root: YAMLMap,
  content: string,
  path: readonly string[],
  snippet: SpecSnippet | null,
): YamlEntryPlan | null {
  const place = keyAt(root, content, path);
  if (place === null) return null;
  if (place.key === null) {
    if (snippet === null) return null;
    const plan = placeYamlSnippet(content, root, { snippet, section: { path: path.slice(0, -1), seq: false } });
    return plan === null ? null : { kind: 'add', plan };
  }
  const entry = yamlEntryAt(root, place.key);
  if (entry === null) return null;
  const plan =
    snippet === null ? planYamlEntryRemoval(content, root, place.key) : writtenOver(content, entry, snippet.lines);
  return plan === null ? null : { kind: 'over', plan, caret: entry.above?.start ?? 0 };
}
