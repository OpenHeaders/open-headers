/**
 * editor-keymap — a code editor asks the page's keymap.
 *
 * The editor reads a press ahead of the page and stops every press one
 * of its own key rules matches, the first key of a two-key chord
 * included. So a press in an editor's text is offered to the keymap
 * first, from the editor's own key-down event: a press the keymap owns
 * runs there and goes no further, and every other press is the
 * editor's, as before. A typed character is never the keymap's.
 *
 * That event is the text's alone: in the editor's find box the editor's
 * keys stay first.
 */

import { runKeymapPress } from '@openheaders/ui/shared/keyboard';

/** The slice of the editor's key-down event the ask reads. */
export interface EditorKeyDown {
  readonly browserEvent: KeyboardEvent;
  stopPropagation(): void;
}

interface EditorSubscription {
  dispose(): void;
}

export interface KeymapAskingEditor {
  onKeyDown(listener: (event: EditorKeyDown) => void): EditorSubscription;
}

/** The slice of the editor library this module drives — structurally
 *  satisfied by the library's own namespace. */
export interface EditorKeymapHost {
  editor: {
    onDidCreateEditor(listener: (editor: KeymapAskingEditor) => void): EditorSubscription;
  };
}

/** Offer one press to the keymap, and stop the press it took. */
export function offerKeyToKeymap(event: EditorKeyDown): void {
  if (runKeymapPress(event.browserEvent)) event.stopPropagation();
}

/**
 * Every editor the page creates from here on asks: the shared code
 * editor, a viewer, a single-line input, each side of a diff. Called
 * once, before the first editor is created.
 */
export function installEditorKeymapAsk(host: EditorKeymapHost): EditorSubscription {
  return host.editor.onDidCreateEditor((editor) => {
    editor.onKeyDown(offerKeyToKeymap);
  });
}
