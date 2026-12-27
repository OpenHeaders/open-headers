/**
 * useMonacoRefHover — a `{{ref}}` under the pointer opens the shared
 * variable popover (the readout, edit and create surface the line
 * input's spans open), anchored on the span the decoration plane
 * painted. Mirrors the line input: the ref under the caret (editing)
 * never opens one; leaving the span schedules the host's grace close;
 * leaving the editor hands the host the element the pointer entered,
 * so a move into the popover keeps it; an edit closes it at once —
 * Monaco re-renders the line's spans, which would leave the popover
 * anchored on a detached element.
 *
 * Monaco's own hover pauses while a reference is under the pointer —
 * the language's diagnostics widget (a JSON service reads an unquoted
 * `{{ref}}` as an error) would otherwise surface under ours — and
 * resumes with the host's setting on leaving. Flipping the option
 * makes the hover controller re-hook, which cancels a scheduled show
 * and hides the widget.
 *
 * The host is read through a ref: its api identity follows its open
 * state (its `open` closes over the state), so an effect keyed on it
 * would re-subscribe on every open and lose the hovered reference
 * mid-session — the move out would then find nothing to close.
 */

import type { SuggestionContext } from '@openheaders/core/variables';
import type * as monaco from 'monaco-editor';
import { useEffect, useRef } from 'react';
import { useStatedRequest } from '../../mock/mock-references';
import { useAutoSuggestionContext } from '../SuggestionContextProvider';
import { useVariablePopover } from '../VariablePopoverHost';
import { findRefAt, MONACO_REF_CLASS, MONACO_REF_EDITING_CLASS } from './monaco-ref-decorations';
import { type MonacoRefGrammar, TEMPLATE_REF_GRAMMAR } from './ref-grammar';

export interface MonacoRefHoverOptions {
  enabled: boolean;
  /** Scope override; the nearest `SuggestionContextProvider` otherwise. */
  context?: SuggestionContext;
  /** Where a reference stands; the body editors' `{{ref}}` otherwise. */
  grammar?: MonacoRefGrammar;
}

export function useMonacoRefHover(
  editor: monaco.editor.IStandaloneCodeEditor | null,
  { enabled, context: contextOverride, grammar = TEMPLATE_REF_GRAMMAR }: MonacoRefHoverOptions,
): void {
  const autoContext = useAutoSuggestionContext();
  const context = contextOverride ?? autoContext;
  const { collectionId, mockAnswer } = context;
  // The request this buffer is a body of, handed to the card: the host is drawn outside every editor.
  const request = useStatedRequest();
  const popoverHost = useVariablePopover();
  const hostRef = useRef(popoverHost);
  hostRef.current = popoverHost;
  // The ref the popover is open for, as `line:start` — a move within
  // the same ref never reopens, a move onto another one does.
  const hoveredRef = useRef<string | null>(null);

  useEffect(() => {
    if (!editor || !enabled) return;
    let nativeHover: { previous: monaco.editor.IEditorHoverOptions | undefined } | null = null;
    const pauseNativeHover = () => {
      if (nativeHover) return;
      nativeHover = { previous: editor.getRawOptions().hover };
      editor.updateOptions({ hover: { enabled: false } });
    };
    const resumeNativeHover = () => {
      if (!nativeHover) return;
      editor.updateOptions({ hover: nativeHover.previous });
      nativeHover = null;
    };
    const leave = (relatedTarget?: EventTarget | null) => {
      resumeNativeHover();
      if (hoveredRef.current === null) return;
      hoveredRef.current = null;
      hostRef.current.scheduleClose(relatedTarget);
    };
    const subscriptions = [
      editor.onMouseMove((e) => {
        const span = e.target.element?.closest<HTMLElement>(`.${MONACO_REF_CLASS}`) ?? null;
        const position = e.target.position;
        const model = editor.getModel();
        if (!span || !position || !model || span.classList.contains(MONACO_REF_EDITING_CLASS)) {
          leave();
          return;
        }
        const ref = findRefAt(model.getLineContent(position.lineNumber), position.column, grammar);
        if (!ref) {
          leave();
          return;
        }
        pauseNativeHover();
        const key = `${position.lineNumber}:${ref.startColumn}`;
        if (key === hoveredRef.current) return;
        hoveredRef.current = key;
        hostRef.current.open({ anchorEl: span, reference: ref.inner, collectionId, mockAnswer, request });
      }),
      editor.onMouseLeave((e) => leave(e.event.browserEvent.relatedTarget)),
      editor.onDidChangeModelContent(() => {
        resumeNativeHover();
        if (hoveredRef.current === null) return;
        hoveredRef.current = null;
        hostRef.current.closeNow();
      }),
    ];
    return () => {
      for (const subscription of subscriptions) subscription.dispose();
      resumeNativeHover();
      hoveredRef.current = null;
    };
  }, [editor, enabled, collectionId, mockAnswer, request, grammar]);
}
