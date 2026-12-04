/**
 * The messages between a page and the rules' room — the whole of what
 * crosses the wall. Down (page → room): one text to check, or the
 * workspace's rules file to be read by itself. Up (room → page): the
 * room saying it listens, and one result an ask.
 *
 * The room is given a text, a format and the workspace's rules file as
 * text, and nothing else: no workspace, no variable, no credential, no
 * call it can make back. An ask about the rules file alone hands it
 * less: the rules text, with no spec's text and no format. A text's
 * result is the findings with how the check stood to the rules file, a
 * rules file's is how the file stands, and either is one sentence of
 * failure instead. The page reads what comes up as a stranger's text
 * (`./received-findings`, `./received-rules-file-result`); the room
 * reads what comes down through {@link readLintMessage} and
 * {@link readRulesFileAskMessage}.
 */

import * as v from 'valibot';
import { RULED_FORMATS, type RuledFormat, type RuleFinding } from './finding';
import type { GivenRulesFileStanding, RulesFileStanding } from './rules-file-refusal';

export const RULES_READY = 'spec-rules.ready';
export const RULES_LINT = 'spec-rules.lint';
export const RULES_RESULT = 'spec-rules.result';
export const RULES_FILE_ASK = 'spec-rules.rules-file';
export const RULES_FILE_RESULT = 'spec-rules.rules-file-result';

export interface RulesReadyMessage {
  type: typeof RULES_READY;
}

export interface RulesLintMessage {
  type: typeof RULES_LINT;
  /** The page's name for this run; the result carries it back. */
  runId: string;
  format: RuledFormat;
  text: string;
  /** The workspace's rules file as text; `null` where the workspace has none. */
  rules: string | null;
}

export type RulesResultMessage =
  | { type: typeof RULES_RESULT; runId: string; ok: true; findings: RuleFinding[]; rulesFile: RulesFileStanding }
  | { type: typeof RULES_RESULT; runId: string; ok: false; error: string };

export interface RulesFileAskMessage {
  type: typeof RULES_FILE_ASK;
  /** The page's name for this run; the result carries it back. */
  runId: string;
  /** The rules file as text, the only thing asked about. */
  rules: string;
}

export type RulesFileResultMessage =
  | { type: typeof RULES_FILE_RESULT; runId: string; ok: true; rulesFile: GivenRulesFileStanding }
  | { type: typeof RULES_FILE_RESULT; runId: string; ok: false; error: string };

const LintMessageSchema = v.object({
  type: v.literal(RULES_LINT),
  runId: v.string(),
  format: v.picklist(RULED_FORMATS),
  text: v.string(),
  rules: v.nullable(v.string()),
});

const RulesFileAskMessageSchema = v.object({
  type: v.literal(RULES_FILE_ASK),
  runId: v.string(),
  rules: v.string(),
});

/** A message that came down into the room, read as a text to check; `null` for anything else. */
export function readLintMessage(data: unknown): RulesLintMessage | null {
  const read = v.safeParse(LintMessageSchema, data);
  return read.success ? read.output : null;
}

/** A message that came down into the room, read as a rules file to be read by itself; `null` for anything else. */
export function readRulesFileAskMessage(data: unknown): RulesFileAskMessage | null {
  const read = v.safeParse(RulesFileAskMessageSchema, data);
  return read.success ? read.output : null;
}

/** Whether a message that came up is the room saying it listens. */
export function isRulesReadyMessage(data: unknown): data is RulesReadyMessage {
  return typeof data === 'object' && data !== null && 'type' in data && data.type === RULES_READY;
}
