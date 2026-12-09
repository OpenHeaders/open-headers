/**
 * Spec-rules write-site → oracle helpers.
 *
 * Mirrors `layout-state-mutations.ts`. Pure transforms from the catalog
 * factory in `@openheaders/core/sync` and a {@link MutatorContext} —
 * no oracle reads, no IO. The rules file is one text written whole:
 * `buildSetSpecRulesTextBatch` is a first save and every later one,
 * `buildRemoveSpecRulesBatch` leaves the workspace with none.
 */

import { type MutatorContext, type MutatorIntent, removeSpecRules, setSpecRulesText } from '@openheaders/core/sync';

export type SpecRulesMutationPayload = MutatorIntent;

export interface SetSpecRulesTextInput {
  text: string;
}

export function buildSetSpecRulesTextBatch(
  input: SetSpecRulesTextInput,
  ctx: MutatorContext,
): SpecRulesMutationPayload {
  return setSpecRulesText(ctx, { text: input.text });
}

export function buildRemoveSpecRulesBatch(ctx: MutatorContext): SpecRulesMutationPayload {
  return removeSpecRules(ctx);
}
