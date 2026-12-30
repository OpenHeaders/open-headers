/**
 * The two read-only editors of the viewer, one per side.
 *
 * Both are created once and keep the discipline of the app's other
 * Monaco hosts: a text or a language that changes swaps the model, and
 * an editor lets go of its model before either is disposed. Neither
 * draws line numbers — the gutter between them draws both sides' — and
 * only the new side shows a vertical scrollbar.
 *
 * What changes what the panes show is done before the paint, here and
 * in the hooks beside this one (the paint, the folds, the measure), in
 * that order: a pair comes up whole, never its frame without the text
 * nor the text before its folds.
 */

import type * as monaco from 'monaco-editor';
import { editor as monacoEditor } from 'monaco-editor/esm/vs/editor/edcore.main';
import { type RefObject, useLayoutEffect, useRef, useState } from 'react';
import type { Side } from '../model/scroll-map';

export interface BandAppearance {
  showWhitespaces: boolean;
  showIndentGuides: boolean;
  softWrap: boolean;
}

export interface BandEditors {
  old: monaco.editor.IStandaloneCodeEditor;
  new: monaco.editor.IStandaloneCodeEditor;
}

export const BAND_FONT_SIZE = 12;
export const BAND_FONT_FAMILY =
  'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';

const appearanceOptions = (appearance: BandAppearance): monaco.editor.IEditorOptions => ({
  renderWhitespace: appearance.showWhitespaces ? 'all' : 'selection',
  guides: { indentation: appearance.showIndentGuides },
  wordWrap: appearance.softWrap ? 'on' : 'off',
});

function paneOptions(side: Side, appearance: BandAppearance): monaco.editor.IStandaloneEditorConstructionOptions {
  return {
    readOnly: true,
    automaticLayout: true,
    lineNumbers: 'off',
    glyphMargin: false,
    folding: false,
    lineDecorationsWidth: 8,
    lineNumbersMinChars: 0,
    minimap: { enabled: false },
    stickyScroll: { enabled: false },
    renderLineHighlight: 'none',
    scrollBeyondLastLine: false,
    overviewRulerLanes: 0,
    overviewRulerBorder: false,
    hideCursorInOverviewRuler: true,
    fontSize: BAND_FONT_SIZE,
    fontFamily: BAND_FONT_FAMILY,
    scrollbar: {
      useShadows: false,
      vertical: side === 'old' ? 'hidden' : 'auto',
      verticalScrollbarSize: side === 'old' ? 0 : 10,
      horizontalScrollbarSize: 10,
    },
    ...appearanceOptions(appearance),
  };
}

export interface BandEditorsArgs {
  oldContainer: RefObject<HTMLElement | null>;
  newContainer: RefObject<HTMLElement | null>;
  oldText: string;
  newText: string;
  language: string;
  appearance: BandAppearance;
  theme: string;
}

export function useBandEditors(args: BandEditorsArgs): BandEditors | null {
  const { oldContainer, newContainer, oldText, newText, language, appearance, theme } = args;
  const [editors, setEditors] = useState<BandEditors | null>(null);
  const models = useRef<monaco.editor.ITextModel[]>([]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: mount-only — the first values seed the editors, later ones flow through the effects below.
  useLayoutEffect(() => {
    const oldHost = oldContainer.current;
    const newHost = newContainer.current;
    if (oldHost === null || newHost === null) return;
    monacoEditor.setTheme(theme);
    const pair: BandEditors = {
      old: monacoEditor.create(oldHost, paneOptions('old', appearance)),
      new: monacoEditor.create(newHost, paneOptions('new', appearance)),
    };
    setEditors(pair);
    return () => {
      pair.old.setModel(null);
      pair.new.setModel(null);
      pair.old.dispose();
      pair.new.dispose();
      for (const model of models.current) model.dispose();
      models.current = [];
      setEditors(null);
    };
  }, []);

  useLayoutEffect(() => {
    if (editors === null) return;
    const next = [monacoEditor.createModel(oldText, language), monacoEditor.createModel(newText, language)];
    editors.old.setModel(next[0]);
    editors.new.setModel(next[1]);
    for (const model of models.current) model.dispose();
    models.current = next;
  }, [editors, oldText, newText, language]);

  useLayoutEffect(() => {
    monacoEditor.setTheme(theme);
  }, [theme]);

  useLayoutEffect(() => {
    if (editors === null) return;
    editors.old.updateOptions(appearanceOptions(appearance));
    editors.new.updateOptions(appearanceOptions(appearance));
  }, [editors, appearance]);

  return editors;
}
