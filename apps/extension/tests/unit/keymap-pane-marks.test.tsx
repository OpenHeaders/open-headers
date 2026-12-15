/**
 * Keymap pane — what a row and the lookup say about where a chord
 * answers: the mark on a row whose chord takes a code editor's own key,
 * a key the host's menu keeps for itself or a text or view key of the
 * host, the lookup's line for such a chord, and the line an action that
 * always answers carries in its description popover.
 */

import '@openheaders/ui/workbench/settings/schema/keyboard';
import '@openheaders/ui/workbench/settings/schema/keyboard-popup';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { type Host, setCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import KeymapPane from '@openheaders/ui/workbench/settings/components/keymap/KeymapPane';
import { allDefs } from '@openheaders/ui/workbench/settings/registry';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  initSettingsStore,
  set as storeSet,
} from '@openheaders/ui/workbench/settings/store';
import type { CategoryDef } from '@openheaders/ui/workbench/settings/types';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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

/** A tooltip and a popover measure their anchor. */
class ResizeObserverStub implements ResizeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

const keyboardCategory: CategoryDef = {
  id: 'keyboard',
  label: 'Keyboard',
  icon: null,
  order: 80,
  subcategories: [
    { id: 'global', label: 'All Surfaces', order: 5 },
    { id: 'workbench-general', label: 'Workbench', order: 10 },
    { id: 'workbench-layout', label: 'Workbench · Layout', order: 20 },
    { id: 'workbench-tabs', label: 'Workbench · Tabs', order: 30 },
    { id: 'workbench-focus', label: 'Workbench · Focus', order: 40 },
    { id: 'workbench-editor', label: 'Workbench · Editor', order: 50 },
    { id: 'popup-general', label: 'Popup', order: 110 },
    { id: 'popup-navigation', label: 'Popup · Navigation', order: 120 },
  ],
};

const TAKEN = "In a code editor, this shortcut runs in place of the editor's own key: Outdent Line.";
const OWN = "In a code editor, this shortcut is the editor's own key: Outdent Line.";
const MENU_TAKEN = "This shortcut runs in place of the app menu's own key: New Window.";
const MENU_OWN = "This shortcut is the app menu's own key: New Window.";
const COPY_TAKEN = 'This shortcut runs in place of Copy.';
const COPY_OWN = 'This shortcut is the key for Copy.';

async function setup(host: Host = 'extension'): Promise<ReturnType<typeof render>> {
  setCurrentHost(host);
  configureSettingsStorage(new MemoryDictStorage());
  await initSettingsStore();
  const defs = allDefs().filter((d) => d.category === 'keyboard');
  return render(<KeymapPane category={keyboardCategory} defs={defs} />);
}

function press(init: KeyboardEventInit): void {
  window.dispatchEvent(new KeyboardEvent('keydown', { ...init, cancelable: true }));
}

function editorKeyMark(container: HTMLElement, settingKey: string): Element | null {
  const row = container.querySelector(`[data-setting-key="${settingKey}"]`);
  if (!row) throw new Error(`no row for ${settingKey}`);
  return row.querySelector('[aria-label="Code editor key"]');
}

function menuKeyMark(container: HTMLElement, settingKey: string): Element | null {
  const row = container.querySelector(`[data-setting-key="${settingKey}"]`);
  if (!row) throw new Error(`no row for ${settingKey}`);
  return row.querySelector('[aria-label="Menu key"]');
}

function textViewKeyMark(container: HTMLElement, settingKey: string): Element | null {
  const row = container.querySelector(`[data-setting-key="${settingKey}"]`);
  if (!row) throw new Error(`no row for ${settingKey}`);
  return row.querySelector('[aria-label="Text or view key"]');
}

/** A host with a menu of its own: it takes the Keymap's chords for it. */
async function setupWithHostMenu(): Promise<ReturnType<typeof render>> {
  registerCapability('applyMenuShortcuts', () => {});
  return setup('desktop');
}

function lookUp(init: KeyboardEventInit): void {
  fireEvent.click(screen.getByRole('button', { name: 'Find action by shortcut' }));
  act(() => press(init));
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
  __resetStoreForTests();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  unregisterCapability('terminal');
  unregisterCapability('applyMenuShortcuts');
  setCurrentHost('extension');
  __resetStoreForTests();
});

describe('a row whose chord takes a code editor’s own key', () => {
  it('carries the mark at its default chord, and says which key on hover', async () => {
    const { container } = await setup();
    const mark = editorKeyMark(container, 'keyboard.toggleLeftSidebar');
    if (!mark) throw new Error('the left sidebar row has no editor key mark');
    fireEvent.mouseEnter(mark);
    expect(await screen.findByText(TAKEN)).toBeTruthy();
  });

  it('carries none on a chord the editor has no key on, and loses it at a rebind', async () => {
    const { container } = await setup();
    expect(editorKeyMark(container, 'keyboard.save')).toBeNull();
    act(() => storeSet('keyboard.toggleLeftSidebar', 'mod+b'));
    expect(editorKeyMark(container, 'keyboard.toggleLeftSidebar')).toBeNull();
  });

  it('carries none where the editor never yields: a popup action, the editor’s own key', async () => {
    const { container } = await setup();
    act(() => storeSet('keyboard.popup.addRule', 'mod+['));
    act(() => storeSet('keyboard.find', 'mod+]'));
    expect(editorKeyMark(container, 'keyboard.popup.addRule')).toBeNull();
    expect(editorKeyMark(container, 'keyboard.find')).toBeNull();
  });
});

describe('the lookup of a chord a code editor has a key on', () => {
  it('says the chord runs in place of the editor’s key while an action holds it', async () => {
    await setup();
    lookUp({ key: '[', code: 'BracketLeft', ctrlKey: true });
    expect(screen.getByText(TAKEN)).toBeTruthy();
  });

  it('says the chord is the editor’s own once no action holds it', async () => {
    await setup();
    act(() => storeSet('keyboard.toggleLeftSidebar', ''));
    lookUp({ key: '[', code: 'BracketLeft', ctrlKey: true });
    expect(screen.getByText(OWN)).toBeTruthy();
    expect(screen.getByText('No action is bound to Ctrl+[.')).toBeTruthy();
  });

  it('adds no line for a chord off the editor’s table', async () => {
    await setup();
    lookUp({ key: 's', code: 'KeyS', ctrlKey: true });
    expect(screen.queryByText(/In a code editor/)).toBeNull();
  });
});

describe('a row whose chord takes a key the host’s menu keeps for itself', () => {
  it('carries the mark once it is bound to one, and says which item on hover', async () => {
    const { container } = await setupWithHostMenu();
    expect(menuKeyMark(container, 'keyboard.newTab')).toBeNull();
    act(() => storeSet('keyboard.newTab', 'mod+shift+n'));
    const mark = menuKeyMark(container, 'keyboard.newTab');
    if (!mark) throw new Error('the New Tab row has no menu key mark');
    fireEvent.mouseEnter(mark);
    expect(await screen.findByText(MENU_TAKEN)).toBeTruthy();
  });

  it('loses it at a rebind off the chord', async () => {
    const { container } = await setupWithHostMenu();
    act(() => storeSet('keyboard.newTab', 'mod+shift+n'));
    act(() => storeSet('keyboard.newTab', 'mod+shift+y'));
    expect(menuKeyMark(container, 'keyboard.newTab')).toBeNull();
  });

  it('carries none on a row of a surface the menu’s window never shows', async () => {
    const { container } = await setupWithHostMenu();
    act(() => storeSet('keyboard.popup.addRule', 'mod+shift+n'));
    expect(menuKeyMark(container, 'keyboard.popup.addRule')).toBeNull();
  });

  it('carries none on a host with no menu of its own', async () => {
    const { container } = await setup();
    act(() => storeSet('keyboard.newTab', 'mod+shift+n'));
    expect(menuKeyMark(container, 'keyboard.newTab')).toBeNull();
  });
});

describe('the lookup of a chord the host’s menu keeps for itself', () => {
  it('says the chord is the menu’s own while no action holds it', async () => {
    await setupWithHostMenu();
    lookUp({ key: 'N', code: 'KeyN', ctrlKey: true, shiftKey: true });
    expect(screen.getByText(MENU_OWN)).toBeTruthy();
    expect(screen.getByText('No action is bound to Ctrl+Shift+N.')).toBeTruthy();
  });

  it('says the chord runs in place of the menu’s key once an action holds it', async () => {
    await setupWithHostMenu();
    act(() => storeSet('keyboard.newTab', 'mod+shift+n'));
    lookUp({ key: 'N', code: 'KeyN', ctrlKey: true, shiftKey: true });
    expect(screen.getByText(MENU_TAKEN)).toBeTruthy();
  });

  it('adds no line on a host with no menu of its own', async () => {
    await setup();
    lookUp({ key: 'N', code: 'KeyN', ctrlKey: true, shiftKey: true });
    expect(screen.queryByText(/app menu/)).toBeNull();
  });
});

describe('a row whose chord takes a text or view key of the host', () => {
  it('carries none at the defaults: no default sits on one', async () => {
    const { container } = await setup();
    expect(container.querySelector('[aria-label="Text or view key"]')).toBeNull();
  });

  it('carries the mark once it is bound to one, and says which key on hover', async () => {
    const { container } = await setup();
    act(() => storeSet('keyboard.newTab', 'mod+c'));
    const mark = textViewKeyMark(container, 'keyboard.newTab');
    if (!mark) throw new Error('the New Tab row has no text or view key mark');
    fireEvent.mouseEnter(mark);
    expect(await screen.findByText(COPY_TAKEN)).toBeTruthy();
  });

  it('carries it on a row of any surface, and loses it at a rebind off the chord', async () => {
    const { container } = await setup();
    act(() => storeSet('keyboard.popup.addRule', 'mod+z'));
    act(() => storeSet('keyboard.find', 'mod+0'));
    expect(textViewKeyMark(container, 'keyboard.popup.addRule')).not.toBeNull();
    expect(textViewKeyMark(container, 'keyboard.find')).not.toBeNull();
    act(() => storeSet('keyboard.popup.addRule', 'mod+shift+y'));
    expect(textViewKeyMark(container, 'keyboard.popup.addRule')).toBeNull();
  });

  it('carries it in the desktop app as in a browser tab', async () => {
    const { container } = await setupWithHostMenu();
    act(() => storeSet('keyboard.newTab', 'mod+v'));
    expect(textViewKeyMark(container, 'keyboard.newTab')).not.toBeNull();
  });
});

describe('the lookup of a chord the host keeps for a text or for the view', () => {
  it('says the chord is the host’s key while no action holds it', async () => {
    await setup();
    lookUp({ key: 'c', code: 'KeyC', ctrlKey: true });
    expect(screen.getByText(COPY_OWN)).toBeTruthy();
    expect(screen.getByText('No action is bound to Ctrl+C.')).toBeTruthy();
  });

  it('says the chord runs in place of the key once an action holds it', async () => {
    await setup();
    act(() => storeSet('keyboard.newTab', 'mod+c'));
    lookUp({ key: 'c', code: 'KeyC', ctrlKey: true });
    expect(screen.getByText(COPY_TAKEN)).toBeTruthy();
  });

  it('adds no line for a chord that is no text or view key', async () => {
    await setup();
    lookUp({ key: 's', code: 'KeyS', ctrlKey: true });
    expect(screen.queryByText(/in place of|is the key for/)).toBeNull();
  });
});

describe('an action that always answers', () => {
  it('names the find box alone on a host with no terminal', async () => {
    await setup();
    fireEvent.click(screen.getByRole('button', { name: 'About Open Command Palette' }));
    expect(await screen.findByText("Also answers in a code editor's find box.")).toBeTruthy();
  });

  it('names the terminal too on a host that has one', async () => {
    registerCapability('terminal', () => ({
      spawn: async () => {
        throw new Error('the pane never opens a shell');
      },
    }));
    await setup();
    fireEvent.click(screen.getByRole('button', { name: 'About Open Command Palette' }));
    expect(await screen.findByText("Also answers in the terminal and in a code editor's find box.")).toBeTruthy();
  });

  it('adds no line to an action the shell and the find box keep their keys from', async () => {
    await setup();
    fireEvent.click(screen.getByRole('button', { name: 'About Save' }));
    expect(await screen.findByText('Save the active editor tab.')).toBeTruthy();
    expect(screen.queryByText(/Also answers/)).toBeNull();
  });
});
