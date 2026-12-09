/**
 * Why a rule's `given` is refused — a closed list of reasons and the
 * character of the `given` the reading stopped at.
 *
 * A reason is a fact for whoever shows it, never a sentence: the page
 * and the command line each say it in their own words.
 */

export const GIVEN_FAULTS = [
  /** It does not begin at the document's root (`$`). */
  'no-root',
  /** It is longer than a `given` may be. */
  'too-long',
  /** A step of the path is none of the steps a `given` may take. */
  'unknown-step',
  /** A quoted name is not closed, or holds a backslash or a line break. */
  'open-name',
  /** A filter is not closed, or text follows where the path should end. */
  'unclosed',
  /** A filter calls something. */
  'call',
  /** A filter reaches a member by anything but a name or an index. */
  'computed-member',
  /** A name that reaches an object's own machinery. */
  'refused-name',
  /** A filter holds a word or a mark its grammar does not know. */
  'unknown-word',
  /** A filter is nested deeper than a `given` may be. */
  'too-deep',
] as const;

export type GivenFaultKind = (typeof GIVEN_FAULTS)[number];

export interface GivenFault {
  kind: GivenFaultKind;
  /** The character of the `given` the reading stopped at, counted from 0. */
  at: number;
}

/** A reading that stopped; caught where the reading began and nowhere else. */
export class GivenStop extends Error {
  constructor(readonly fault: GivenFault) {
    super(fault.kind);
  }
}
