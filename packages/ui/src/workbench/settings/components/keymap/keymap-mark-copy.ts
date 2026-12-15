/**
 * keymap-mark-copy — the sentences behind the Keymap pane's marks for
 * the code editor's keys and for the actions that always answer. One
 * place, so the row and the lookup say the same thing.
 */

import { hasCapability } from '@openheaders/core/capabilities';
import type { MessageKey } from '@openheaders/i18n';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { SettingDef } from '../../types';
import { type EditorKeyAction, editorKeyOn, runsOverCodeEditor } from './keymap-editor-keys';

const EDITOR_ACTION_LABELS: Record<EditorKeyAction, MessageKey> = {
  twoKeyShortcuts: 'workbench.settings.keymapPane.editorAction.twoKeyShortcuts',
  outdentLine: 'workbench.settings.keymapPane.editorAction.outdentLine',
  indentLine: 'workbench.settings.keymapPane.editorAction.indentLine',
  blockComment: 'workbench.settings.keymapPane.editorAction.blockComment',
  // The editor's find box toggle is the filter box's, by the same name.
  wholeWord: 'workbench.settings.def.keyboard.filter.wholeWord.label',
};

/** An action holds the chord: in a code editor it runs in place of the editor's key. */
export function editorKeyTakenNote(action: EditorKeyAction, t: Translate): string {
  return t('workbench.settings.keymapPane.editorKeyTaken', { action: t(EDITOR_ACTION_LABELS[action]) });
}

/** No action holds the chord: in a code editor it is the editor's key. */
export function editorKeyOwnNote(action: EditorKeyAction, t: Translate): string {
  return t('workbench.settings.keymapPane.editorKeyOwn', { action: t(EDITOR_ACTION_LABELS[action]) });
}

/**
 * The lookup's line for a pressed chord the editor has a key on, or
 * `null`: taken when an action the editor yields to holds the chord,
 * the editor's own otherwise.
 */
export function editorKeyLookupNote(chord: string, holders: readonly SettingDef[], t: Translate): string | null {
  const action = editorKeyOn(chord);
  if (action === null) return null;
  return holders.some(runsOverCodeEditor) ? editorKeyTakenNote(action, t) : editorKeyOwnNote(action, t);
}

/** Where an action that always answers still answers; a host with no terminal names the find box alone. */
export function alwaysAnswersNote(t: Translate): string {
  return hasCapability('terminal')
    ? t('workbench.settings.keymapPane.alwaysAnswers')
    : t('workbench.settings.keymapPane.alwaysAnswersFindBox');
}
