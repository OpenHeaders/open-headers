/**
 * empty-block — how many places the block of an open, empty container
 * takes in its list (`rows/row-places.ts`).
 *
 * The block reads its title, a sentence, and a button for each thing the
 * person may add. Its height is a whole number of rows whatever the
 * sidebar's width — what does not fit is cut, never wrapped — so a tree's
 * walk says it from what the block will hold, and nothing is measured.
 */

export const BLOCK_PLACES = {
  /** The title, the sentence and the buttons. */
  withButtons: 4,
  /** The title and the sentence, for a block that offers nothing to add. */
  sentenceAlone: 3,
} as const;

export interface EmptyBlockHolds {
  /** The person may add something: the block draws a button for it. */
  readonly buttons: boolean;
  readonly sentence: boolean;
}

export function emptyBlockPlaces({ buttons, sentence }: EmptyBlockHolds): number {
  if (buttons) return BLOCK_PLACES.withButtons;
  return sentence ? BLOCK_PLACES.sentenceAlone : 1;
}

/** The places an empty block takes under a collection, and under a folder, of one tree. */
export interface EmptyBlockPlaces {
  readonly collection: number;
  readonly folder: number;
}

/** A block's places as its row carries them: nothing for a block of one place, as for any other row. */
export function blockPlaces(places: number): { readonly places?: number } {
  return places > 1 ? { places } : {};
}
