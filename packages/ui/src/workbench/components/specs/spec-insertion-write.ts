/**
 * A planned Add written into a mounted editor — the one way a tab puts
 * a `SpecInsertion` in its text: a single edit between two undo stops,
 * so one step of undo takes it back, with the editable token left
 * selected for the name to be typed over. What stands around the write
 * — the reveal, the focus, what a tab keeps of its caret — is the tab's.
 */

import type { Monaco } from '@monaco-editor/react';
import type * as monaco from 'monaco-editor';
import type { SpecInsertion } from './spec-insertion';

/** Answers where the selected token starts, in the text as written. */
export function writeSpecInsertion(
  editor: monaco.editor.IStandaloneCodeEditor,
  model: monaco.editor.ITextModel,
  monacoApi: Monaco,
  plan: SpecInsertion,
  source: string,
): monaco.Position {
  const position = model.getPositionAt(plan.offset);
  editor.pushUndoStop();
  editor.executeEdits(source, [
    {
      range: new monacoApi.Range(position.lineNumber, position.column, position.lineNumber, position.column),
      text: plan.text,
    },
  ]);
  editor.pushUndoStop();
  const start = model.getPositionAt(plan.selectionStart);
  const end = model.getPositionAt(plan.selectionEnd);
  editor.setSelection(new monacoApi.Selection(start.lineNumber, start.column, end.lineNumber, end.column));
  return start;
}
