/**
 * The room's answer to an ask about the rules file alone, read as a
 * stranger's text — the twin of a text's result (`./received-findings`).
 * A result is how the file stands, read by the reader a check's standing
 * goes through (`./received-rules-file`), or one plain sentence of
 * failure. The room was handed a rules file, so a standing that says
 * none was given is no result at all.
 */

import * as v from 'valibot';
import { plainText } from './plain-text';
import { RULES_FILE_RESULT } from './protocol';
import { MAX_MESSAGE_LENGTH, MAX_RUN_ID_LENGTH } from './received-findings';
import { readRulesFileStanding } from './received-rules-file';
import type { GivenRulesFileStanding } from './rules-file-refusal';

const ResultSchema = v.variant('ok', [
  v.object({
    type: v.literal(RULES_FILE_RESULT),
    runId: v.pipe(v.string(), v.maxLength(MAX_RUN_ID_LENGTH)),
    ok: v.literal(true),
    rulesFile: v.unknown(),
  }),
  v.object({
    type: v.literal(RULES_FILE_RESULT),
    runId: v.pipe(v.string(), v.maxLength(MAX_RUN_ID_LENGTH)),
    ok: v.literal(false),
    error: v.string(),
  }),
]);

export type ReceivedRulesFileOutcome = { ok: true; rulesFile: GivenRulesFileStanding } | { ok: false; error: string };

export interface ReceivedRulesFileResult {
  runId: string;
  outcome: ReceivedRulesFileOutcome;
}

/** A message that came up from the room, read as a rules file's result; `null` for anything that is not one. */
export function readRulesFileResult(data: unknown): ReceivedRulesFileResult | null {
  const read = v.safeParse(ResultSchema, data);
  if (!read.success) return null;
  const result = read.output;
  if (!result.ok) {
    return { runId: result.runId, outcome: { ok: false, error: plainText(result.error, MAX_MESSAGE_LENGTH) } };
  }
  const rulesFile = readRulesFileStanding(result.rulesFile);
  if (rulesFile === null || rulesFile.kind === 'none') return null;
  return { runId: result.runId, outcome: { ok: true, rulesFile } };
}
