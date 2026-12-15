/**
 * keymap-mark-copy — the sentences behind the Keymap pane's marks for
 * the code editor's keys, for the host menu's own keys, for the host's
 * text and view keys and for the actions that always answer. One place,
 * so the row and the lookup say the same thing.
 */

import { hasCapability } from '@openheaders/core/capabilities';
import type { MessageKey } from '@openheaders/i18n';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { SettingDef } from '../../types';
import { type EditorKeyAction, editorKeyOn, runsOverCodeEditor } from './keymap-editor-keys';
import { hostMenuKeyOn, type MenuKeyItem, runsUnderHostMenu } from './keymap-menu-keys';
import { type TextViewKey, textViewKeyOn } from './keymap-text-view-keys';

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

const MENU_ITEM_LABELS: Record<MenuKeyItem, MessageKey> = {
  // The menu's own words, for the items it names itself.
  newWindow: 'desktop.menu.newWindow',
  closeWindow: 'workbench.settings.keymapPane.menuItem.closeWindow',
  nextTab: 'desktop.menu.nextTab',
  previousTab: 'desktop.menu.previousTab',
};

/** An action holds the chord: it runs in place of the menu item's key. */
export function menuKeyTakenNote(item: MenuKeyItem, t: Translate): string {
  return t('workbench.settings.keymapPane.menuKeyTaken', { item: t(MENU_ITEM_LABELS[item]) });
}

/** No action holds the chord: it is the menu item's key. */
export function menuKeyOwnNote(item: MenuKeyItem, t: Translate): string {
  return t('workbench.settings.keymapPane.menuKeyOwn', { item: t(MENU_ITEM_LABELS[item]) });
}

/**
 * The lookup's line for a pressed chord the host's menu keeps for
 * itself, or `null`: taken when an action of the menu's window holds
 * the chord, the menu's own otherwise.
 */
export function menuKeyLookupNote(chord: string, holders: readonly SettingDef[], t: Translate): string | null {
  const item = hostMenuKeyOn(chord);
  if (item === null) return null;
  return holders.some(runsUnderHostMenu) ? menuKeyTakenNote(item, t) : menuKeyOwnNote(item, t);
}

const TEXT_VIEW_KEY_LABELS: Record<TextViewKey, MessageKey> = {
  cut: 'workbench.settings.keymapPane.textViewKey.cut',
  copy: 'shared.action.copy',
  paste: 'workbench.settings.keymapPane.textViewKey.paste',
  selectAll: 'workbench.settings.keymapPane.textViewKey.selectAll',
  undo: 'workbench.settings.keymapPane.textViewKey.undo',
  redo: 'workbench.settings.keymapPane.textViewKey.redo',
  zoomIn: 'workbench.settings.keymapPane.textViewKey.zoomIn',
  zoomOut: 'workbench.settings.keymapPane.textViewKey.zoomOut',
  // The menu's own words, for the item it names itself.
  actualSize: 'desktop.menu.actualSize',
};

/** An action holds the chord: it runs in place of the host's text or view key. */
export function textViewKeyTakenNote(key: TextViewKey, t: Translate): string {
  return t('workbench.settings.keymapPane.textViewKeyTaken', { item: t(TEXT_VIEW_KEY_LABELS[key]) });
}

/** No action holds the chord: it is the host's text or view key. */
export function textViewKeyOwnNote(key: TextViewKey, t: Translate): string {
  return t('workbench.settings.keymapPane.textViewKeyOwn', { item: t(TEXT_VIEW_KEY_LABELS[key]) });
}

/**
 * The lookup's line for a pressed chord the host keeps for a text or
 * for the view, or `null`: taken when an action holds the chord, the
 * host's own otherwise.
 */
export function textViewKeyLookupNote(chord: string, holders: readonly SettingDef[], t: Translate): string | null {
  const key = textViewKeyOn(chord);
  if (key === null) return null;
  return holders.length > 0 ? textViewKeyTakenNote(key, t) : textViewKeyOwnNote(key, t);
}

/** Where an action that always answers still answers; a host with no terminal names the find box alone. */
export function alwaysAnswersNote(t: Translate): string {
  return hasCapability('terminal')
    ? t('workbench.settings.keymapPane.alwaysAnswers')
    : t('workbench.settings.keymapPane.alwaysAnswersFindBox');
}
