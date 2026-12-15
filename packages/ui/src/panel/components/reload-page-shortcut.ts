/**
 * The panel's chord for reloading the page it inspects.
 *
 * It is a keymap binding (`keyboard.devpanel.reloadPage`, Settings →
 * Keymap), declared on the page's keymap: read at the press, so a rebind
 * is live without a reload, and quiet while the panel has no page to
 * reload.
 */

import '@openheaders/ui/workbench/settings/schema/keyboard-devpanel';
import { useKeymapBindings } from '@openheaders/ui/shared/keyboard';
import { useChordLabel } from '@openheaders/ui/workbench/hooks/useWorkspaceShortcuts';
import { get as getSetting } from '@openheaders/ui/workbench/settings/store';

const RELOAD_PAGE_SETTING = 'keyboard.devpanel.reloadPage';

/**
 * Bind the chord to `onReload` for as long as the caller is mounted;
 * `null` while there is no page to reload. Says the chord as this
 * platform writes it — live: a rebind repaints it. Empty when unbound.
 */
export function useReloadPageShortcut(onReload: (() => void) | null): string {
  useKeymapBindings([
    {
      chord: () => getSetting(RELOAD_PAGE_SETTING),
      when: () => onReload !== null,
      run: () => onReload?.(),
    },
  ]);

  return useChordLabel(RELOAD_PAGE_SETTING);
}
