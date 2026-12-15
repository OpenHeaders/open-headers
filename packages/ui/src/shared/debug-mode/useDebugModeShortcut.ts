/**
 * useDebugModeShortcut — the chord that toggles debug mode
 * (`inspection.cdpEnabled`) on every surface that mounts the
 * DebugModePill: popup, side panel, workbench, and the DevTools panel.
 * Turning it on is the caller's press — the control's own, so the chord
 * asks what its switch asks; turning it off is done here.
 *
 * It is declared on the page's keymap by the shared control, which is
 * what makes one binding reach all four surfaces. The chord is read live
 * from `keyboard.toggleDebugMode`, so rebinding in Settings → Keyboard
 * takes effect without a reload.
 *
 * Inert where the host can't drive the debugging protocol.
 */

import { hasCapability } from '@openheaders/core/capabilities';
import { useKeymapBindings } from '@openheaders/ui/shared/keyboard';
import { get as getSetting, set as setSetting } from '@openheaders/ui/workbench/settings/store';

function readToggleChord(): string {
  try {
    const value = getSetting('keyboard.toggleDebugMode');
    return typeof value === 'string' ? value : '';
  } catch {
    return '';
  }
}

export function useDebugModeShortcut(turnOn: () => void): void {
  useKeymapBindings([
    {
      chord: readToggleChord,
      when: () => hasCapability('cdpInspection'),
      run: () => {
        if (getSetting('inspection.cdpEnabled')) setSetting('inspection.cdpEnabled', false);
        else turnOn();
      },
    },
  ]);
}
