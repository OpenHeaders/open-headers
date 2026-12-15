/**
 * The application menu's keys that follow the Keymap.
 *
 * Five menu items mirror an action the Keymap binds: New…, New Tab,
 * Import…, Close Tab and Settings…. Their chords are the renderer's to
 * resolve — the active preset, the host's defaults, a person's rebind —
 * so it reports them over `oh:menu-shortcuts:apply` at every change,
 * and main keeps the last report for every menu it builds. Until a
 * report lands, the desktop app's default chords stand in.
 *
 * A menu registers its rebuild here; the module never imports it back.
 */

import type { MenuShortcutId, MenuShortcuts } from '@openheaders/core/capabilities';
import { ipcMain, type MenuItemConstructorOptions } from 'electron';
import { chordToAccelerator } from './chord-accelerator';

const CHANNEL = 'oh:menu-shortcuts:apply';

const DESKTOP_DEFAULTS: MenuShortcuts = {
  newItem: 'mod+n',
  newTab: 'mod+t',
  import: 'mod+o',
  closeTab: 'mod+w',
  settings: 'mod+,',
};

let shortcuts: MenuShortcuts = DESKTOP_DEFAULTS;

const changeListeners = new Set<() => void>();

/** The key a mirrored menu item takes now: none for an action with no chord, or with one a menu cannot take. */
export function menuShortcut(id: MenuShortcutId): Pick<MenuItemConstructorOptions, 'accelerator'> {
  const accelerator = chordToAccelerator(shortcuts[id]);
  return accelerator === undefined ? {} : { accelerator };
}

/** A menu registers its rebuild; it runs at every report that changes a chord. */
export function onMenuShortcutsChange(listener: () => void): void {
  changeListeners.add(listener);
}

function sameShortcuts(a: MenuShortcuts, b: MenuShortcuts): boolean {
  return (
    a.newItem === b.newItem &&
    a.newTab === b.newTab &&
    a.import === b.import &&
    a.closeTab === b.closeTab &&
    a.settings === b.settings
  );
}

/** The renderer's report of the Keymap's live chords. */
export function applyMenuShortcuts(next: MenuShortcuts): void {
  if (sameShortcuts(shortcuts, next)) return;
  shortcuts = next;
  for (const listener of changeListeners) listener();
}

function readReport(raw: unknown): MenuShortcuts | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const fields = new Map<string, unknown>(Object.entries(raw));
  const chord = (id: MenuShortcutId): string | null => {
    const value = fields.get(id);
    return typeof value === 'string' ? value : null;
  };
  const newItem = chord('newItem');
  const newTab = chord('newTab');
  const importChord = chord('import');
  const closeTab = chord('closeTab');
  const settings = chord('settings');
  if (newItem === null || newTab === null || importChord === null || closeTab === null || settings === null) {
    return null;
  }
  return { newItem, newTab, import: importChord, closeTab, settings };
}

export function installMenuShortcutsHandler(): void {
  ipcMain.handle(CHANNEL, (_event, raw: unknown) => {
    const report = readReport(raw);
    if (report) applyMenuShortcuts(report);
  });
}
