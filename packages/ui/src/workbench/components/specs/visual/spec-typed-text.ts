/**
 * What a field of a spec's page does with a text typed in it — said
 * once for the field a text is typed in (`SpecVisualInput`) and the one
 * with a set's known members under it (`SpecVisualKnown`).
 *
 * The spaces around a typed text are left out. No text, and one the
 * field's owner refuses, are never given; nor is the text the field
 * opened with, which would change nothing. A text never given is marked
 * unless it is the one the field opened with: a field that opens with
 * none stands unmarked until a text is typed.
 */

export interface SpecTypedText {
  /** The text to write, or null to keep the one that stands. */
  given: string | null;
  /** Whether the field marks the text as one it never gives. */
  marked: boolean;
}

/** What a field that opened with a text does with the one typed in it since. */
export function specTypedText(opened: string, typed: string, refuses?: (typed: string) => boolean): SpecTypedText {
  const next = typed.trim();
  const refused = next === '' || refuses?.(next) === true;
  const stands = next === opened;
  return { given: refused || stands ? null : next, marked: refused && !stands };
}
