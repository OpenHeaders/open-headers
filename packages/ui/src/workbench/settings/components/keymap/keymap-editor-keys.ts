/**
 * keymap-editor-keys — the code editor's own keys on the chords the
 * Keymap's defaults reach, for the Keymap pane.
 *
 * In a code editor a chord the Keymap binds runs ahead of the editor's
 * own key, so an action bound to one of these chords takes that key
 * from the editor; a chord no action holds stays the editor's. The
 * pane says which, on the row and in the lookup.
 *
 * The table is the editor library's, kept by hand like the reserved
 * tables beside it: each entry was measured on a page running the
 * library at `EDITOR_KEYS_MEASURED_ON`. A suite holds that version to
 * the installed one, so a library change asks for a new measure.
 *
 * Chord strings use the store's canonical form (see
 * `buildChordsFromEvent`).
 */

import { isLinux, isMac } from '../../../../shared/platform';
import type { SettingDef } from '../../types';
import { scopesOf } from './keymap-conflicts';

/** The editor's own use of a chord. */
export type EditorKeyAction = 'twoKeyShortcuts' | 'outdentLine' | 'indentLine' | 'blockComment' | 'wholeWord';

/** The platforms the editor keeps separate key tables for. */
export type EditorKeyPlatform = 'mac' | 'windows' | 'linux';

/** The editor library version the table was measured on. */
export const EDITOR_KEYS_MEASURED_ON = '0.55.1';

type EditorKeyTable = Readonly<Record<string, EditorKeyAction>>;

const ON_EVERY_PLATFORM: EditorKeyTable = {
  'mod+k': 'twoKeyShortcuts',
  'mod+[': 'outdentLine',
  'mod+]': 'indentLine',
};

const EDITOR_KEYS: Record<EditorKeyPlatform, EditorKeyTable> = {
  mac: { ...ON_EVERY_PLATFORM, 'shift+alt+a': 'blockComment' },
  windows: { ...ON_EVERY_PLATFORM, 'shift+alt+a': 'blockComment', 'alt+w': 'wholeWord' },
  linux: { ...ON_EVERY_PLATFORM, 'mod+shift+a': 'blockComment', 'alt+w': 'wholeWord' },
};

// The editor's own reading of the platform: anything that is neither a
// Mac nor Linux takes its Windows keys.
const RUNNING_PLATFORM: EditorKeyPlatform = isMac ? 'mac' : isLinux ? 'linux' : 'windows';

/**
 * The editor's own use of `chord`, or `null` when it has none on this
 * table. `platform` is injectable for tests; it defaults to the running
 * one.
 */
export function editorKeyOn(chord: string, platform: EditorKeyPlatform = RUNNING_PLATFORM): EditorKeyAction | null {
  return EDITOR_KEYS[platform][chord] ?? null;
}

/** The subcategory of the editor's own rebindable keys: find, replace, format. */
const EDITOR_OWN_SUBCATEGORY = 'workbench-editor';

/**
 * Whether a row's action is one the page's keymap runs with the focus
 * in a code editor: an action of a surface that mounts one — the
 * workbench, the DevTools panel — and not a key of the editor's own.
 */
export function runsOverCodeEditor(def: SettingDef): boolean {
  if (def.subcategory === EDITOR_OWN_SUBCATEGORY) return false;
  return scopesOf(def).some((scope) => scope === 'workbench' || scope === 'devpanel');
}
