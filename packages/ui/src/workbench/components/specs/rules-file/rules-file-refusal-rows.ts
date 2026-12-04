/**
 * A rules file's refusals as the rows of its tab's list — each with its
 * reason, what it is about, and its place in the text that was asked
 * about.
 *
 * A refusal says its place as a line counted from 0; a row's place is
 * that line's own text, from its first character that is not a space to
 * its end, so the underline sits under what is written there. A line
 * past the text's last is held to the last — a refusal is a stranger's
 * word, and a place is never drawn outside the text. A refusal of the
 * whole text has no place.
 *
 * A row keeps the reason as it is: the tab says it in the person's
 * language where it draws the row.
 */

import type { RulesFileRefusal, RulesFileRefusalReason } from '@openheaders/spec-rules/rules-file-refusal';
import type { SpecProblemPlace } from '../problems/spec-problem';
import { lineEnd, lineStarts } from '../problems/text-lines';

export interface RulesFileRefusalRow {
  reason: RulesFileRefusalReason;
  about: string | null;
  place: SpecProblemPlace | null;
}

const INDENT = new Set([' ', '\t']);

/** The text of a line: past its indent, or the whole line where it holds nothing else. */
function placeOfLine(text: string, starts: readonly number[], asked: number): SpecProblemPlace {
  const line = Math.min(asked, starts.length - 1);
  const end = lineEnd(text, starts, line);
  let start = starts[line];
  while (start < end && INDENT.has(text[start])) start += 1;
  return { start: start === end ? starts[line] : start, end, line: line + 1 };
}

/** Rows read best top to bottom: a refusal of the whole text first, then by place. */
function byPlace(a: RulesFileRefusalRow, b: RulesFileRefusalRow): number {
  return (a.place?.start ?? -1) - (b.place?.start ?? -1);
}

export function rulesFileRefusalRows(text: string, refusals: readonly RulesFileRefusal[]): RulesFileRefusalRow[] {
  const starts = lineStarts(text);
  return refusals
    .map(
      (refusal): RulesFileRefusalRow => ({
        reason: refusal.reason,
        about: refusal.about,
        place: refusal.line === null ? null : placeOfLine(text, starts, refusal.line),
      }),
    )
    .sort(byPlace);
}
