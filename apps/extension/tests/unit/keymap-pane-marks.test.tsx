/**
 * Keymap pane — what a row and the lookup say about where a chord
 * answers: the mark on a row whose chord takes a code editor's own key,
 * the lookup's line for such a chord, and the line an action that
 * always answers carries in its description popover.
 */

import '@openheaders/ui/workbench/settings/schema/keyboard';
import '@openheaders/ui/workbench/settings/schema/keyboard-popup';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { setCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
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

async function setup(): Promise<ReturnType<typeof render>> {
  setCurrentHost('extension');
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
