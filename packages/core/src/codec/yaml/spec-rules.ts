/**
 * Spec-rules codec — the workspace's rules file in the workspace tree.
 *
 * The one document of the tree whose file is not the engine's to
 * shape: the file's bytes are the record's text and the record's text
 * is the file's bytes, in both directions. Nothing is parsed, ordered
 * or re-emitted, so there is no unknown field to carry and no
 * canonical form to converge on; what the text says is the rules'
 * check's to read (`@openheaders/spec-rules`).
 *
 * The one refusal is the document's size: a file longer than a rules
 * text may be does not read.
 */

import * as v from 'valibot';
import { SpecRulesSchema } from '../../schemas/spec-rules';
import type { SpecRules } from '../../types/spec-rules';

export function parseSpecRules(text: string): SpecRules {
  return v.parse(SpecRulesSchema, { text });
}

export function serializeSpecRules(specRules: SpecRules): string {
  return specRules.text;
}
