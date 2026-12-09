/**
 * What a page asks the rules' room — a spec's text to check, or the
 * rules file to be read by itself. A question is what is remembered of
 * it should the rules be given up on it, the message that carries it
 * into the room under a run's name, and the reading of what comes back:
 * each kind's answer is read by its own reader as a stranger's text, so
 * one kind's result is never taken for the other's.
 */

import type { RuledFormat } from '@openheaders/spec-rules/finding';
import type { RulesCheckOutcome, RulesFileCheckOutcome } from '@openheaders/spec-rules/host';
import {
  RULES_FILE_ASK,
  RULES_LINT,
  type RulesFileAskMessage,
  type RulesLintMessage,
} from '@openheaders/spec-rules/protocol';
import { readRulesResult } from '@openheaders/spec-rules/received-findings';
import { readRulesFileResult } from '@openheaders/spec-rules/received-rules-file-result';
import type { RulesAsk } from './given-up-texts';

/** The room's answer to a run, as the page read it. */
export interface RoomAnswer<Outcome> {
  runId: string;
  outcome: Outcome;
}

export interface RoomQuestion<Outcome> {
  ask: RulesAsk;
  message(runId: string): RulesLintMessage | RulesFileAskMessage;
  /** A message from the room read as an answer to a question of this kind; `null` for anything that is not one. */
  readAnswer(data: unknown): RoomAnswer<Outcome> | null;
}

export function specTextQuestion(
  text: string,
  format: RuledFormat,
  rules: string | null,
): RoomQuestion<RulesCheckOutcome> {
  return {
    ask: { kind: 'spec-text', text, format, rules },
    message: (runId) => ({ type: RULES_LINT, runId, format, text, rules }),
    readAnswer(data) {
      const result = readRulesResult(data);
      if (result === null) return null;
      const { runId, outcome } = result;
      return outcome.ok
        ? {
            runId,
            outcome: {
              kind: 'findings',
              findings: outcome.findings,
              leftOut: outcome.leftOut,
              rulesFile: outcome.rulesFile,
            },
          }
        : { runId, outcome: { kind: 'failed', error: outcome.error } };
    },
  };
}

export function rulesFileQuestion(rules: string): RoomQuestion<RulesFileCheckOutcome> {
  return {
    ask: { kind: 'rules-file', rules },
    message: (runId) => ({ type: RULES_FILE_ASK, runId, rules }),
    readAnswer(data) {
      const result = readRulesFileResult(data);
      if (result === null) return null;
      const { runId, outcome } = result;
      return { runId, outcome: outcome.ok ? outcome.rulesFile : { kind: 'failed', error: outcome.error } };
    },
  };
}
