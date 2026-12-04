/**
 * A whole number as a text asks for it — how a count or a time reaches
 * one of the room's own functions, which take one text. Digits and
 * nothing else: no sign, no fraction, no exponent, no space.
 */

const DIGITS = /^\d+$/;

/** The number `text` writes, or nothing when it writes none. A number too long to hold comes out as infinity. */
export function wholeNumberOf(text: string): number | undefined {
  return DIGITS.test(text) ? Number(text) : undefined;
}
