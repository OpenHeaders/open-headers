/**
 * useRoomAbsentName — a script buffer underlines each use of the name
 * the engine's room has not (`./room-absent-name`), with one sentence
 * that says so. Only on a host whose scripts run in that room (the
 * `scriptEngineRoom` capability): elsewhere the name works and nothing
 * is marked.
 *
 * The marks are the editor's own, under an owner of their own, beside
 * whatever the language service marks: neither clears the other's. They
 * follow the buffer — checked when it mounts, when its model is
 * swapped, and a moment after its last edit — and go with the editor.
 * An answer that arrives for a buffer edited since it was asked is
 * dropped.
 */

import { getCapability } from '@openheaders/core/capabilities';
import type * as monaco from 'monaco-editor';
import { useEffect } from 'react';
import { askScriptDeclarations } from '../monaco/script-declarations';
import { absentNameUses } from './room-absent-name';

/** The owner the editor's own marks stand under. */
export const ROOM_ABSENT_NAME_MARKS = 'oh-script-room';

/** How long after the last edit a buffer is checked again. */
const CHECK_AFTER_MS = 250;

/** The part of the Monaco namespace the marks are set through. */
type MarksApi = Pick<typeof monaco, 'MarkerSeverity'> & { editor: Pick<typeof monaco.editor, 'setModelMarkers'> };

export interface RoomAbsentNameOptions {
  /** The buffer holds a script that runs in a script room. */
  enabled: boolean;
  /** The sentence a mark says. */
  message: string;
}

export function useRoomAbsentName(
  editor: monaco.editor.IStandaloneCodeEditor | null,
  monacoApi: MarksApi | null,
  { enabled, message }: RoomAbsentNameOptions,
): void {
  useEffect(() => {
    if (!editor || !monacoApi || !enabled) return;
    if (getCapability('scriptEngineRoom')?.() !== true) return;

    let checks = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const check = async () => {
      checks += 1;
      const mine = checks;
      const model = editor.getModel();
      if (!model) return;
      const version = model.getVersionId();
      const uses = await absentNameUses(model.getValue(), (offset) => askScriptDeclarations(model.uri, offset));
      if (mine !== checks || model.isDisposed() || model.getVersionId() !== version) return;
      monacoApi.editor.setModelMarkers(
        model,
        ROOM_ABSENT_NAME_MARKS,
        uses.map((use) => {
          const from = model.getPositionAt(use.offset);
          const to = model.getPositionAt(use.offset + use.length);
          return {
            severity: monacoApi.MarkerSeverity.Warning,
            message,
            startLineNumber: from.lineNumber,
            startColumn: from.column,
            endLineNumber: to.lineNumber,
            endColumn: to.column,
          };
        }),
      );
    };
    // A language service that could not answer marks nothing; the next edit asks again.
    const checkNow = () => void check().catch(() => {});
    const checkSoon = () => {
      clearTimeout(timer);
      timer = setTimeout(checkNow, CHECK_AFTER_MS);
    };

    checkNow();
    const subscriptions = [editor.onDidChangeModel(checkNow), editor.onDidChangeModelContent(checkSoon)];
    return () => {
      for (const subscription of subscriptions) subscription.dispose();
      clearTimeout(timer);
      checks += 1;
      const model = editor.getModel();
      if (model && !model.isDisposed()) monacoApi.editor.setModelMarkers(model, ROOM_ABSENT_NAME_MARKS, []);
    };
  }, [editor, monacoApi, enabled, message]);
}
