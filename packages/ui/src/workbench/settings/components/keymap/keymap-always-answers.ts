/**
 * keymap-always-answers — which rows hold an app action that always
 * answers: also where a widget keeps its own keys first — a terminal's
 * shell, a code editor's find box. Read from the workbench's shortcut
 * table, the one place the mark is declared.
 */

import { SHORTCUTS } from '../../../hooks/useWorkspaceShortcuts';
import type { SettingDef } from '../../types';

const ALWAYS_ANSWERING: ReadonlySet<string> = new Set(
  SHORTCUTS.filter((shortcut) => shortcut.alwaysAnswers === true).map((shortcut) => shortcut.settingKey),
);

export function alwaysAnswers(def: SettingDef): boolean {
  return ALWAYS_ANSWERING.has(def.key);
}
