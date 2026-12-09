/**
 * A named entry of a YAML text given another name — its key written
 * anew, quoted only where the text needs it, and with it every
 * reference of the text that goes through the entry (`yaml-references`),
 * so what named the entry, or anything written under it, still does.
 * The entry's own lines stay as they are. This module knows nothing of
 * any format.
 *
 * The entry is the one whose key starts at a place in the text, the
 * place its outline row has (`yaml-entry`). No plan for a place that
 * starts no key, a name that is empty or holds a line break, the name
 * the entry has, a name another entry of the same mapping has, an entry
 * no chain of names leads to, and a reference through the entry that
 * cannot be written anew by itself.
 */

import type { YAMLMap } from 'yaml';
import type { SpecReplacement } from './spec-insertion';
import { yamlEntryAt, yamlEntryPath } from './yaml-entry';
import { mapKeys, yamlScalar } from './yaml-insert';
import { planYamlRepoint } from './yaml-references';

export interface YamlRename {
  /** The key written anew. */
  key: SpecReplacement;
  /** The references written anew, in the order the text writes them; none shares a place with the key. */
  references: SpecReplacement[];
}

/** The entry whose key starts at `offset` named `name`, in the text whose root mapping is `root`. */
export function planYamlRename(root: YAMLMap, offset: number, name: string): YamlRename | null {
  const next = name.trim();
  if (next === '' || /[\r\n]/.test(next)) return null;
  const entry = yamlEntryAt(root, offset);
  // The entry's own name is one its mapping holds.
  if (entry === null || mapKeys(entry.map).has(next)) return null;
  const place = yamlEntryPath(root, entry);
  const references = place === null ? null : planYamlRepoint(root, place, next);
  if (references === null) return null;
  return { key: { offset: entry.start, end: entry.end, text: yamlScalar(next) }, references };
}
