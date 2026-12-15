import type { MenuShortcuts } from '@openheaders/core/capabilities';
import { ipcMain } from 'electron';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  applyMenuShortcuts,
  installMenuShortcutsHandler,
  menuShortcut,
  onMenuShortcutsChange,
} from '@/main/bootstrap/menu-shortcuts';

const DEFAULTS: MenuShortcuts = {
  newItem: 'mod+n',
  newTab: 'mod+t',
  import: 'mod+o',
  closeTab: 'mod+w',
  settings: 'mod+,',
};

/** The renderer's report as it arrives on the channel. */
function report(raw: unknown): void {
  const handle = vi.spyOn(ipcMain, 'handle');
  installMenuShortcutsHandler();
  const call = handle.mock.calls.at(-1);
  if (!call) throw new Error('no handler was installed');
  expect(call[0]).toBe('oh:menu-shortcuts:apply');
  Reflect.apply(call[1], undefined, [{}, raw]);
}

describe('the menu keys that follow the Keymap', () => {
  afterEach(() => {
    applyMenuShortcuts(DEFAULTS);
    vi.restoreAllMocks();
  });

  it('stand on the desktop app’s default chords until a report lands', () => {
    expect(menuShortcut('newItem')).toEqual({ accelerator: 'CommandOrControl+N' });
    expect(menuShortcut('newTab')).toEqual({ accelerator: 'CommandOrControl+T' });
    expect(menuShortcut('import')).toEqual({ accelerator: 'CommandOrControl+O' });
    expect(menuShortcut('closeTab')).toEqual({ accelerator: 'CommandOrControl+W' });
    expect(menuShortcut('settings')).toEqual({ accelerator: 'CommandOrControl+,' });
  });

  it('take the reported chord, and none for an action with no chord or with one a person types', () => {
    applyMenuShortcuts({ ...DEFAULTS, newTab: 'mod+shift+y', import: '', closeTab: 'shift+w' });
    expect(menuShortcut('newTab')).toEqual({ accelerator: 'CommandOrControl+Shift+Y' });
    expect(menuShortcut('import')).toEqual({});
    expect(menuShortcut('closeTab')).toEqual({});
    expect(menuShortcut('newItem')).toEqual({ accelerator: 'CommandOrControl+N' });
  });

  it('rebuild a registered menu at a report that changes a chord, and at no other', () => {
    const rebuild = vi.fn();
    onMenuShortcutsChange(rebuild);
    applyMenuShortcuts({ ...DEFAULTS });
    expect(rebuild).not.toHaveBeenCalled();
    applyMenuShortcuts({ ...DEFAULTS, closeTab: 'alt+w' });
    expect(rebuild).toHaveBeenCalledOnce();
    applyMenuShortcuts({ ...DEFAULTS, closeTab: 'alt+w' });
    expect(rebuild).toHaveBeenCalledOnce();
  });

  it('answer the renderer’s channel', () => {
    report({ ...DEFAULTS, settings: 'mod+alt+,' });
    expect(menuShortcut('settings')).toEqual({ accelerator: 'CommandOrControl+Alt+,' });
  });

  it('keep the last chords at a report that is not whole', () => {
    applyMenuShortcuts({ ...DEFAULTS, newTab: 'mod+shift+y' });
    report({ newItem: 'mod+j' });
    report({ ...DEFAULTS, newTab: 7 });
    report('mod+j');
    report(null);
    expect(menuShortcut('newItem')).toEqual({ accelerator: 'CommandOrControl+N' });
    expect(menuShortcut('newTab')).toEqual({ accelerator: 'CommandOrControl+Shift+Y' });
  });
});
