/**
 * The workbench's shortcut table as bindings of the page's keymap: the
 * order a press is offered in, and what keeps an entry live.
 */

import { resolveKeymapPress } from '@openheaders/ui/shared/keyboard';
import {
  SHORTCUTS,
  type ShortcutDef,
  type WorkspaceShortcutHandlers,
} from '@openheaders/ui/workbench/hooks/useWorkspaceShortcuts';
import { workspaceKeymapBindings } from '@openheaders/ui/workbench/hooks/workspace-keymap-bindings';
import type { SettingKey } from '@openheaders/ui/workbench/settings/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

function makeHandlers(overrides: Partial<WorkspaceShortcutHandlers> = {}): WorkspaceShortcutHandlers {
  return {
    onToggleSidebar: vi.fn(),
    onToggleBottomPanel: vi.fn(),
    onToggleInspector: vi.fn(),
    onToggleActivityFeed: vi.fn(),
    onCloseTab: vi.fn(),
    onNewTab: vi.fn(),
    onImport: vi.fn(),
    onPrevTab: vi.fn(),
    onNextTab: vi.fn(),
    onGoToTab: vi.fn(),
    onTabSearch: vi.fn(),
    onSave: vi.fn(),
    onNewRule: vi.fn(),
    onFocusFilter: vi.fn(),
    onTerminalNewTab: vi.fn(),
    onCommandPalette: vi.fn(),
    onShowShortcuts: vi.fn(),
    onOpenSettings: vi.fn(),
    onFocusRegion: vi.fn(),
    hasActiveTab: () => true,
    ...overrides,
  };
}

const CHORDS: Partial<Record<SettingKey, string>> = {
  'keyboard.commandPalette': 'mod+k',
  'keyboard.newTab': 'alt+t',
  'keyboard.terminalNewTab': 'alt+t',
  'keyboard.closeTab': 'alt+w',
  'keyboard.focusEditor': 'alt+2',
  'keyboard.find': 'mod+f',
};

let chords: Partial<Record<SettingKey, string>>;
let region: string | null;
let handlers: WorkspaceShortcutHandlers;

function pressed(chord: string, table: readonly ShortcutDef[] = SHORTCUTS): boolean {
  const bindings = workspaceKeymapBindings(table, () => handlers, {
    readChord: (settingKey) => chords[settingKey] ?? '',
    focusedRegion: () => region,
  });
  const owner = resolveKeymapPress(bindings, { chords: [chord], heldByField: false });
  owner?.run();
  return owner !== null;
}

beforeEach(() => {
  chords = { ...CHORDS };
  region = 'editor';
  handlers = makeHandlers();
});

describe('the workbench’s bindings', () => {
  it('run the action a chord is bound to', () => {
    expect(pressed('mod+k')).toBe(true);
    expect(handlers.onCommandPalette).toHaveBeenCalledTimes(1);
  });

  it('move the focus for a region entry', () => {
    pressed('alt+2');
    expect(handlers.onFocusRegion).toHaveBeenCalledWith('editor');
  });

  it('jump to a tab by its place, ahead of any rebind onto the chord', () => {
    chords['keyboard.commandPalette'] = 'mod+3';

    pressed('mod+3');
    expect(handlers.onGoToTab).toHaveBeenCalledWith(3);
    expect(handlers.onCommandPalette).not.toHaveBeenCalled();
  });

  it('let the focused region decide between two actions on one chord', () => {
    region = 'bottom';
    pressed('alt+t');
    expect(handlers.onTerminalNewTab).toHaveBeenCalledTimes(1);
    expect(handlers.onNewTab).not.toHaveBeenCalled();

    region = 'editor';
    pressed('alt+t');
    expect(handlers.onNewTab).toHaveBeenCalledTimes(1);
    expect(handlers.onTerminalNewTab).toHaveBeenCalledTimes(1);
  });

  it('leave Close tab’s chord alone while there is no tab to close', () => {
    handlers = makeHandlers({ hasActiveTab: () => false });

    expect(pressed('alt+w')).toBe(false);
    expect(handlers.onCloseTab).not.toHaveBeenCalled();
  });

  it('leave an editor’s own entry to the editor', () => {
    expect(pressed('mod+f')).toBe(false);
  });

  it('skip an action left unbound', () => {
    chords['keyboard.commandPalette'] = '';

    expect(pressed('mod+k')).toBe(false);
    expect(pressed('')).toBe(false);
  });

  it('name the actions that answer in the terminal: its own, and the ones for moving around the app', () => {
    const answering = SHORTCUTS.filter((def) => def.overTerminal).map((def) => def.id);

    expect(answering.sort()).toEqual([
      'command-palette',
      'focus-bottom-panel',
      'focus-editor',
      'focus-left-sidebar',
      'focus-right-sidebar',
      'open-settings',
      'tab-search',
      'terminal-new-tab',
      'toggle-bottom-panel',
      'toggle-left-sidebar',
      'toggle-right-sidebar',
    ]);
  });

  it('carry an action’s answer in the terminal onto its binding', () => {
    const bindings = workspaceKeymapBindings(SHORTCUTS, () => handlers, {
      readChord: (settingKey) => chords[settingKey] ?? '',
      focusedRegion: () => 'bottom',
    });

    expect(resolveKeymapPress(bindings, { chords: ['alt+t'], heldByField: false })?.overTerminal).toBe(true);
    expect(resolveKeymapPress(bindings, { chords: ['alt+w'], heldByField: false })?.overTerminal).toBeUndefined();
  });

  it('read the handlers at the press', () => {
    const bindings = workspaceKeymapBindings(SHORTCUTS, () => handlers, {
      readChord: (settingKey) => chords[settingKey] ?? '',
      focusedRegion: () => region,
    });
    const later = makeHandlers();
    handlers = later;

    resolveKeymapPress(bindings, { chords: ['mod+k'], heldByField: false })?.run();
    expect(later.onCommandPalette).toHaveBeenCalledTimes(1);
  });
});
