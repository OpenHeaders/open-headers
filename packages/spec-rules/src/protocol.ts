/**
 * The messages between a page and the rules' room — the whole of what
 * crosses the wall. Down (page → room): one text to check. Up (room →
 * page): the room saying it listens, and one result a text.
 *
 * The room is given a text and a format and nothing else: no workspace,
 * no variable, no credential, no call it can make back. A result is
 * findings or one sentence of failure. The page reads what comes up as
 * a stranger's text (`./received-findings`); the room reads what comes
 * down through {@link readLintMessage}.
 */

import * as v from 'valibot';
import { RULED_FORMATS, type RuledFormat, type RuleFinding } from './finding';

export const RULES_READY = 'spec-rules.ready';
export const RULES_LINT = 'spec-rules.lint';
export const RULES_RESULT = 'spec-rules.result';

export interface RulesReadyMessage {
  type: typeof RULES_READY;
}

export interface RulesLintMessage {
  type: typeof RULES_LINT;
  /** The page's name for this run; the result carries it back. */
  runId: string;
  format: RuledFormat;
  text: string;
}

export type RulesResultMessage =
  | { type: typeof RULES_RESULT; runId: string; ok: true; findings: RuleFinding[] }
  | { type: typeof RULES_RESULT; runId: string; ok: false; error: string };

const LintMessageSchema = v.object({
  type: v.literal(RULES_LINT),
  runId: v.string(),
  format: v.picklist(RULED_FORMATS),
  text: v.string(),
});

/** A message that came down into the room, read as a text to check; `null` for anything else. */
export function readLintMessage(data: unknown): RulesLintMessage | null {
  const read = v.safeParse(LintMessageSchema, data);
  return read.success ? read.output : null;
}

/** Whether a message that came up is the room saying it listens. */
export function isRulesReadyMessage(data: unknown): data is RulesReadyMessage {
  return typeof data === 'object' && data !== null && 'type' in data && data.type === RULES_READY;
}
