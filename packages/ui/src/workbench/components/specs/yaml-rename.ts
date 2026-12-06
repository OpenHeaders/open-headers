/**
 * A named entry of a YAML text given another name — the key alone is
 * written anew, quoted only where the text needs it; the entry's own
 * lines, and every reference to the old name, stay as they are. This
 * module knows nothing of any format.
 *
 * The entry is the one whose key starts at a place in the text, the
 * place its outline row has. No plan for a place that starts no key, a
 * name that is empty or holds a line break, the name the entry has, and
 * a name another entry of the same mapping has.
 */

import type { Pair, YAMLMap } from 'yaml';
import { isMap, isScalar, isSeq } from 'yaml';
import type { SpecReplacement } from './spec-insertion';
import { keyString, mapKeys, yamlScalar } from './yaml-insert';

interface Entry {
  map: YAMLMap;
  pair: Pair;
  /** Where the key is written: from its first character up to its last. */
  start: number;
  end: number;
}

/** The entry whose key starts at `offset`, looked for under `node`. */
function entryAt(node: unknown, offset: number): Entry | null {
  if (isSeq(node)) {
    for (const item of node.items) {
      const found = entryAt(item, offset);
      if (found !== null) return found;
    }
    return null;
  }
  if (!isMap(node)) return null;
  for (const pair of node.items) {
    const range = isScalar(pair.key) ? pair.key.range : null;
    if (range && range[0] === offset) return { map: node, pair, start: range[0], end: range[1] };
    const found = entryAt(pair.value, offset);
    if (found !== null) return found;
  }
  return null;
}

/** The entry whose key starts at `offset` named `name`, in the text whose root mapping is `root`. */
export function planYamlRename(root: YAMLMap, offset: number, name: string): SpecReplacement | null {
  const next = name.trim();
  if (next === '' || /[\r\n]/.test(next)) return null;
  const entry = entryAt(root, offset);
  if (entry === null || keyString(entry.pair) === next || mapKeys(entry.map).has(next)) return null;
  return { offset: entry.start, end: entry.end, text: yamlScalar(next) };
}
