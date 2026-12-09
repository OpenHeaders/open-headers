/**
 * The panel's chord for reloading the page it inspects.
 *
 * It is a keymap binding (`keyboard.devpanel.reloadPage`, Settings →
 * Keymap): read at event time, so a rebind is live without a reload, and
 * matched through the keymap's own reader. A press is left alone while a
 * field or an editor has focus — the default types a character — and
 * while the panel has no page to reload.
 */

import '@openheaders/ui/workbench/settings/schema/keyboard-devpanel';
import { buildChordsFromEvent, useChordLabel } from '@openheaders/ui/workbench/hooks/useWorkspaceShortcuts';
import { get as getSetting } from '@openheaders/ui/workbench/settings/store';
import { useEffect, useRef } from 'react';

const RELOAD_PAGE_SETTING = 'keyboard.devpanel.reloadPage';

function isInputFocused(): boolean {
  const el = document.activeElement;
  if (!el) return false;
  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if ((el as HTMLElement).isContentEditable) return true;
  // Monaco with EditContext focuses a plain <div>, neither a form
  // control nor contentEditable.
  return el.closest('.monaco-editor') !== null;
}

/**
 * Bind the chord to `onReload` for as long as the caller is mounted;
 * `null` while there is no page to reload. Says the chord as this
 * platform writes it — live: a rebind repaints it. Empty when unbound.
 */
export function useReloadPageShortcut(onReload: (() => void) | null): string {
  const onReloadRef = useRef(onReload);
  onReloadRef.current = onReload;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      const reload = onReloadRef.current;
      if (!reload || isInputFocused()) return;
      const chord = getSetting(RELOAD_PAGE_SETTING);
      if (chord === '' || !buildChordsFromEvent(event).includes(chord)) return;
      event.preventDefault();
      reload();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  return useChordLabel(RELOAD_PAGE_SETTING);
}
