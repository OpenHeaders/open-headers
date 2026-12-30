/**
 * The folds of a collapsed viewer, in both editors: the hidden lines and
 * the one-line strip that stands for them and opens them — a wavy line
 * across the pane, led by where the hidden lines sit in the file when
 * that is known.
 *
 * `setHiddenAreas` is the same call the merge window's compact view
 * rides: on every editor instance, absent from the public types.
 */

import type * as monaco from 'monaco-editor';
import { editor as monacoEditor } from 'monaco-editor/esm/vs/editor/edcore.main';
import { useEffect } from 'react';
import type { Fold } from '../model/folds';
import type { Side } from '../model/scroll-map';
import type { BandEditors } from './use-band-editors';

interface EditorWithHiddenAreas extends monaco.editor.ICodeEditor {
  setHiddenAreas?(ranges: monaco.IRange[], source?: unknown): void;
}

const SOURCE = 'oh-band-diff-folds';

/** What each side's strip says of its fold, parallel to the folds; '' where nothing is known. */
export type FoldPlaces = Record<Side, readonly string[]>;

export interface BandFoldsArgs {
  editors: BandEditors | null;
  folds: readonly Fold[];
  places: FoldPlaces;
  /** What a strip reads on a hover for the count of lines it stands for. */
  label: (count: number) => string;
  expandTitle: string;
  onOpen: (fold: Fold) => void;
}

/** A zone's own node lies under the editor's text layer; the strip inside it is raised over that layer to take a press. */
function strip(place: string, title: string, name: string, onPress: () => void): HTMLElement {
  const zone = document.createElement('div');
  const node = document.createElement('div');
  node.className = 'oh-band-diff__fold';
  node.title = title;
  node.setAttribute('role', 'button');
  node.setAttribute('aria-label', name);
  if (place !== '') {
    const words = document.createElement('span');
    words.className = 'oh-band-diff__fold-place';
    words.textContent = place;
    node.appendChild(words);
  }
  const wave = document.createElement('i');
  wave.className = 'oh-band-diff__fold-wave';
  node.appendChild(wave);
  // The editor takes a mousedown for its caret before a click is made of it.
  node.addEventListener('mousedown', (event) => event.stopPropagation());
  node.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    onPress();
  });
  zone.appendChild(node);
  return zone;
}

export function useBandFolds({ editors, folds, places, label, expandTitle, onOpen }: BandFoldsArgs): void {
  useEffect(() => {
    if (editors === null) return;
    const sides: Side[] = ['old', 'new'];
    const undo = sides.map((side) => {
      const editor: EditorWithHiddenAreas = editors[side];
      const ranges = folds.map((fold) =>
        side === 'old' ? [fold.oldStart, fold.oldEnd] : [fold.newStart, fold.newEnd],
      );
      editor.setHiddenAreas?.(
        ranges.map(([start, end]) => ({
          startLineNumber: start + 1,
          startColumn: 1,
          endLineNumber: end,
          endColumn: 1,
        })),
        SOURCE,
      );
      const zones: string[] = [];
      const height = editor.getOption(monacoEditor.EditorOption.lineHeight);
      editor.changeViewZones((accessor) => {
        folds.forEach((fold, index) => {
          const [start, end] = ranges[index];
          zones.push(
            accessor.addZone({
              afterLineNumber: start,
              heightInPx: height,
              // The line under the strip is one of those it hides; without this the strip has no height.
              showInHiddenAreas: true,
              domNode: strip(places[side][index] ?? '', label(end - start), expandTitle, () => onOpen(fold)),
            }),
          );
        });
      });
      return (): void => {
        editor.changeViewZones((accessor) => {
          for (const zone of zones) accessor.removeZone(zone);
        });
        editor.setHiddenAreas?.([], SOURCE);
      };
    });
    return () => {
      for (const clear of undo) clear();
    };
  }, [editors, folds, places, label, expandTitle, onOpen]);
}
