/**
 * useWorkspaceShortcuts — the workbench's keyboard shortcuts: the table
 * of its actions, their labels, and the hook that declares them on the
 * page's keymap (`shared/keyboard`).
 *
 * Shortcut chords are resolved at event-time from the settings store
 * (`keyboard.*` keys), so rebinding a shortcut in Settings > Keyboard
 * takes effect immediately without touching this file.
 *
 * Design constraints:
 *   - Browser tab context: some shortcuts (Ctrl+Tab, Cmd+T, Cmd+1-9) are
 *     intercepted by the browser before JS runs — can't override, don't try.
 *     The fixed Mod+1..9 tab-jump family is bound anyway: it only ever
 *     reaches the page on the desktop host, where no browser chrome owns it.
 *   - Follows VS Code conventions for panel toggles and tab management.
 *   - Cmd+K follows web-app convention for command palette.
 *   - A chord that types a character (/, ?) is the focused field's: the
 *     page's keymap never hands it to an action.
 *   - Cmd+W only preventDefault when there's a tab to close — if no tabs, let
 *     the browser close the page (matches VS Code web behavior).
 */

import type { MessageKey } from '@openheaders/i18n';
import { useKeymapBindings } from '@openheaders/ui/shared/keyboard';
import { useMemo, useRef } from 'react';
import { useSettingValue } from '../settings/hooks';
import { get as getSetting } from '../settings/store';
import type { SettingKey } from '../settings/types';
import { getFocusedRegion } from '../stores/focus-region-store';
import { workspaceKeymapBindings } from './workspace-keymap-bindings';

// ── Platform detection ─────────────────────────────────────────────

const IS_MAC = /Mac|iPhone|iPad|iPod/.test(navigator.userAgent);

// ── Focus region type (local; kept stable for callers) ───────────

export type FocusRegion = 'left' | 'editor' | 'right' | 'bottom';

// ── Callbacks interface ───────────────────────────────────────────

export interface WorkspaceShortcutHandlers {
  onToggleSidebar: () => void;
  onToggleBottomPanel: () => void;
  onToggleInspector: () => void;
  onToggleActivityFeed: () => void;
  onCloseTab: () => void;
  onNewTab: () => void;
  onImport: () => void;
  onPrevTab: () => void;
  onNextTab: () => void;
  /**
   * Jump straight to the Nth open tab (1-based; 9 = last tab). Fired by
   * the fixed Mod+1..9 family — not settings-bound, so it never appears
   * in the rebind UI. In a browser tab the chord is browser-reserved and
   * never reaches the page; on the desktop host it works.
   */
  onGoToTab: (position: number) => void;
  onTabSearch: () => void;
  onSave: () => void;
  onNewRule: () => void;
  onFocusFilter: () => void;
  /** Open the Terminal tool window and start a fresh tab. No-op on
   *  hosts without the `terminal` capability. */
  onTerminalNewTab: () => void;
  onCommandPalette: () => void;
  onShowShortcuts: () => void;
  onOpenSettings: () => void;
  /**
   * Move keyboard focus into the given shell region. Alt+1..4 dispatches
   * here. The host looks up a well-known focusable element in each region
   * (activity bar icon, tabbed editor, right-panel close button, bottom
   * panel tab row) and calls .focus() on it.
   */
  onFocusRegion: (region: FocusRegion) => void;
  /** Return true if there's a tab to close (prevents Cmd+W from closing browser tab) */
  hasActiveTab: () => boolean;
}

// ── Shortcut metadata ─────────────────────────────────────────────

export interface ShortcutDef {
  /** Stable ID consumed by `shortcutLabel` and the command palette */
  id: string;
  /** Catalog key of the user-facing action name (docs cheatsheet) */
  labelKey: MessageKey;
  /** Settings key whose value provides the chord */
  settingKey: SettingKey;
  /** Category for grouping in docs */
  category: 'panels' | 'tabs' | 'navigation' | 'actions';
  /** Which handler to invoke when matched */
  handler: HandlerRef;
  /** Only fire when there's an active tab to close */
  requireActiveTab?: boolean;
  /**
   * Only fire when the user's focused region (from the shell focus
   * store, fed by the event bus) is in this list. Use for shortcuts
   * whose action only makes sense from certain shell regions — e.g.
   * `/` should focus the left-sidebar filter only from `editor` or
   * `left`, never while reading the docs panel (`right`) or the
   * bottom drawer. Omit to allow from any region.
   */
  allowedRegions?: readonly FocusRegion[];
  /**
   * One of the app actions that always answer: also where a widget
   * keeps its own keys first — a terminal, a code editor's find box.
   * They are the actions for the terminal itself and for moving around
   * the app.
   */
  alwaysAnswers?: boolean;
}

type HandlerRef =
  | {
      kind: 'direct';
      name: Exclude<keyof WorkspaceShortcutHandlers, 'onFocusRegion' | 'onGoToTab' | 'hasActiveTab'>;
    }
  | { kind: 'focus'; region: FocusRegion }
  /**
   * Editor-scoped shortcut. The page's keymap NEVER dispatches
   * these — they're handled inside the focused editor instance (e.g.
   * Monaco's own command bindings for Format Code). The entry exists
   * so Settings → Keyboard and the InspectorDocs cheatsheet can render
   * the binding and let the user rebind it.
   */
  | { kind: 'editor' };

export const SHORTCUTS: readonly ShortcutDef[] = [
  // Panels
  {
    id: 'toggle-left-sidebar',
    labelKey: 'workbench.shortcuts.action.toggleLeftSidebar',
    settingKey: 'keyboard.toggleLeftSidebar',
    category: 'panels',
    handler: { kind: 'direct', name: 'onToggleSidebar' },
    alwaysAnswers: true,
  },
  {
    id: 'toggle-right-sidebar',
    labelKey: 'workbench.shortcuts.action.toggleRightSidebar',
    settingKey: 'keyboard.toggleRightSidebar',
    category: 'panels',
    handler: { kind: 'direct', name: 'onToggleInspector' },
    alwaysAnswers: true,
  },
  {
    id: 'toggle-bottom-panel',
    labelKey: 'workbench.shortcuts.action.toggleBottomPanel',
    settingKey: 'keyboard.toggleBottomPanel',
    category: 'panels',
    handler: { kind: 'direct', name: 'onToggleBottomPanel' },
    alwaysAnswers: true,
  },
  {
    id: 'toggle-activity-feed',
    labelKey: 'workbench.shortcuts.action.toggleActivityFeed',
    settingKey: 'keyboard.toggleActivityFeed',
    category: 'panels',
    handler: { kind: 'direct', name: 'onToggleActivityFeed' },
  },
  {
    id: 'terminal-new-tab',
    labelKey: 'workbench.shortcuts.action.terminalNewTab',
    settingKey: 'keyboard.terminalNewTab',
    category: 'panels',
    handler: { kind: 'direct', name: 'onTerminalNewTab' },
    // Shares its default chord with `new-tab`. This def sits earlier in
    // the table and matches only from the bottom region, so focus
    // decides: terminal focused → terminal tab; anywhere else the
    // region check falls through to the editor new-tab binding. The
    // handler itself delegates onward when the bottom region shows a
    // panel other than the terminal.
    allowedRegions: ['bottom'],
    alwaysAnswers: true,
  },

  // Tabs
  {
    id: 'close-tab',
    labelKey: 'workbench.shortcuts.action.closeTab',
    settingKey: 'keyboard.closeTab',
    category: 'tabs',
    handler: { kind: 'direct', name: 'onCloseTab' },
    requireActiveTab: true,
  },
  {
    id: 'new-tab',
    labelKey: 'workbench.shortcuts.action.newTab',
    settingKey: 'keyboard.newTab',
    category: 'tabs',
    handler: { kind: 'direct', name: 'onNewTab' },
  },
  {
    id: 'prev-tab',
    labelKey: 'workbench.shortcuts.action.prevTab',
    settingKey: 'keyboard.previousTab',
    category: 'tabs',
    handler: { kind: 'direct', name: 'onPrevTab' },
  },
  {
    id: 'next-tab',
    labelKey: 'workbench.shortcuts.action.nextTab',
    settingKey: 'keyboard.nextTab',
    category: 'tabs',
    handler: { kind: 'direct', name: 'onNextTab' },
  },
  {
    id: 'tab-search',
    labelKey: 'workbench.shortcuts.action.tabSearch',
    settingKey: 'keyboard.tabSearch',
    category: 'tabs',
    handler: { kind: 'direct', name: 'onTabSearch' },
    alwaysAnswers: true,
  },

  // Navigation
  {
    id: 'command-palette',
    labelKey: 'workbench.shortcuts.action.commandPalette',
    settingKey: 'keyboard.commandPalette',
    category: 'navigation',
    handler: { kind: 'direct', name: 'onCommandPalette' },
    alwaysAnswers: true,
  },
  {
    id: 'focus-filter',
    labelKey: 'workbench.shortcuts.action.focusFilter',
    settingKey: 'keyboard.focusSidebarFilter',
    category: 'navigation',
    handler: { kind: 'direct', name: 'onFocusFilter' },
    // No allowedRegions: the handler is self-scoping — it looks
    // up the focused dock's active panel and focuses that panel's
    // filter ref. If the focused panel didn't register a filter,
    // the action is a no-op and `/` flows through.
  },
  {
    id: 'focus-left-sidebar',
    labelKey: 'workbench.shortcuts.action.focusLeftSidebar',
    settingKey: 'keyboard.focusLeftSidebar',
    category: 'navigation',
    handler: { kind: 'focus', region: 'left' },
    alwaysAnswers: true,
  },
  {
    id: 'focus-editor',
    labelKey: 'workbench.shortcuts.action.focusEditor',
    settingKey: 'keyboard.focusEditor',
    category: 'navigation',
    handler: { kind: 'focus', region: 'editor' },
    alwaysAnswers: true,
  },
  {
    id: 'focus-right-sidebar',
    labelKey: 'workbench.shortcuts.action.focusRightSidebar',
    settingKey: 'keyboard.focusRightSidebar',
    category: 'navigation',
    handler: { kind: 'focus', region: 'right' },
    alwaysAnswers: true,
  },
  {
    id: 'focus-bottom-panel',
    labelKey: 'workbench.shortcuts.action.focusBottomPanel',
    settingKey: 'keyboard.focusBottomPanel',
    category: 'navigation',
    handler: { kind: 'focus', region: 'bottom' },
    alwaysAnswers: true,
  },

  // Actions
  {
    id: 'save',
    labelKey: 'workbench.shortcuts.action.save',
    settingKey: 'keyboard.save',
    category: 'actions',
    handler: { kind: 'direct', name: 'onSave' },
  },
  {
    id: 'new-rule',
    labelKey: 'workbench.shortcuts.action.newRule',
    settingKey: 'keyboard.newRule',
    category: 'actions',
    handler: { kind: 'direct', name: 'onNewRule' },
  },
  {
    id: 'import',
    labelKey: 'workbench.shortcuts.action.import',
    settingKey: 'keyboard.import',
    category: 'actions',
    handler: { kind: 'direct', name: 'onImport' },
  },
  {
    id: 'show-shortcuts',
    labelKey: 'workbench.shortcuts.action.showShortcuts',
    settingKey: 'keyboard.showShortcutHelp',
    category: 'actions',
    handler: { kind: 'direct', name: 'onShowShortcuts' },
  },
  {
    id: 'open-settings',
    labelKey: 'workbench.shortcuts.action.openSettings',
    settingKey: 'keyboard.openSettings',
    category: 'actions',
    handler: { kind: 'direct', name: 'onOpenSettings' },
    alwaysAnswers: true,
  },
  // Editor-scoped entries — handled inside the focused code editor
  // (Monaco keybindings registered from the settings values, see
  // components/monaco/editor-keybindings.ts). The page's keymap
  // skips them; they're listed so the cheatsheet and Settings page
  // expose the bindings.
  {
    id: 'find',
    labelKey: 'workbench.shortcuts.action.find',
    settingKey: 'keyboard.find',
    category: 'actions',
    handler: { kind: 'editor' },
  },
  {
    id: 'replace',
    labelKey: 'workbench.shortcuts.action.replace',
    settingKey: 'keyboard.replace',
    category: 'actions',
    handler: { kind: 'editor' },
  },
  {
    id: 'format-code',
    labelKey: 'workbench.shortcuts.action.formatCode',
    settingKey: 'keyboard.formatCode',
    category: 'actions',
    handler: { kind: 'editor' },
  },
];

// ── Chord formatting (display) ────────────────────────────────────

const MOD_DISPLAY_MAC: Record<string, string> = {
  mod: '⌘',
  shift: '⇧',
  alt: '⌥',
  ctrl: '⌃',
};

const MOD_DISPLAY_WIN: Record<string, string> = {
  mod: 'Ctrl',
  shift: 'Shift',
  alt: 'Alt',
  ctrl: 'Ctrl',
};

const KEY_DISPLAY: Record<string, string> = {
  left: '←',
  right: '→',
  up: '↑',
  down: '↓',
  escape: 'Esc',
  enter: '↵',
  space: 'Space',
};

/**
 * Platform-appropriate display string for a stored chord (`mod+shift+k`
 * → `⌘⇧K` / `Ctrl+Shift+K`). Exported for keymap UI that needs to
 * label a chord that isn't (or isn't yet) a setting value — e.g. the
 * record-time conflict prompt.
 */
export function formatChord(chord: string): string {
  if (chord.length === 0) return '';
  const parts = chord.split('+');
  const key = parts[parts.length - 1] ?? '';
  const modifiers = parts.slice(0, -1);
  const mods = modifiers.map((m) => (IS_MAC ? (MOD_DISPLAY_MAC[m] ?? m) : (MOD_DISPLAY_WIN[m] ?? m)));
  const displayKey = KEY_DISPLAY[key.toLowerCase()] ?? key.toUpperCase();
  if (IS_MAC) return [...mods, displayKey].join('');
  return [...mods, displayKey].join('+');
}

function readChord(settingKey: SettingKey): string {
  try {
    const value = getSetting(settingKey);
    return typeof value === 'string' ? value : '';
  } catch {
    return '';
  }
}

/**
 * Platform-appropriate display string for a shortcut id (e.g. `⌘B`).
 *
 * Non-reactive snapshot — safe inside event handlers, command data
 * builders, and any other place that reads once per invocation. React
 * components should prefer `useShortcutLabel` so the label updates
 * immediately when the chord is rebound in Settings → Keyboard.
 */
export function shortcutLabel(id: string): string {
  const def = SHORTCUTS.find((s) => s.id === id);
  if (!def) return '';
  return formatChord(readChord(def.settingKey));
}

/**
 * Live subscription variant — use in JSX so the rendered key hint
 * reflects rebindings without waiting for a parent re-render.
 */
export function useShortcutLabel(id: string): string {
  const def = SHORTCUTS.find((s) => s.id === id);
  // Always pass a real setting key to the hook so React's rules-of-hooks
  // stay satisfied when `id` is unknown — fall back to any keyboard key.
  const fallback: SettingKey = 'keyboard.commandPalette';
  const chord = useSettingValue((def?.settingKey ?? fallback) as SettingKey);
  if (!def) return '';
  return formatChord(typeof chord === 'string' ? chord : '');
}

/** Return a shortcut def by ID. */
export function getShortcut(id: string): ShortcutDef | undefined {
  return SHORTCUTS.find((s) => s.id === id);
}

/**
 * Live, platform-appropriate display label for any chord setting key —
 * for shortcuts that aren't part of the `SHORTCUTS` table (e.g. the
 * cross-surface Debug mode toggle). Repaints on rebind.
 */
export function useChordLabel(settingKey: SettingKey): string {
  const chord = useSettingValue(settingKey);
  return formatChord(typeof chord === 'string' ? chord : '');
}

// ── Hook ──────────────────────────────────────────────────────────

export function useWorkspaceShortcuts(handlers: WorkspaceShortcutHandlers): void {
  const latest = useRef(handlers);
  latest.current = handlers;
  const bindings = useMemo(
    () =>
      workspaceKeymapBindings(SHORTCUTS, () => latest.current, {
        readChord,
        focusedRegion: getFocusedRegion,
      }),
    [],
  );
  useKeymapBindings(bindings);
}
