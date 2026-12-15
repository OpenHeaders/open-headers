/**
 * editor-keymap — a code editor asks the page's keymap.
 *
 * The editor reads a press ahead of the page and stops every press one
 * of its own key rules matches, the first key of a two-key chord
 * included. So a press anywhere inside an editor is offered to the
 * keymap first, at the editor's own container, before the editor reads
 * it. A press the keymap takes runs there and goes no further; every
 * other press is the editor's, as before. A typed character is never
 * the keymap's.
 *
 * Which bindings the editor yields to follows where the focus is:
 *   - in its text, every binding: a chord the Keymap binds wins over
 *     the editor's own key;
 *   - in a box of its own (find, replace), the box's keys come first,
 *     and only an app action that always answers is ahead of them.
 */

import { type KeymapBinding, runKeymapPress } from '@openheaders/ui/shared/keyboard';

interface EditorSubscription {
  dispose(): void;
}

/** The slice of a code editor the ask reads. */
export interface KeymapAskingEditor {
  getContainerDomNode(): HTMLElement;
  /** The focus is in the editor's text, not in a box of its own. */
  hasTextFocus(): boolean;
  onDidDispose(listener: () => void): EditorSubscription;
}

/** The slice of the editor library this module drives — structurally
 *  satisfied by the library's own namespace. */
export interface EditorKeymapHost {
  editor: {
    onDidCreateEditor(listener: (editor: KeymapAskingEditor) => void): EditorSubscription;
  };
}

/** Whether an editor leaves a press to the binding that owns it. */
export function editorYieldsTo(editor: KeymapAskingEditor, owner: KeymapBinding): boolean {
  return editor.hasTextFocus() || owner.alwaysAnswers === true;
}

/** Offer one press inside an editor to the keymap, and stop the press it took. */
export function offerKeyToKeymap(editor: KeymapAskingEditor, event: KeyboardEvent): void {
  if (runKeymapPress(event, (owner) => editorYieldsTo(editor, owner))) event.stopPropagation();
}

function askFrom(editor: KeymapAskingEditor): void {
  const container = editor.getContainerDomNode();
  const ask = (event: KeyboardEvent): void => offerKeyToKeymap(editor, event);
  // On the way down to the focused element: the editor's own key rules
  // are read on the way back up, at this same container.
  container.addEventListener('keydown', ask, true);
  editor.onDidDispose(() => container.removeEventListener('keydown', ask, true));
}

/**
 * Every editor the page creates from here on asks: the shared code
 * editor, a viewer, a single-line input, each side of a diff. Called
 * once, before the first editor is created.
 */
export function installEditorKeymapAsk(host: EditorKeymapHost): EditorSubscription {
  return host.editor.onDidCreateEditor(askFrom);
}
