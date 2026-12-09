/**
 * How far a spec's text may unfold before the rules take it.
 *
 * The engine's parser unfolds every alias of a YAML text into a copy of
 * its own and has no bound: a dozen lines of parts that each name the
 * part before can stand for billions of values, and the parser builds
 * them all. A spec's text is a stranger's, so it is counted first
 * (`./unfolded-size`) and one past the bound is never handed over.
 *
 * Only an anchor gives an alias something to stand for, and an anchor
 * is written with one mark. A text without the mark is not counted:
 * nothing in it unfolds, and counting it would read it a second time
 * for nothing — a fifth of the whole check on the largest spec
 * measured.
 */

import { unfoldsPast } from './unfolded-size';

/**
 * About ten times what the largest spec measured holds (5000 operations,
 * 3.4 MB, 285,000 values). A text at the bound costs the engine a few
 * seconds and under a hundred megabytes.
 */
export const MAX_SPEC_PLACES = 3_000_000;

export const SPEC_UNFOLDS_TOO_FAR_MESSAGE = `The text's aliases unfold to more than ${MAX_SPEC_PLACES.toLocaleString('en-US')} values`;

/** The mark a YAML text names a part with. */
const ANCHOR_MARK = '&';

/** Whether the engine's parser would unfold this text past what the rules take. */
export function specUnfoldsTooFar(text: string): boolean {
  return text.includes(ANCHOR_MARK) && unfoldsPast(text, MAX_SPEC_PLACES);
}
