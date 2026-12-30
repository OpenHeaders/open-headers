/**
 * The folds of a collapsed viewer, in both editors: the hidden lines and
 * the one-line strip that stands for them and opens them — a wavy line
 * from the pane's edge to its other edge, under a label that says where
 * the hidden lines sit in the file when that is known.
 *
 * `setHiddenAreas` is the same call the merge window's compact view
 * rides: on every editor instance, absent from the public types.
 */

import type * as monaco from 'monaco-editor';
import { editor as monacoEditor } from 'monaco-editor/esm/vs/editor/edcore.main';
import { useLayoutEffect } from 'react';
import { WAVE } from '../model/band-path';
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
  /** The fold under the pointer, by its index, or -1: the gutter draws that fold's line as the strips do. */
  onLit: (index: number) => void;
}

/** A stretch of a fold's line in one pane: the zone the editor places, and in it the node that is seen and pressed. */
interface Stretch {
  zone: HTMLElement;
  node: HTMLElement;
}

interface StretchActs {
  onPress: () => void;
  onPointer: (over: boolean) => void;
}

/** A zone's own node lies under the editor's text layer; the node in it is raised over that layer to take a press. */
function stretch(className: string, acts: StretchActs): Stretch {
  const zone = document.createElement('div');
  const node = document.createElement('div');
  node.className = className;
  const wave = document.createElement('i');
  wave.className = 'oh-band-diff__fold-wave';
  node.appendChild(wave);
  node.addEventListener('mouseenter', () => acts.onPointer(true));
  node.addEventListener('mouseleave', () => acts.onPointer(false));
  // The editor takes a mousedown for its caret before a click is made of it.
  node.addEventListener('mousedown', (event) => event.stopPropagation());
  node.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    acts.onPress();
  });
  zone.appendChild(node);
  return { zone, node };
}

/** The strip over the text: the line, and on it the place the fold's lines sit at. */
function strip(place: string, title: string, name: string, acts: StretchActs): Stretch {
  const made = stretch('oh-band-diff__fold', acts);
  made.node.title = title;
  made.node.setAttribute('role', 'button');
  made.node.setAttribute('aria-label', name);
  if (place !== '') {
    const words = document.createElement('span');
    words.className = 'oh-band-diff__fold-place';
    words.textContent = place;
    made.node.appendChild(words);
  }
  return made;
}

/** The line's stretch over the editor's own margin, before the text: the strip's, to the eye and to a press. */
function lead(title: string, acts: StretchActs): Stretch {
  const made = stretch('oh-band-diff__fold oh-band-diff__fold--margin', acts);
  made.node.title = title;
  made.node.setAttribute('aria-hidden', 'true');
  return made;
}

/**
 * One wave runs across the viewer from the old pane's left edge. Each
 * pane's strips are told how far along it their left edges stand — the
 * margin's stretch, and the text's, which moves with a sideways scroll
 * — and the gutter is answered where along it its own left edge stands.
 */
export function phaseFoldStrips(editors: BandEditors, gutterWidth: number): number {
  const old = editors.old.getLayoutInfo();
  const newEdge = old.width + gutterWidth;
  const tell = (host: HTMLElement, name: string, edge: number): void => {
    const value = `${-(((edge % WAVE.length) + WAVE.length) % WAVE.length)}px`;
    if (host.style.getPropertyValue(name) !== value) host.style.setProperty(name, value);
  };
  const newHost = editors.new.getContainerDomNode();
  tell(editors.old.getContainerDomNode(), '--oh-band-wave-at', old.contentLeft - editors.old.getScrollLeft());
  tell(newHost, '--oh-band-wave-margin-at', newEdge);
  tell(newHost, '--oh-band-wave-at', newEdge + editors.new.getLayoutInfo().contentLeft - editors.new.getScrollLeft());
  return old.width;
}

export function useBandFolds({ editors, folds, places, label, expandTitle, onOpen, onLit }: BandFoldsArgs): void {
  useLayoutEffect(() => {
    if (editors === null) return;
    const sides: Side[] = ['old', 'new'];
    // A fold has its stretches in each pane; the pointer over any lights them all, and the gutter between them.
    const nodes: HTMLElement[][] = folds.map(() => []);
    const light = (index: number): void => {
      nodes.forEach((own, at) => {
        for (const node of own) node.toggleAttribute('data-lit', at === index);
      });
      onLit(index);
    };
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
          const title = label(end - start);
          const acts: StretchActs = {
            onPress: () => onOpen(fold),
            onPointer: (over) => light(over ? index : -1),
          };
          const over = strip(places[side][index] ?? '', title, expandTitle, acts);
          const before = lead(title, acts);
          nodes[index].push(over.node, before.node);
          zones.push(
            accessor.addZone({
              afterLineNumber: start,
              heightInPx: height,
              // The line under the strip is one of those it hides; without this the strip has no height.
              showInHiddenAreas: true,
              domNode: over.zone,
              marginDomNode: before.zone,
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
      // A strip taken away under the pointer says no leave.
      onLit(-1);
    };
  }, [editors, folds, places, label, expandTitle, onOpen, onLit]);
}
