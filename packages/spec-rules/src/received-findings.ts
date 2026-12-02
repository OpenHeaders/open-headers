/**
 * What came up from the rules' room, read as a stranger's text.
 *
 * The room runs an engine that builds code from the text it is given;
 * nothing it sends back is taken on trust. A result is read through one
 * schema — a value of another shape is no result at all — and what it
 * carries is bounded before a page holds it: so many findings, so long
 * a sentence, so long a rule name, and no control character a surface
 * that prints it would act on. A finding is plain text and a place; the
 * page draws it as text.
 */

import * as v from 'valibot';
import { RULE_GRADES, type RuleFinding } from './finding';
import { RULES_RESULT } from './protocol';

/** The most findings one result brings to a page; the rest are counted, not kept. */
export const MAX_FINDINGS = 2000;
export const MAX_MESSAGE_LENGTH = 2000;
export const MAX_RULE_LENGTH = 120;
export const MAX_RUN_ID_LENGTH = 64;

const SpotSchema = v.object({
  line: v.pipe(v.number(), v.integer(), v.minValue(0)),
  character: v.pipe(v.number(), v.integer(), v.minValue(0)),
});

const FindingSchema = v.object({
  rule: v.string(),
  grade: v.picklist(RULE_GRADES),
  message: v.string(),
  span: v.nullable(v.object({ start: SpotSchema, end: SpotSchema })),
});

const ResultSchema = v.variant('ok', [
  v.object({
    type: v.literal(RULES_RESULT),
    runId: v.pipe(v.string(), v.maxLength(MAX_RUN_ID_LENGTH)),
    ok: v.literal(true),
    findings: v.array(FindingSchema),
  }),
  v.object({
    type: v.literal(RULES_RESULT),
    runId: v.pipe(v.string(), v.maxLength(MAX_RUN_ID_LENGTH)),
    ok: v.literal(false),
    error: v.string(),
  }),
]);

export type ReceivedRulesOutcome =
  | {
      ok: true;
      findings: RuleFinding[];
      /** Findings past {@link MAX_FINDINGS}, left out. */
      leftOut: number;
    }
  | { ok: false; error: string };

export interface ReceivedRulesResult {
  runId: string;
  outcome: ReceivedRulesOutcome;
}

/** Whether a character is a C0 or C1 control character other than the tab and the line feed, or the delete character. */
function isControlCharacter(code: number): boolean {
  return (code < 0x20 && code !== 0x09 && code !== 0x0a) || (code >= 0x7f && code <= 0x9f);
}

function plainText(text: string, maxLength: number): string {
  let plain = '';
  for (const character of text.slice(0, maxLength)) {
    if (!isControlCharacter(character.codePointAt(0) ?? 0)) plain += character;
  }
  return plain;
}

/** The findings of a raw result, cut to the most a page holds before any of them is read. */
function boundFindings(data: unknown): { bounded: unknown; leftOut: number } {
  if (typeof data !== 'object' || data === null || !('findings' in data)) return { bounded: data, leftOut: 0 };
  const { findings } = data;
  if (!Array.isArray(findings) || findings.length <= MAX_FINDINGS) return { bounded: data, leftOut: 0 };
  return { bounded: { ...data, findings: findings.slice(0, MAX_FINDINGS) }, leftOut: findings.length - MAX_FINDINGS };
}

/** A message that came up from the room, read as a result; `null` for anything that is not one. */
export function readRulesResult(data: unknown): ReceivedRulesResult | null {
  const { bounded, leftOut } = boundFindings(data);
  const read = v.safeParse(ResultSchema, bounded);
  if (!read.success) return null;
  const result = read.output;
  if (!result.ok) {
    return { runId: result.runId, outcome: { ok: false, error: plainText(result.error, MAX_MESSAGE_LENGTH) } };
  }
  const findings = result.findings.map((finding) => ({
    rule: plainText(finding.rule, MAX_RULE_LENGTH),
    grade: finding.grade,
    message: plainText(finding.message, MAX_MESSAGE_LENGTH),
    span: finding.span,
  }));
  return { runId: result.runId, outcome: { ok: true, findings, leftOut } };
}
