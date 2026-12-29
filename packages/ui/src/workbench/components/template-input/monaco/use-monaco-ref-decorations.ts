/**
 * useMonacoRefDecorations — paints every reference in view with the
 * line input's dress (resolved, unresolved, no-value, editing) as inline
 * decorations, read through the host's grammar. Only the visible
 * ranges are walked, re-derived on edit, scroll, layout and caret
 * moves, so a megabyte body never carries a decoration per line; the
 * classifier is the shared one, so a variable created or removed
 * elsewhere repaints the buffer.
 */

import type { SuggestionContext } from '@openheaders/core/variables';
import type * as monaco from 'monaco-editor';
import { useEffect } from 'react';
import { useAutoSuggestionContext } from '../SuggestionContextProvider';
import { useRefClassifier } from '../use-ref-classifier';
import { collectRefDecorations, toMonacoRefDecorations, type VisibleLine } from './monaco-ref-decorations';
import { type MonacoRefGrammar, TEMPLATE_REF_GRAMMAR } from './ref-grammar';

export interface MonacoRefDecorationsOptions {
  enabled: boolean;
  /** Scope override; the nearest `SuggestionContextProvider` otherwise. */
  context?: SuggestionContext;
  /** Where a reference stands; the body editors' `{{ref}}` otherwise. */
  grammar?: MonacoRefGrammar;
}

export function useMonacoRefDecorations(
  editor: monaco.editor.IStandaloneCodeEditor | null,
  { enabled, context: contextOverride, grammar = TEMPLATE_REF_GRAMMAR }: MonacoRefDecorationsOptions,
): void {
  const autoContext = useAutoSuggestionContext();
  const context = contextOverride ?? autoContext;
  const classify = useRefClassifier(context.collectionId, context.mockAnswer, context.request);

  useEffect(() => {
    if (!editor || !enabled) return;
    const collection = editor.createDecorationsCollection();
    const paint = () => {
      const model = editor.getModel();
      if (!model) {
        collection.clear();
        return;
      }
      const lines: VisibleLine[] = [];
      for (const range of editor.getVisibleRanges()) {
        for (let lineNumber = range.startLineNumber; lineNumber <= range.endLineNumber; lineNumber++) {
          lines.push({ lineNumber, text: model.getLineContent(lineNumber) });
        }
      }
      collection.set(toMonacoRefDecorations(collectRefDecorations(lines, editor.getPosition(), classify, grammar)));
    };
    paint();
    const subscriptions = [
      editor.onDidChangeModelContent(paint),
      editor.onDidScrollChange(paint),
      editor.onDidLayoutChange(paint),
      editor.onDidChangeCursorPosition(paint),
    ];
    return () => {
      for (const subscription of subscriptions) subscription.dispose();
      collection.clear();
    };
  }, [editor, enabled, classify, grammar]);
}
