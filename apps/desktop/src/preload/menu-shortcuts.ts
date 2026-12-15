/**
 * `oh.menuShortcuts.apply(shortcuts)` — hand main the Keymap's live
 * chords for the application menu's items that mirror a Keymap action.
 * Backs the renderer's `applyMenuShortcuts` capability.
 */

import type { MenuShortcuts } from '@openheaders/core/capabilities';
import { ipcRenderer } from 'electron';

const CHANNEL = 'oh:menu-shortcuts:apply';

export const menuShortcuts = {
  apply(shortcuts: MenuShortcuts): Promise<void> {
    return ipcRenderer.invoke(CHANNEL, shortcuts) as Promise<void>;
  },
};
