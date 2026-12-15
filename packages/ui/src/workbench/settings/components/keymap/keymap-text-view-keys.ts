/**
 * keymap-text-view-keys — the keys every host keeps for a text and for
 * the view, for the Keymap pane.
 *
 * Cut, copy, paste, select all, undo and redo are a field's own keys
 * and the zoom keys the window's, in a browser tab and in the desktop
 * app alike. A press with the command key held is never the field's
 * own, so an action bound to one of these chords runs in place of the
 * key wherever the action is live, with the focus in a field too; a
 * chord no action holds stays the host's. The pane says which, on the
 * row and in the lookup.
 *
 * The table is kept by hand like the tables beside it, as a press of
 * each key reads on a US keyboard. Zoom In is the plus: every host
 * takes it with Shift, a browser on the same key with no Shift too.
 *
 * Chord strings use the store's canonical form (see
 * `buildChordsFromEvent`).
 */

import { getCurrentHost, type Host } from '../../../../shared/host-vocabulary';
import { isMac } from '../../../../shared/platform';

/** What a host does on a key of its own. */
export type TextViewKey =
  | 'cut'
  | 'copy'
  | 'paste'
  | 'selectAll'
  | 'undo'
  | 'redo'
  | 'zoomIn'
  | 'zoomOut'
  | 'actualSize';

/** The platforms that keep separate keys for a text. */
export type TextViewKeyPlatform = 'mac' | 'other';

type TextViewKeyTable = Readonly<Record<string, TextViewKey>>;

const ON_EVERY_PLATFORM: TextViewKeyTable = {
  'mod+x': 'cut',
  'mod+c': 'copy',
  'mod+v': 'paste',
  'mod+a': 'selectAll',
  'mod+z': 'undo',
  'mod+shift+z': 'redo',
  'mod+shift+=': 'zoomIn',
  'mod+-': 'zoomOut',
  'mod+0': 'actualSize',
};

const TEXT_VIEW_KEYS: Record<TextViewKeyPlatform, TextViewKeyTable> = {
  mac: ON_EVERY_PLATFORM,
  other: { ...ON_EVERY_PLATFORM, 'mod+y': 'redo' },
};

const IN_A_BROWSER: TextViewKeyTable = { 'mod+=': 'zoomIn' };

const RUNNING_PLATFORM: TextViewKeyPlatform = isMac ? 'mac' : 'other';

/**
 * What the host does on `chord`, or `null` when the chord is none of
 * its text and view keys. `host` and `platform` are injectable for
 * tests; they default to the running ones.
 */
export function textViewKeyOn(
  chord: string,
  host: Host = getCurrentHost(),
  platform: TextViewKeyPlatform = RUNNING_PLATFORM,
): TextViewKey | null {
  const key = TEXT_VIEW_KEYS[platform][chord] ?? null;
  if (key !== null || host === 'desktop') return key;
  return IN_A_BROWSER[chord] ?? null;
}
