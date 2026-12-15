/**
 * The items of the host's own menu that mirror a Keymap action, and
 * the Keymap setting each follows. Pure: a chord reader in, the report
 * for the host out.
 */

import type { MenuShortcutId, MenuShortcuts } from '@openheaders/core/capabilities';
import type { SettingKey } from '../settings/types';

export const MENU_SHORTCUT_SETTINGS: Readonly<Record<MenuShortcutId, SettingKey>> = {
  newItem: 'keyboard.newRule',
  newTab: 'keyboard.newTab',
  import: 'keyboard.import',
  closeTab: 'keyboard.closeTab',
  settings: 'keyboard.openSettings',
};

/** The Keymap's chord for every mirrored item, as it stands now. */
export function readMenuShortcuts(readChord: (settingKey: SettingKey) => string): MenuShortcuts {
  return {
    newItem: readChord(MENU_SHORTCUT_SETTINGS.newItem),
    newTab: readChord(MENU_SHORTCUT_SETTINGS.newTab),
    import: readChord(MENU_SHORTCUT_SETTINGS.import),
    closeTab: readChord(MENU_SHORTCUT_SETTINGS.closeTab),
    settings: readChord(MENU_SHORTCUT_SETTINGS.settings),
  };
}

/** Whether two reports carry the same chords. */
export function sameMenuShortcuts(a: MenuShortcuts, b: MenuShortcuts): boolean {
  return (
    a.newItem === b.newItem &&
    a.newTab === b.newTab &&
    a.import === b.import &&
    a.closeTab === b.closeTab &&
    a.settings === b.settings
  );
}
