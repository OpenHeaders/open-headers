/**
 * The host's own menu follows the Keymap: which setting each mirrored
 * menu item reads, the report the workbench hands a host that declares
 * the capability — at mount and at a rebind, and to no other host — and
 * the rule that keeps a menu command for the page quiet under a modal
 * dialog.
 */

import '@openheaders/ui/workbench/settings/schema/keyboard';
import type { MenuShortcuts } from '@openheaders/core/capabilities';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { setCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import { menuCommandIsQuiet } from '@openheaders/ui/workbench/host-menu/menu-command-reach';
import { readMenuShortcuts, sameMenuShortcuts } from '@openheaders/ui/workbench/host-menu/menu-shortcuts';
import { useMenuShortcutsReport } from '@openheaders/ui/workbench/host-menu/use-menu-shortcuts-report';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  initSettingsStore,
  set as storeSet,
} from '@openheaders/ui/workbench/settings/store';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

class MemoryDictStorage implements DictStorage {
  state = new Map<SettingScope, Record<string, unknown>>();

  async load(scope: SettingScope): Promise<Record<string, unknown>> {
    return { ...(this.state.get(scope) ?? {}) };
  }

  async save(scope: SettingScope, values: Record<string, unknown>): Promise<void> {
    this.state.set(scope, { ...values });
  }

  subscribe(): () => void {
    return () => {};
  }
}

const DESKTOP_DEFAULTS: MenuShortcuts = {
  newItem: 'mod+n',
  newTab: 'mod+t',
  import: 'mod+o',
  closeTab: 'mod+w',
  settings: 'mod+,',
};

async function initStore(host: 'desktop' | 'extension'): Promise<void> {
  setCurrentHost(host);
  configureSettingsStorage(new MemoryDictStorage());
  await initSettingsStore();
}

/** A host that declares a menu of its own; the reports it was handed. */
function declareMenu(): MenuShortcuts[] {
  const reports: MenuShortcuts[] = [];
  registerCapability('applyMenuShortcuts', (shortcuts) => {
    reports.push(shortcuts);
  });
  return reports;
}

beforeEach(() => {
  __resetStoreForTests();
});

afterEach(() => {
  cleanup();
  unregisterCapability('applyMenuShortcuts');
  setCurrentHost('extension');
  __resetStoreForTests();
  document.body.replaceChildren();
});

describe('the menu items that mirror a Keymap action', () => {
  it('read New…, New Tab, Import…, Close Tab and Settings… from the Keymap’s own settings', () => {
    const asked: string[] = [];
    const shortcuts = readMenuShortcuts((settingKey) => {
      asked.push(settingKey);
      return `chord of ${settingKey}`;
    });
    expect(shortcuts).toEqual({
      newItem: 'chord of keyboard.newRule',
      newTab: 'chord of keyboard.newTab',
      import: 'chord of keyboard.import',
      closeTab: 'chord of keyboard.closeTab',
      settings: 'chord of keyboard.openSettings',
    });
    expect(asked).toHaveLength(5);
  });

  it('tell two reports apart by any one chord', () => {
    expect(sameMenuShortcuts(DESKTOP_DEFAULTS, { ...DESKTOP_DEFAULTS })).toBe(true);
    expect(sameMenuShortcuts(DESKTOP_DEFAULTS, { ...DESKTOP_DEFAULTS, settings: '' })).toBe(false);
  });
});

describe('the workbench’s report to a host with a menu of its own', () => {
  it('hands over the live chords at mount: the desktop app’s defaults', async () => {
    await initStore('desktop');
    const reports = declareMenu();
    renderHook(() => useMenuShortcutsReport());
    expect(reports).toEqual([DESKTOP_DEFAULTS]);
  });

  it('hands over a rebind and an unbind as they happen', async () => {
    await initStore('desktop');
    const reports = declareMenu();
    renderHook(() => useMenuShortcutsReport());
    act(() => storeSet('keyboard.newTab', 'mod+shift+y'));
    act(() => storeSet('keyboard.closeTab', ''));
    expect(reports.slice(1)).toEqual([
      { ...DESKTOP_DEFAULTS, newTab: 'mod+shift+y' },
      { ...DESKTOP_DEFAULTS, newTab: 'mod+shift+y', closeTab: '' },
    ]);
  });

  it('sends nothing at a change that moves none of the five chords', async () => {
    await initStore('desktop');
    const reports = declareMenu();
    renderHook(() => useMenuShortcutsReport());
    act(() => storeSet('keyboard.save', 'mod+shift+s'));
    act(() => storeSet('keyboard.newTab', 'mod+t'));
    expect(reports).toHaveLength(1);
  });

  it('stops at unmount', async () => {
    await initStore('desktop');
    const reports = declareMenu();
    const { unmount } = renderHook(() => useMenuShortcutsReport());
    unmount();
    act(() => storeSet('keyboard.newTab', 'mod+shift+y'));
    expect(reports).toHaveLength(1);
  });

  it('is not made on a host that declares no menu', async () => {
    await initStore('extension');
    const { unmount } = renderHook(() => useMenuShortcutsReport());
    act(() => storeSet('keyboard.newTab', 'mod+shift+y'));
    unmount();
    // Declared only now: a report made before would have had no taker,
    // and none is owed after the unmount.
    const reports = declareMenu();
    expect(reports).toEqual([]);
  });
});

describe('a menu command while a modal dialog is shown', () => {
  const PAGE_COMMANDS = ['newItem', 'newTab', 'import', 'closeTab', 'openSettings'] as const;

  function showDialog(): HTMLElement {
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    document.body.append(dialog);
    return dialog;
  }

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('is quiet when it is one of the page’s own actions, wherever the focus is', () => {
    showDialog();
    for (const command of PAGE_COMMANDS) expect(menuCommandIsQuiet(command)).toBe(true);
  });

  it('still runs when it is the app’s: a report, the diagnostics, the Activity Monitor', () => {
    showDialog();
    for (const command of ['saveDiagnostics', 'reportIssue', 'requestFeature', 'openActivityMonitor'] as const) {
      expect(menuCommandIsQuiet(command)).toBe(false);
    }
  });

  it('runs with no dialog shown: none in the document, or one that is closed and kept', () => {
    for (const command of PAGE_COMMANDS) expect(menuCommandIsQuiet(command)).toBe(false);

    const closed = document.createElement('div');
    closed.style.display = 'none';
    closed.append(showDialog());
    document.body.append(closed);
    for (const command of PAGE_COMMANDS) expect(menuCommandIsQuiet(command)).toBe(false);
  });
});
