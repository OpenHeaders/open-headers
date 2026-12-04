/**
 * How the rules file's own text stands on this host — what the strip
 * under the Rules file tab's text says, and which rows its list holds.
 *
 * - `none` — nothing to say: there is no text, or the host neither
 *   reads a rules file nor says where one is read;
 * - `elsewhere` — the host says a rules file is read on another browser;
 * - `pending` — the text was asked about and nothing has answered yet,
 *   so the strip cannot say the file reads;
 * - `read` — the text reads as a rules file;
 * - `refused` — the text is refused: a row a refusal, each on its place
 *   in the text that was asked about;
 * - `gave-up` — the reading did not finish on this text and is not asked
 *   again until a person asks;
 * - `failed` — the rules could not run, in one sentence;
 * - `asked-again` — a person asked again and no answer has come yet.
 */

import type { RulesFileCheckOutcome } from '@openheaders/spec-rules/host';
import { type RulesFileRefusalRow, rulesFileRefusalRows } from './rules-file-refusal-rows';

export type RulesFileCheckStanding =
  | { kind: 'none' }
  | { kind: 'elsewhere' }
  | { kind: 'pending' }
  | { kind: 'read' }
  | { kind: 'refused'; rows: RulesFileRefusalRow[] }
  | { kind: 'gave-up' }
  | { kind: 'failed'; error: string }
  | { kind: 'asked-again' };

export const NO_RULES_FILE_STANDING: RulesFileCheckStanding = { kind: 'none' };

const READ: RulesFileCheckStanding = { kind: 'read' };
const GAVE_UP: RulesFileCheckStanding = { kind: 'gave-up' };

/** The standing an answered ask leaves; `null` for an ask a newer text took the place of. */
export function rulesFileStandingAfter(text: string, outcome: RulesFileCheckOutcome): RulesFileCheckStanding | null {
  switch (outcome.kind) {
    case 'read':
      return READ;
    case 'refused':
      return { kind: 'refused', rows: rulesFileRefusalRows(text, outcome.refusals) };
    case 'failed':
      return { kind: 'failed', error: outcome.error };
    case 'gave-up':
      return GAVE_UP;
    case 'superseded':
      return null;
  }
}
