/**
 * A named entry of a YAML text given another name — its key written
 * anew, quoted only where the text needs it, and with it every
 * reference of the text that goes through the entry (`yaml-references`),
 * so what named the entry, or anything written under it, still does.
 * The entry's own lines stay as they are. This module knows nothing of
 * any format.
 *
 * The entry is the one whose key starts at a place in the text, the
 * place its outline row has (`yaml-entry`) — or the one a chain of
 * names leads to from the root, for an entry that has no row: names,
 * and a sequence's indices, as a reference through the entry writes
 * them (`yaml-node`). No plan for a place that starts no key, a name
 * that is empty or holds a line break, the name the entry has, a name
 * another entry of the same mapping has, an entry no chain leads to,
 * and a reference through the entry that cannot be written anew by
 * itself.
 */

import type { YAMLMap } from 'yaml';
import type { SpecReplacement } from './spec-insertion';
import { type YamlEntry, yamlEntryAt, yamlEntryPath } from './yaml-entry';
import { findPair, mapKeys, nodeRange, yamlScalar } from './yaml-insert';
import { yamlMappingAt } from './yaml-mapping';
import { planYamlRepoint } from './yaml-references';

export interface YamlRename {
  /** The key written anew. */
  key: SpecReplacement;
  /** The references written anew, in the order the text writes them; none shares a place with the key. */
  references: SpecReplacement[];
}

/** An entry named `name`, where `place` is the chain that leads to it from the root mapping `root`. */
function renamed(root: YAMLMap, entry: YamlEntry, place: readonly string[], name: string): YamlRename | null {
  const next = name.trim();
  // The entry's own name is one its mapping holds.
  if (next === '' || /[\r\n]/.test(next) || mapKeys(entry.map).has(next)) return null;
  const references = planYamlRepoint(root, place, next);
  if (references === null) return null;
  return { key: { offset: entry.start, end: entry.end, text: yamlScalar(next) }, references };
}

/** The entry whose key starts at `offset` named `name`, in the text whose root mapping is `root`. */
export function planYamlRename(root: YAMLMap, offset: number, name: string): YamlRename | null {
  const entry = yamlEntryAt(root, offset);
  const place = entry === null ? null : yamlEntryPath(root, entry);
  return entry === null || place === null ? null : renamed(root, entry, place, name);
}

/**
 * Where the key of the entry a chain leads to starts; null where the
 * chain leads to none, and for an entry of a mapping in flow style,
 * where a name may need quotes a line of its own does not.
 */
function keyStartAt(root: YAMLMap, path: readonly string[]): number | null {
  if (path.length === 0) return null;
  const map = yamlMappingAt(root, path.slice(0, -1));
  if (map === null) return null;
  return nodeRange(findPair(map, path[path.length - 1])?.key)?.[0] ?? null;
}

/**
 * Whether the entry the chain of `path` leads to can be named anew: the
 * mapping it is an entry of is in block style, and every reference
 * through it can be written anew by itself.
 */
export function yamlRenamesAt(root: YAMLMap, path: readonly string[]): boolean {
  if (keyStartAt(root, path) === null) return false;
  // Whether a reference can be written anew is its own stretch's to say, whatever name it is given.
  return planYamlRepoint(root, path, path[path.length - 1]) !== null;
}

/** The entry the chain of `path` leads to named `name`, in the text whose root mapping is `root`. */
export function planYamlRenameAt(root: YAMLMap, path: readonly string[], name: string): YamlRename | null {
  const offset = keyStartAt(root, path);
  const entry = offset === null ? null : yamlEntryAt(root, offset);
  return entry === null ? null : renamed(root, entry, path, name);
}
