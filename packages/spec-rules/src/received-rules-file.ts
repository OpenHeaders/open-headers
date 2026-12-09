/**
 * How a check stood to the workspace's rules file, as it came up from
 * the rules' room — read as a stranger's text, like the findings beside
 * it. A value of another shape is no standing at all; a refusal's
 * reason is one of the closed list, its line a whole number, and what
 * it is about is cut and made plain: it can be a key or a name out of
 * the rules file, or the engine's own sentence.
 */

import * as v from 'valibot';
import { plainText } from './plain-text';
import { RULES_FILE_REFUSALS, type RulesFileStanding } from './rules-file-refusal';

/** The most refusals a page holds; the room says a file with more by its first ones. */
export const MAX_RECEIVED_REFUSALS = 100;
export const MAX_REFUSAL_ABOUT_LENGTH = 500;

const RefusalSchema = v.object({
  reason: v.picklist(RULES_FILE_REFUSALS),
  about: v.nullable(v.string()),
  line: v.nullable(v.pipe(v.number(), v.integer(), v.minValue(0))),
});

const StandingSchema = v.variant('kind', [
  v.object({ kind: v.literal('none') }),
  v.object({ kind: v.literal('read') }),
  v.object({ kind: v.literal('refused'), refusals: v.array(RefusalSchema) }),
]);

/** The refusals of a raw standing, cut to the most a page holds before any of them is read. */
function boundRefusals(data: unknown): unknown {
  if (typeof data !== 'object' || data === null || !('refusals' in data)) return data;
  const { refusals } = data;
  if (!Array.isArray(refusals) || refusals.length <= MAX_RECEIVED_REFUSALS) return data;
  return { ...data, refusals: refusals.slice(0, MAX_RECEIVED_REFUSALS) };
}

/** A rules file's standing as it came up from the room; `null` for anything that is not one. */
export function readRulesFileStanding(data: unknown): RulesFileStanding | null {
  const read = v.safeParse(StandingSchema, boundRefusals(data));
  if (!read.success) return null;
  const standing = read.output;
  if (standing.kind !== 'refused') return standing;
  return {
    kind: 'refused',
    refusals: standing.refusals.map((refusal) => ({
      reason: refusal.reason,
      about: refusal.about === null ? null : plainText(refusal.about, MAX_REFUSAL_ABOUT_LENGTH),
      line: refusal.line,
    })),
  };
}
