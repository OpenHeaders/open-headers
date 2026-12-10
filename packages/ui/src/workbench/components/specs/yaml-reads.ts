/**
 * Whether a YAML text still reads once a stretch of it is written anew
 * — what a planner asks before it hands a page an edit that takes lines
 * out of a text or writes over them. This module knows nothing of any
 * format.
 *
 * A text reads where it parses to a mapping and every alias in it names
 * an anchor it holds: the lines an edit takes may hold an anchor that an
 * alias elsewhere names.
 */

import { isMap, parseDocument, visit } from 'yaml';
import type { SpecReplacement } from './spec-insertion';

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

/** A stretch written anew, where the text left still reads; null where it would not. */
export function yamlWrittenWhole(content: string, plan: SpecReplacement): SpecReplacement | null {
  return reads(content.slice(0, plan.offset) + plan.text + content.slice(plan.end)) ? plan : null;
}
