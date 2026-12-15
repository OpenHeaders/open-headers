/**
 * The host's own menu follows the Keymap: the workbench hands the host
 * the live chord of every menu item that mirrors a Keymap action, at
 * mount and at every rebind. A host with no menu of its own declares
 * no `applyMenuShortcuts` capability, and nothing is read or sent.
 */

import { getCapability } from '@openheaders/core/capabilities';
import { useEffect } from 'react';
import { get as getSetting, subscribeKey } from '../settings/store';
import type { SettingKey } from '../settings/types';
import { MENU_SHORTCUT_SETTINGS, readMenuShortcuts, sameMenuShortcuts } from './menu-shortcuts';

function readChord(settingKey: SettingKey): string {
  const value = getSetting(settingKey);
  return typeof value === 'string' ? value : '';
}

export function useMenuShortcutsReport(): void {
  useEffect(() => {
    const apply = getCapability('applyMenuShortcuts');
    if (!apply) return;
    let sent = readMenuShortcuts(readChord);
    apply(sent);
    const report = (): void => {
      const next = readMenuShortcuts(readChord);
      if (sameMenuShortcuts(sent, next)) return;
      sent = next;
      apply(next);
    };
    const unsubscribes = Object.values(MENU_SHORTCUT_SETTINGS).map((settingKey) => subscribeKey(settingKey, report));
    return () => {
      for (const unsubscribe of unsubscribes) unsubscribe();
    };
  }, []);
}
