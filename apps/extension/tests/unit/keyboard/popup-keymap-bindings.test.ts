/**
 * The popup's keys as bindings of the page's keymap: which key answers a
 * press, read from the chords Settings → Keymap holds, and what keeps a
 * key quiet.
 */

import '@openheaders/ui/workbench/settings/schema';
import { type PopupKeyActions, popupKeymapBindings } from '@openheaders/ui/popup/shortcuts/popup-keymap-bindings';
import { popupShortcutChord } from '@openheaders/ui/popup/shortcuts/popup-shortcuts';
import { buildChordsFromEvent, resolveKeymapPress } from '@openheaders/ui/shared/keyboard';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  initSettingsStore,
  set as storeSet,
} from '@openheaders/ui/workbench/settings/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

class NoopDictStorage implements DictStorage {
  async load(_scope: SettingScope): Promise<Record<string, unknown>> {
    return {};
  }
  async save(): Promise<void> {}
  subscribe(): () => void {
    return () => {};
  }
}

function makeActions(overrides: Partial<PopupKeyActions> = {}): Required<PopupKeyActions> {
  return {
    onOpenWorkspace: vi.fn(),
    onOpenInterceptor: vi.fn(),
    onOpenApiRequests: vi.fn(),
    onAddRule: vi.fn(),
    onToggleRulesPause: vi.fn(),
    onOpenSettings: vi.fn(),
    onToggleSurface: vi.fn(),
    onCycleTheme: vi.fn(),
    onToggleCompactMode: vi.fn(),
    onOpenOnboarding: vi.fn(),
    ...overrides,
  };
}

let actions: PopupKeyActions;
let helpShown: boolean;
let overlayOpen: boolean;
let typing: boolean;

/** Press a key on the popup's page; says whether a key of the popup took it. */
function press(init: KeyboardEventInit): boolean {
  const bindings = popupKeymapBindings({
    chordOf: popupShortcutChord,
    actions: () => actions,
    helpShown: () => helpShown,
    showHelp: (update) => {
      helpShown = update(helpShown);
    },
    overlayOpen: () => overlayOpen,
    typing: () => typing,
  });
  const owner = resolveKeymapPress(bindings, {
    chords: buildChordsFromEvent(new KeyboardEvent('keydown', init)),
    heldByField: false,
  });
  owner?.run();
  return owner !== null;
}

beforeEach(async () => {
  __resetStoreForTests();
  configureSettingsStorage(new NoopDictStorage());
  await initSettingsStore();
  actions = makeActions();
  helpShown = false;
  overlayOpen = false;
  typing = false;
});

afterEach(() => {
  __resetStoreForTests();
});

describe('the popup’s keys', () => {
  it('answer their default chords', () => {
    press({ key: 'a', code: 'KeyA' });
    expect(actions.onAddRule).toHaveBeenCalledTimes(1);

    expect(press({ key: 'b', code: 'KeyB' })).toBe(false);
  });

  it('1 and 2 open the two pillars, and neither key opens the other', () => {
    press({ key: '1', code: 'Digit1' });
    expect(actions.onOpenInterceptor).toHaveBeenCalledTimes(1);
    expect(actions.onOpenApiRequests).not.toHaveBeenCalled();

    press({ key: '2', code: 'Digit2' });
    expect(actions.onOpenApiRequests).toHaveBeenCalledTimes(1);
    expect(actions.onOpenInterceptor).toHaveBeenCalledTimes(1);
  });

  it('follow a rebind: the new key answers and the old one no longer does', () => {
    storeSet('keyboard.popup.openWorkspace', 'n');

    press({ key: 'n', code: 'KeyN' });
    expect(actions.onOpenWorkspace).toHaveBeenCalledTimes(1);
    expect(press({ key: 'w', code: 'KeyW' })).toBe(false);
  });

  it('answer a rebind onto a chord with a modifier', () => {
    storeSet('keyboard.popup.addRule', 'mod+b');

    press({ key: 'b', code: 'KeyB', metaKey: true });
    expect(actions.onAddRule).toHaveBeenCalledTimes(1);
  });

  it('are quiet when unbound', () => {
    storeSet('keyboard.popup.openWorkspace', '');

    expect(press({ key: 'w', code: 'KeyW' })).toBe(false);
  });

  it('pause every rule on Shift with P, never on a bare p', () => {
    expect(press({ key: 'p', code: 'KeyP' })).toBe(false);

    press({ key: 'P', code: 'KeyP', shiftKey: true });
    expect(actions.onToggleRulesPause).toHaveBeenCalledTimes(1);
  });

  it('open Settings on Cmd or Ctrl with a comma, never on a bare comma', () => {
    press({ key: ',', code: 'Comma', metaKey: true });
    press({ key: ',', code: 'Comma', ctrlKey: true });
    expect(actions.onOpenSettings).toHaveBeenCalledTimes(2);

    expect(press({ key: ',', code: 'Comma' })).toBe(false);
  });

  it('are quiet where their control is not offered', () => {
    actions = makeActions({ onAddRule: undefined });

    expect(press({ key: 'a', code: 'KeyA' })).toBe(false);
  });
});

describe('the shortcut list', () => {
  it('opens and closes on the Shift with / press that types "?"', () => {
    expect(press({ key: '?', code: 'Slash' })).toBe(false);

    press({ key: '?', code: 'Slash', shiftKey: true });
    expect(helpShown).toBe(true);
    press({ key: '?', code: 'Slash', shiftKey: true });
    expect(helpShown).toBe(false);
  });

  it('closes on Escape, which is the browser’s while the list is not shown', () => {
    expect(press({ key: 'Escape', code: 'Escape' })).toBe(false);

    helpShown = true;
    expect(press({ key: 'Escape', code: 'Escape' })).toBe(true);
    expect(helpShown).toBe(false);
  });

  it('keeps every other key quiet while it is shown', () => {
    helpShown = true;

    expect(press({ key: 'a', code: 'KeyA' })).toBe(false);
    expect(press({ key: ',', code: 'Comma', metaKey: true })).toBe(false);
    expect(actions.onAddRule).not.toHaveBeenCalled();
    expect(actions.onOpenSettings).not.toHaveBeenCalled();
  });
});

describe('an open dropdown or dialog', () => {
  it('keeps the home’s keys quiet, and lets Settings, the surface switch and the tour answer', () => {
    overlayOpen = true;

    expect(press({ key: 'a', code: 'KeyA' })).toBe(false);
    expect(press({ key: 'w', code: 'KeyW' })).toBe(false);

    press({ key: ',', code: 'Comma', metaKey: true });
    press({ key: 'L', code: 'KeyL', shiftKey: true });
    press({ key: 'T', code: 'KeyT', shiftKey: true });
    expect(actions.onOpenSettings).toHaveBeenCalledTimes(1);
    expect(actions.onToggleSurface).toHaveBeenCalledTimes(1);
    expect(actions.onOpenOnboarding).toHaveBeenCalledTimes(1);
  });
});

describe('select all', () => {
  it('is taken on the popup’s page, and left to a focused field', () => {
    expect(press({ key: 'a', code: 'KeyA', metaKey: true })).toBe(true);
    expect(actions.onAddRule).not.toHaveBeenCalled();

    typing = true;
    expect(press({ key: 'a', code: 'KeyA', metaKey: true })).toBe(false);
  });
});
