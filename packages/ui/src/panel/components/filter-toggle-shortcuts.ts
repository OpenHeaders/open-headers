/**
 * The filter box's keyboard chords — one per match toggle, live while
 * the box has focus.
 *
 * They are keymap bindings (`keyboard.filter.*`, Settings → Keymap), so
 * a person can rebind or unbind them, and the box declares them on the
 * page's keymap as its own: a press in the box is offered to them ahead
 * of the page's bindings. It is read by the key's place on the keyboard
 * (on a Mac, Option with a letter types another character, so the typed
 * character alone would never match), and a chord is written as the
 * platform writes it — `⌥C` on a Mac, `Alt+C` elsewhere.
 */

import '@openheaders/ui/workbench/settings/schema/keyboard-filter';
import type { KeymapBinding } from '@openheaders/ui/shared/keyboard';
import { useChordLabel } from '@openheaders/ui/workbench/hooks/useWorkspaceShortcuts';
import { get as getSetting } from '@openheaders/ui/workbench/settings/store';
import type { TextMatchConfig } from '../data/text-match';

export type FilterToggle = keyof TextMatchConfig;

const FILTER_TOGGLE_SETTINGS = {
  matchCase: 'keyboard.filter.matchCase',
  wholeWord: 'keyboard.filter.wholeWord',
  regexMode: 'keyboard.filter.regex',
} as const;

const FILTER_TOGGLES = Object.keys(FILTER_TOGGLE_SETTINGS) as FilterToggle[];

/** The toggles' chords as bindings of a filter box; a toggle left
 *  unbound answers no press. */
export function filterToggleBindings(onToggle: (toggle: FilterToggle) => void): KeymapBinding[] {
  return FILTER_TOGGLES.map((toggle) => ({
    chord: () => getSetting(FILTER_TOGGLE_SETTINGS[toggle]),
    run: () => onToggle(toggle),
  }));
}

/** Each toggle's chord as this platform writes it — live: a rebind
 *  repaints it. Empty for a toggle left unbound. */
export function useFilterToggleShortcuts(): Readonly<Record<FilterToggle, string>> {
  const matchCase = useChordLabel(FILTER_TOGGLE_SETTINGS.matchCase);
  const wholeWord = useChordLabel(FILTER_TOGGLE_SETTINGS.wholeWord);
  const regexMode = useChordLabel(FILTER_TOGGLE_SETTINGS.regexMode);
  return { matchCase, wholeWord, regexMode };
}
