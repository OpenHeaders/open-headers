/**
 * keymap-menu-keys — the keys the host's own menu keeps for itself, for
 * the Keymap pane.
 *
 * The desktop app's menu follows the Keymap on the items that mirror a
 * Keymap action; four more items have no Keymap row and a fixed key of
 * the menu's own. The page reads a press before the menu does, so an
 * action bound to one of those chords takes that key from the menu; a
 * chord no action holds stays the menu's. The pane says which, on the
 * row and in the lookup.
 *
 * The table is the menu's, kept by hand like the tables beside it; a
 * suite of the desktop app holds it to the menu as built. A key the
 * menu writes with Shift on a bracket is listed in both forms a press
 * of it reads as. Only a host with a menu of its own is asked: it
 * declares one by taking the Keymap's chords for it.
 *
 * Chord strings use the store's canonical form (see
 * `buildChordsFromEvent`).
 */

import { hasCapability } from '@openheaders/core/capabilities';
import { isMac } from '../../../../shared/platform';
import type { SettingDef } from '../../types';
import { scopesOf } from './keymap-conflicts';

/** The menu items that keep a key of their own. */
export type MenuKeyItem = 'newWindow' | 'closeWindow' | 'nextTab' | 'previousTab';

/** The platforms the menu keeps separate keys for. */
export type MenuKeyPlatform = 'mac' | 'other';

type MenuKeyTable = Readonly<Record<string, MenuKeyItem>>;

const ON_EVERY_PLATFORM: MenuKeyTable = {
  'mod+shift+n': 'newWindow',
  'mod+shift+w': 'closeWindow',
};

const MENU_KEYS: Record<MenuKeyPlatform, MenuKeyTable> = {
  mac: {
    ...ON_EVERY_PLATFORM,
    'mod+shift+]': 'nextTab',
    'mod+shift+}': 'nextTab',
    'mod+shift+[': 'previousTab',
    'mod+shift+{': 'previousTab',
  },
  other: { ...ON_EVERY_PLATFORM, 'mod+tab': 'nextTab', 'mod+shift+tab': 'previousTab' },
};

const RUNNING_PLATFORM: MenuKeyPlatform = isMac ? 'mac' : 'other';

/** The menu's own keys on a platform, chord by chord. */
export function menuKeyTable(platform: MenuKeyPlatform): MenuKeyTable {
  return MENU_KEYS[platform];
}

/**
 * The menu item that keeps `chord` for itself, or `null` when none
 * does. `platform` is injectable for tests; it defaults to the running
 * one.
 */
export function menuKeyOn(chord: string, platform: MenuKeyPlatform = RUNNING_PLATFORM): MenuKeyItem | null {
  return MENU_KEYS[platform][chord] ?? null;
}

/** The same, of the host the page runs in: none where the host has no menu of its own. */
export function hostMenuKeyOn(chord: string): MenuKeyItem | null {
  return hasCapability('applyMenuShortcuts') ? menuKeyOn(chord) : null;
}

/**
 * Whether a row's action runs in the window the menu belongs to: an
 * action of the workbench, a cross-surface one, a filter box's — and
 * not one of a surface that window never shows.
 */
export function runsUnderHostMenu(def: SettingDef): boolean {
  return scopesOf(def).some((scope) => scope === 'workbench' || scope === 'filter');
}
