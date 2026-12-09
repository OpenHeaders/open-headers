/**
 * Where the caret stood before and after a change a spec's tab made to
 * its own text — kept so a step of undo or redo asked from the page
 * puts it back.
 *
 * An editor that holds the focus does this itself: a step brings back
 * the caret with the text. One that is hidden under the page does not —
 * its caret stays where the text around it went — so the part a step
 * brought back would not be the one the page opens. A place is kept by
 * the version of the text it is a place of, the one a step returns to.
 * A step to a version no change of the tab's left or reached restores
 * nothing: the caret stays as the editor left it.
 */

import type * as monaco from 'monaco-editor';
import { useCallback, useRef } from 'react';

export interface HistoryCarets {
  /** Says where the caret stands in the text as it is now — called right before and right after a change. */
  keep: (editor: monaco.editor.IStandaloneCodeEditor) => void;
  /** Puts the caret back where it stood in the text as it is now, if a change said so. */
  restore: (editor: monaco.editor.IStandaloneCodeEditor) => void;
}

export function useHistoryCarets(): HistoryCarets {
  const held = useRef(new Map<number, monaco.Selection>());
  const keep = useCallback((editor: monaco.editor.IStandaloneCodeEditor) => {
    const model = editor.getModel();
    const selection = editor.getSelection();
    if (model && selection) held.current.set(model.getAlternativeVersionId(), selection);
  }, []);
  const restore = useCallback((editor: monaco.editor.IStandaloneCodeEditor) => {
    const selection = held.current.get(editor.getModel()?.getAlternativeVersionId() ?? -1);
    if (selection) editor.setSelection(selection);
  }, []);
  return { keep, restore };
}
