/**
 * The references a YAML text writes to places of its own, given another
 * name for a place they go through. A reference is a `$ref` key saying
 * a JSON Pointer from the text's root — the way an OpenAPI, an AsyncAPI
 * and a JSON Schema text all name a part; what a pointer is, and how it
 * writes a name, is `spec-doc-values`'. This module knows nothing more
 * of any format.
 *
 * A reference is read where the text writes it: one an anchor holds is
 * written once, however many aliases stand for it, and a part's
 * reference to itself is one like any other. A pointer written anywhere
 * but under a `$ref` — in a comment, in a description — is none. Each
 * is written anew over its own stretch alone, in the quotes it stands
 * in: a pointer starts with `#`, so the text always quotes one.
 *
 * No plan where a reference that goes through the place is written as a
 * block: its stretch is lines under its key, which a name alone does
 * not write anew, and a rename would leave it behind, leading nowhere.
 */

import type { YAMLMap } from 'yaml';
import { isScalar, stringify, visit } from 'yaml';
import { pointerRenamed } from './spec-doc-values';
import type { SpecReplacement } from './spec-insertion';

/**
 * Every reference under `root` that goes through `place` — the names
 * from the root down to it — saying `name` for it, in the order the
 * text writes them.
 */
export function planYamlRepoint(root: YAMLMap, place: readonly string[], name: string): SpecReplacement[] | null {
  const stretches: SpecReplacement[] = [];
  let whole = true;
  visit(root, {
    Pair: (_key, pair) => {
      const { key, value } = pair;
      if (!isScalar(key) || key.value !== '$ref' || !isScalar(value) || typeof value.value !== 'string') {
        return undefined;
      }
      const next = pointerRenamed(value.value, place, name);
      if (next === null || !value.range) return undefined;
      if (value.type === 'BLOCK_LITERAL' || value.type === 'BLOCK_FOLDED') {
        whole = false;
        return undefined;
      }
      const quotes = value.type === 'QUOTE_DOUBLE' ? 'QUOTE_DOUBLE' : 'QUOTE_SINGLE';
      stretches.push({
        offset: value.range[0],
        end: value.range[1],
        text: stringify(next, { lineWidth: 0, defaultStringType: quotes }).trimEnd(),
      });
      return undefined;
    },
  });
  return whole ? stretches : null;
}
