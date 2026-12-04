/**
 * A text's problems, shown in its editor — the underlines under them
 * (`spec-problem-markers`) and the caret's move to one when its row in
 * the list is pressed. A tab hands the mounted editor to `attach` and
 * the list's rows to `reveal`.
 */

import type { SpecProblem, SpecProblemPlace } from '@openheaders/core/spec-problems';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  clearSpecProblemMarkers,
  type SpecProblemMarkerHost,
  type SpecProblemMarkerModel,
  showSpecProblemMarkers,
} from './spec-problem-markers';

type Position = ReturnType<SpecProblemMarkerModel['getPositionAt']>;

/** The slice of a mounted editor the problems drive. */
export interface ProblemsEditor {
  getModel(): SpecProblemMarkerModel | null;
  setPosition(position: Position): void;
  revealPositionInCenterIfOutsideViewport(position: Position): void;
  focus(): void;
}

export interface ProblemsInText {
  /** Takes the tab's editor once it is mounted. */
  attach(editor: ProblemsEditor, monacoApi: SpecProblemMarkerHost): void;
  /** A problem's row → the caret on its place. */
  reveal(place: SpecProblemPlace): void;
}

/** @param problems the problems of the text as last read; `null` before the first read */
export function useProblemsInText(problems: readonly SpecProblem[] | null): ProblemsInText {
  const editorRef = useRef<ProblemsEditor | null>(null);
  const monacoRef = useRef<SpecProblemMarkerHost | null>(null);
  const [attached, setAttached] = useState(false);

  const attach = useCallback((editor: ProblemsEditor, monacoApi: SpecProblemMarkerHost) => {
    editorRef.current = editor;
    monacoRef.current = monacoApi;
    setAttached(true);
  }, []);

  useEffect(() => {
    const monacoApi = monacoRef.current;
    const model = editorRef.current?.getModel();
    if (!attached || !monacoApi || !model || problems === null) return;
    showSpecProblemMarkers(monacoApi, model, problems);
    return () => clearSpecProblemMarkers(monacoApi, model);
  }, [attached, problems]);

  const reveal = useCallback((place: SpecProblemPlace) => {
    const editor = editorRef.current;
    const model = editor?.getModel();
    if (!editor || !model) return;
    const position = model.getPositionAt(place.start);
    editor.setPosition(position);
    editor.revealPositionInCenterIfOutsideViewport(position);
    editor.focus();
  }, []);

  return { attach, reveal };
}
