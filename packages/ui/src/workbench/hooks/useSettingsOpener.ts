/**
 * useSettingsOpener — Settings as this shell opens it: a window over
 * the workbench, or a tab, as the person's setting says. Holds the
 * window's open state and the place it was asked to land on.
 */

import { useCallback, useState } from 'react';
import { get as getSetting } from '../settings/store';

/** Where Settings lands: one row, or a whole category. */
export interface SettingsTarget {
  settingKey?: string;
  categoryId?: string;
}

export interface SettingsOpener {
  settingsOpen: boolean;
  setSettingsOpen: (open: boolean) => void;
  settingsMaximized: boolean;
  settingsTarget: SettingsTarget;
  openSettings: (target?: SettingsTarget) => void;
  closeSettings: () => void;
}

export function useSettingsOpener(openSettingsTab: (target?: SettingsTarget) => void): SettingsOpener {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsMaximized, setSettingsMaximized] = useState(false);
  const [settingsTarget, setSettingsTarget] = useState<SettingsTarget>({});
  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  const openSettings = useCallback(
    (target?: SettingsTarget) => {
      const mode = getSetting('general.settingsOpenMode');
      setSettingsTarget(target ?? {});
      if (mode === 'tab') {
        openSettingsTab(target);
        return;
      }
      setSettingsMaximized(mode === 'modal-maximized');
      setSettingsOpen(true);
    },
    [openSettingsTab],
  );

  return { settingsOpen, setSettingsOpen, settingsMaximized, settingsTarget, openSettings, closeSettings };
}
