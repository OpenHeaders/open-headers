/**
 * The filter box's keyboard chords — one per match toggle, live while
 * the box has focus.
 *
 * They are stored in the keymap's chord form and go through the
 * keymap's own reader and writer: a press is read by the key's place on
 * the keyboard (on a Mac, Option with a letter types another character,
 * so the typed character alone would never match), and a chord is
 * written as the platform writes it — `⌥C` on a Mac, `Alt+C` elsewhere.
 */

import { buildChordsFromEvent, formatChord } from '@openheaders/ui/workbench/hooks/useWorkspaceShortcuts';
import type { TextMatchConfig } from '../data/text-match';

type FilterToggle = keyof TextMatchConfig;

const FILTER_TOGGLE_CHORDS: Readonly<Record<FilterToggle, string>> = {
  matchCase: 'alt+c',
  wholeWord: 'alt+w',
  regexMode: 'alt+r',
};

const FILTER_TOGGLES = Object.keys(FILTER_TOGGLE_CHORDS) as FilterToggle[];

/** The toggle a key press asks for; `null` for any other press. */
export function filterToggleForKey(event: KeyboardEvent): FilterToggle | null {
  const pressed = buildChordsFromEvent(event);
  return FILTER_TOGGLES.find((toggle) => pressed.includes(FILTER_TOGGLE_CHORDS[toggle])) ?? null;
}

/** A toggle's chord as this platform writes it. */
export function filterToggleShortcut(toggle: FilterToggle): string {
  return formatChord(FILTER_TOGGLE_CHORDS[toggle]);
}
