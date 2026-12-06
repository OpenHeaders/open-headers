/**
 * A named entry of a YAML text given another name — the key alone is
 * written anew, quoted only where the text needs it; the entry's own
 * lines, and every reference to the old name, stay as they are. This
 * module knows nothing of any format.
 *
 * The entry is the one whose key starts at a place in the text, the
 * place its outline row has (`yaml-entry`). No plan for a place that
 * starts no key, a name that is empty or holds a line break, the name
 * the entry has, and a name another entry of the same mapping has.
 */

import type { YAMLMap } from 'yaml';
import type { SpecReplacement } from './spec-insertion';
import { yamlEntryAt } from './yaml-entry';
import { keyString, mapKeys, yamlScalar } from './yaml-insert';

/** The entry whose key starts at `offset` named `name`, in the text whose root mapping is `root`. */
export function planYamlRename(root: YAMLMap, offset: number, name: string): SpecReplacement | null {
  const next = name.trim();
  if (next === '' || /[\r\n]/.test(next)) return null;
  const entry = yamlEntryAt(root, offset);
  if (entry === null || keyString(entry.pair) === next || mapKeys(entry.map).has(next)) return null;
  return { offset: entry.start, end: entry.end, text: yamlScalar(next) };
}
