/**
 * Spec-rules projection — `SpecRules ⇄ MutationBatch /
 * MaterializedEntity`.
 *
 * The singleton holds one field, the rules file's text. `seedSpecRules`
 * is one `create` carrying it; `projectSpecRules` reads it back. A
 * singleton whose text is unset — never written, or removed — projects
 * to `null`: the workspace has no rules file.
 *
 * The text is read as it stands, whatever its length: a text longer
 * than this build keeps, written by a build that kept it, is that
 * workspace's rules file here too, and the rules' check is what
 * refuses it.
 */

import {
  type MaterializedEntity,
  type MutationBatch,
  type MutatorContext,
  mintBatch,
  SPEC_RULES_ENTITY_TYPE,
  SPEC_RULES_ID,
  SPEC_RULES_TEXT_PATH,
} from '@openheaders/core/sync';
import type { SpecRules } from '@openheaders/core/types';

export function seedSpecRules(specRules: SpecRules, ctx: MutatorContext): MutationBatch {
  return mintBatch(ctx, [
    {
      kind: 'create',
      type: SPEC_RULES_ENTITY_TYPE,
      id: SPEC_RULES_ID,
      payload: { [SPEC_RULES_TEXT_PATH]: specRules.text },
    },
  ]);
}

export function projectSpecRules(materialized: MaterializedEntity): SpecRules | null {
  if (materialized.type !== SPEC_RULES_ENTITY_TYPE) return null;
  const { data } = materialized;
  if (typeof data !== 'object' || data === null || !(SPEC_RULES_TEXT_PATH in data)) return null;
  const text = data[SPEC_RULES_TEXT_PATH];
  return typeof text === 'string' ? { text } : null;
}
