/**
 * The rules' findings as problems of the text they were found in.
 *
 * A finding says its place as a line and a character in that line, both
 * counted from 0, in the text that was sent to be checked; a problem's
 * place is offsets in that same text. A spot past the end of its line
 * or of the text is held to the end — a finding is a stranger's word,
 * and a place is never drawn outside the text.
 *
 * Only an OpenAPI or AsyncAPI text has rules.
 */

import type { SpecFormat } from '@openheaders/core/types';
import type { RuledFormat, RuleFinding, TextSpot } from '@openheaders/spec-rules/finding';
import type { SpecProblem } from './spec-problem';

/** The rules a spec of this format is checked against; `null` for a format with none. */
export function ruledFormatOf(format: SpecFormat): RuledFormat | null {
  if (format === 'openapi-3.0' || format === 'openapi-3.1') return 'openapi';
  return format === 'asyncapi' ? 'asyncapi' : null;
}

/** Where each line of `text` starts. */
function lineStarts(text: string): number[] {
  const starts = [0];
  for (let at = text.indexOf('\n'); at !== -1; at = text.indexOf('\n', at + 1)) starts.push(at + 1);
  return starts;
}

function offsetOf(text: string, starts: readonly number[], spot: TextSpot): number {
  if (spot.line >= starts.length) return text.length;
  const lineEnd = spot.line + 1 < starts.length ? starts[spot.line + 1] - 1 : text.length;
  return Math.min(starts[spot.line] + spot.character, lineEnd);
}

/** Rows read best top to bottom: a finding of the whole document first, then by place. */
function byPlace(a: SpecProblem, b: SpecProblem): number {
  return (a.place?.start ?? -1) - (b.place?.start ?? -1);
}

export function ruleProblems(text: string, findings: readonly RuleFinding[]): SpecProblem[] {
  const starts = lineStarts(text);
  return findings
    .map((finding): SpecProblem => {
      const { span } = finding;
      const source = { rule: finding.rule };
      if (span === null) return { severity: finding.grade, source, message: finding.message, place: null };
      const start = offsetOf(text, starts, span.start);
      return {
        severity: finding.grade,
        source,
        message: finding.message,
        place: {
          start,
          end: Math.max(start, offsetOf(text, starts, span.end)),
          line: Math.min(span.start.line, starts.length - 1) + 1,
        },
      };
    })
    .sort(byPlace);
}
