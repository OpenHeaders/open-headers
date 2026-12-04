/**
 * Renderer-side imperative entry point for writes to the workspace's
 * rules file.
 *
 * Mirrors `layout-state-write-client.ts` for the singleton spec-rules
 * entity: the text is written whole, so a first save and every later
 * one are `applySpecRulesSet`, and `applySpecRulesRemove` leaves the
 * workspace with no rules file. Both fire `oh.sync.apply` directly —
 * the page learns the new text through the mirror's broadcast
 * subscription.
 *
 * A save is one of the document's doors: a text past the longest a
 * workspace holds is refused here and never written.
 */

import { SPEC_RULES_TEXT_MAX_LENGTH } from '@openheaders/core/schemas';
import {
  buildRemoveSpecRulesBatch,
  buildSetSpecRulesTextBatch,
} from '@openheaders/core/sync-builders/mutations/spec-rules-mutations';
import {
  applySyncPayload,
  type BaseSyncWriteOptions,
  resolveRendererContext,
  type SyncSimpleResult,
} from './apply-payload';

export type SpecRulesResult = SyncSimpleResult;

export type SpecRulesSetResult = SpecRulesResult | { ok: false; reason: 'too-long' };

export interface SpecRulesWriteOptions extends BaseSyncWriteOptions {}

export interface ApplySpecRulesSetInput {
  /** The rules file's text as written. */
  text: string;
}

export async function applySpecRulesSet(
  input: ApplySpecRulesSetInput,
  opts: SpecRulesWriteOptions,
): Promise<SpecRulesSetResult> {
  if (input.text.length > SPEC_RULES_TEXT_MAX_LENGTH) return { ok: false, reason: 'too-long' };
  const ctx = resolveRendererContext(opts).next(opts.batchId ? { batchId: opts.batchId } : undefined);
  return applySyncPayload(buildSetSpecRulesTextBatch({ text: input.text }, ctx));
}

export async function applySpecRulesRemove(opts: SpecRulesWriteOptions): Promise<SpecRulesResult> {
  const ctx = resolveRendererContext(opts).next(opts.batchId ? { batchId: opts.batchId } : undefined);
  return applySyncPayload(buildRemoveSpecRulesBatch(ctx));
}
