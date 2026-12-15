/**
 * editor-keybindings — makes editor-scoped rebinds real.
 *
 * The `kind: 'editor'` SHORTCUTS entries (find / replace / format) are
 * never dispatched by the page's keymap; the code editor owns them. Out
 * of the box the editor dispatches its *built-in* chords, so a rebind
 * in Settings → Keymap would change the displayed hint only. This
 * module closes that gap: installed once at the editor bootstrap, it
 * registers the *configured* chords as the editor's keybinding rules
 * and re-registers them whenever the setting changes. The rules live on
 * the page's one key service, so every editor the page creates answers
 * on them: the shared code editor, a viewer, each side of a diff.
 *
 * The install can run before the page's settings have loaded. The three
 * definitions are imported here, so a chord always reads — the default
 * until the stored value lands — and a stored value that lands at load
 * notifies its key like any change.
 *
 * Mechanics per binding, applied through the editor's dynamic
 * keybinding rules (`editor.addKeybindingRules`):
 *   - one removal rule per built-in default chord of the stock
 *     command, so the stock binding stops dispatching (removals that
 *     match no default rule are no-ops, so the per-platform variants
 *     are all listed);
 *   - one rule binding the configured chord to the command (skipped
 *     when unbound) — the editor's own action for find / replace, the
 *     page-global `oh.editor.format` command for format.
 * Each apply disposes the previous rules first — the disposable
 * genuinely splices dynamic rules out — so re-binds never stack.
 */

import '../../settings/schema/keyboard';
import { get as getSetting, subscribeKey } from '../../settings/store';
import type { SettingKey } from '../../settings/types';
import { chordToMonacoKeybinding, type MonacoKeyCodeValues, type MonacoKeyModValues } from './chord-keybinding';
import { EDITOR_FORMAT_COMMAND_ID } from './format-command';

export interface EditorKeybindingRule {
  keybinding: number;
  command?: string | null;
  when?: string | null;
}

export interface EditorKeybindingDisposable {
  dispose(): void;
}

/** The slice of the editor library this module drives — structurally
 *  satisfied by the library's own namespace. */
export interface MonacoKeybindingHost {
  editor: {
    addKeybindingRules(rules: EditorKeybindingRule[]): EditorKeybindingDisposable;
  };
  KeyMod: MonacoKeyModValues;
  KeyCode: MonacoKeyCodeValues;
}

interface EditorShortcutBinding {
  settingKey: SettingKey;
  commandId: string;
  /** The stock Monaco command whose default chords the removal rules
   *  target — only when the configured chord runs a command of ours
   *  in its place; omitted, the removals target `commandId` itself. */
  stockCommandId?: string;
  /**
   * Monaco's own default chords for the command, in our chord
   * vocabulary, across every platform variant Monaco ships (`mod` = ⌘
   * on macOS / Ctrl elsewhere, so one token usually covers two
   * platforms). All are removed unconditionally — a removal that
   * matches no default rule on the running platform is a no-op.
   */
  builtinChords: readonly string[];
  /** Context-key expression gating the rule, mirroring the built-in. */
  when?: string;
}

const EDITOR_SHORTCUT_BINDINGS: readonly EditorShortcutBinding[] = [
  {
    settingKey: 'keyboard.find',
    commandId: 'actions.find',
    builtinChords: ['mod+f'],
  },
  {
    settingKey: 'keyboard.replace',
    commandId: 'editor.action.startFindReplaceAction',
    builtinChords: ['mod+alt+f', 'mod+h'],
  },
  {
    // The chord runs the host editor's own Format routine (the same
    // one the toolbar button runs), not Monaco's built-in action —
    // the built-in's chords are removed so the two never diverge.
    settingKey: 'keyboard.formatCode',
    commandId: EDITOR_FORMAT_COMMAND_ID,
    stockCommandId: 'editor.action.formatDocument',
    builtinChords: ['shift+alt+f', 'mod+shift+i'],
    when: 'editorTextFocus',
  },
];

function chordValue(settingKey: SettingKey): string {
  const value = getSetting(settingKey);
  return typeof value === 'string' ? value : '';
}

function applyBinding(
  host: MonacoKeybindingHost,
  binding: EditorShortcutBinding,
  chord: string,
): EditorKeybindingDisposable {
  const rules: EditorKeybindingRule[] = [];
  for (const builtin of binding.builtinChords) {
    const keybinding = chordToMonacoKeybinding(builtin, host.KeyMod, host.KeyCode);
    if (keybinding !== null) rules.push({ keybinding, command: `-${binding.stockCommandId ?? binding.commandId}` });
  }
  const keybinding = chordToMonacoKeybinding(chord, host.KeyMod, host.KeyCode);
  if (keybinding !== null) {
    rules.push({ keybinding, command: binding.commandId, when: binding.when ?? null });
  }
  return host.editor.addKeybindingRules(rules);
}

/** One binding, held to its setting: applied now and at every change. */
function syncBinding(host: MonacoKeybindingHost, binding: EditorShortcutBinding): EditorKeybindingDisposable {
  let rules = applyBinding(host, binding, chordValue(binding.settingKey));
  const unsubscribe = subscribeKey(binding.settingKey, () => {
    rules.dispose();
    rules = applyBinding(host, binding, chordValue(binding.settingKey));
  });
  return {
    dispose: () => {
      unsubscribe();
      rules.dispose();
    },
  };
}

/**
 * Hold the editor's find, replace and format chords to the Keymap's.
 * Called once, at the editor bootstrap.
 */
export function installEditorKeybindingSync(host: MonacoKeybindingHost): EditorKeybindingDisposable {
  const synced = EDITOR_SHORTCUT_BINDINGS.map((binding) => syncBinding(host, binding));
  return {
    dispose: () => {
      for (const binding of synced) binding.dispose();
    },
  };
}
