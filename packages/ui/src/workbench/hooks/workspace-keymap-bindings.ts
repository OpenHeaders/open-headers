/**
 * The workbench's shortcut table as bindings of the page's keymap.
 *
 * Pure: the table, the handlers and what a binding reads at the press
 * come in, the bindings come out — in the order a press is offered to
 * them. The fixed tab-jump family leads, so a rebind can never take its
 * chords; the table follows in its own order, which is what lets two of
 * its actions share a chord and have the focused region decide.
 */

import type { KeymapBinding } from '@openheaders/ui/shared/keyboard';
import type { SettingKey } from '../settings/types';
import type { ShortcutDef, WorkspaceShortcutHandlers } from './useWorkspaceShortcuts';

export interface WorkspaceKeymapReads {
  /** The chord a setting holds now; empty when unbound. */
  readChord: (settingKey: SettingKey) => string;
  /** The shell region that has the focus now. */
  focusedRegion: () => string | null;
}

type ReadHandlers = () => WorkspaceShortcutHandlers;

const TAB_JUMP_POSITIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

function tabJumpBindings(handlers: ReadHandlers): KeymapBinding[] {
  return TAB_JUMP_POSITIONS.map((position) => ({
    chord: () => `mod+${position}`,
    run: () => handlers().onGoToTab(position),
  }));
}

/** What keeps a table entry live; `undefined` for one that always is. */
function liveWhile(def: ShortcutDef, handlers: ReadHandlers, reads: WorkspaceKeymapReads): (() => boolean) | undefined {
  const { allowedRegions, requireActiveTab } = def;
  if (!allowedRegions && !requireActiveTab) return undefined;
  return () => {
    if (allowedRegions) {
      const region = reads.focusedRegion();
      if (region === null || !allowedRegions.some((allowed) => allowed === region)) return false;
    }
    return !requireActiveTab || handlers().hasActiveTab();
  };
}

function tableBinding(def: ShortcutDef, handlers: ReadHandlers, reads: WorkspaceKeymapReads): KeymapBinding | null {
  const { handler } = def;
  // The focused code editor owns an editor-scoped entry.
  if (handler.kind === 'editor') return null;
  return {
    chord: () => reads.readChord(def.settingKey),
    when: liveWhile(def, handlers, reads),
    alwaysAnswers: def.alwaysAnswers,
    run: handler.kind === 'direct' ? () => handlers()[handler.name]() : () => handlers().onFocusRegion(handler.region),
  };
}

export function workspaceKeymapBindings(
  table: readonly ShortcutDef[],
  handlers: ReadHandlers,
  reads: WorkspaceKeymapReads,
): KeymapBinding[] {
  const bindings = tabJumpBindings(handlers);
  for (const def of table) {
    const binding = tableBinding(def, handlers, reads);
    if (binding) bindings.push(binding);
  }
  return bindings;
}
