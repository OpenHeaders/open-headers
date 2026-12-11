/**
 * The sizes a spec's card and a spec's page are drawn at, read from the
 * app's own size step (`editor-sizes`): the step's text, its smaller
 * text, a small control's height and a row's line. A surface says them
 * once, at its root, as variables its letters and its stylesheets read;
 * what the step has no size for — the room between two sections — is
 * the stylesheets' own.
 *
 * Every spec surface is drawn at one step, the tightest: its host
 * mounts it (`SPEC_SIZE_STEP`), and the surface reads what is mounted
 * (`useSpecSizeVars`).
 */

import type React from 'react';
import { centredLinePadding, type EditorSizeStep, type EditorSizes, useEditorSizes } from '../../editor-sizes';

export const SPEC_SIZE_STEP: Exclude<EditorSizeStep, 'regular'> = 'dense';

/** A line of a card, in text sizes. */
const LINE = 1.4;

/** The text of a card, where a style says it by name. */
export const SPEC_TEXT = 'var(--oh-spec-text)';
/** The smaller text of a card: its letters of code, its quiet words. */
export const SPEC_SMALL = 'var(--oh-spec-small)';

type SpecSizeVars = React.CSSProperties & { [name: `--oh-spec-${string}`]: string };

/** What a spec surface's root says of its sizes: the variables, and the text and the line everything under it starts from. */
export function specSizeVars(sizes: EditorSizes): SpecSizeVars {
  return {
    '--oh-spec-text': `${sizes.cellText}px`,
    '--oh-spec-small': `${sizes.headerActionText}px`,
    '--oh-spec-control': `${sizes.control}px`,
    '--oh-spec-row-pad': `${centredLinePadding(sizes.row, sizes.cellText, LINE)}px`,
    '--oh-spec-fact-pad': `${sizes.bandPadding}px`,
    fontSize: SPEC_TEXT,
    lineHeight: LINE,
  };
}

/** The sizes of the step mounted around a spec surface, for its root. */
export function useSpecSizeVars(): SpecSizeVars {
  return specSizeVars(useEditorSizes());
}
