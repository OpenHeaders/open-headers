/**
 * BandDiffPanes — an old and a new text side by side, each in its own
 * read-only editor, joined across the gutter between them by one band
 * per change. The panes are not padded into alignment: each scrolls on
 * its own lines and one carries the other through the changes.
 *
 * It draws what it is given. The pair's changes arrive computed
 * (`useBandDiffModel`), so the host's toolbar counts the same changes
 * the panes show; the host also owns every choice (highlight, collapse,
 * carry, appearance) and the words on a fold's hover; a fold's strip says
 * where its lines sit in the file when the language has a reader. A pair
 * with no change, collapsed, shows no line at all: one fold across both
 * panes, which a press opens.
 */

import type React from 'react';
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import BandGutter, { type BandGutterHandle, type BandReverts, type BandTicks, REVERT, TICK } from './BandGutter';
import type { GutterWidths } from './model/band-path';
import type { ChangeKind } from './model/changes';
import { computeFolds, type Fold, foldKey } from './model/folds';
import { type Highlight, markChange } from './model/inner-marks';
import type { Side } from './model/scroll-map';
import { structurePaths } from './model/structure-path';
import { paneDecorations } from './monaco/pane-decorations';
import { type BandAppearance, useBandEditors } from './monaco/use-band-editors';
import { type FoldPlaces, useBandFolds } from './monaco/use-band-folds';
import { type BandGeometry, useBandGeometry } from './monaco/use-band-geometry';
import { CARRY_ANCHOR, useBandScroll } from './monaco/use-band-scroll';
import type { BandDiffModel } from './use-band-diff-model';
import './band-diff.css';

/** Lines of context kept beside a change, and the fewest lines worth a fold. */
const FOLD = { context: 4, minimum: 4 };
const DIVIDER_WIDTH = 40;
const NO_FOLDS: readonly Fold[] = [];
/** Between the steps of the place a fold's strip says: `items > 6`. */
const PLACE_JOIN = ' > ';
const NONE_OPENED: ReadonlySet<string> = new Set();

export interface BandDiffPanesHandle {
  /** Brings the next (1) or the previous (-1) change into view. */
  step(by: 1 | -1): void;
}

export interface BandDiffPanesProps {
  ref?: React.Ref<BandDiffPanesHandle>;
  oldText: string;
  newText: string;
  language: string;
  model: BandDiffModel;
  highlight: Highlight;
  collapsed: boolean;
  syncScroll: boolean;
  showLineNumbers: boolean;
  appearance: BandAppearance;
  /** The editors' theme and whether it is a dark one. */
  theme: string;
  dark: boolean;
  foldLabel: (count: number) => string;
  expandTitle: string;
  /** A box beside each change, where the host has something to tick. */
  ticks?: BandTicks;
  /** A mark before each change that gives it up, where the host can write the new side's file. */
  reverts?: BandReverts;
}

/**
 * The gutter's three widths for a pair: a number column wide enough for the longer side, twice, around the
 * divider — the new side's with room at its end for a tick box where the pair has ticks, the old side's with
 * room at its start for a revert mark where the pair has those.
 */
export function bandGutterWidths(
  oldCount: number,
  newCount: number,
  showLineNumbers: boolean,
  ticks = false,
  reverts = false,
): GutterWidths {
  const digits = String(Math.max(oldCount, newCount, 1)).length;
  const column = showLineNumbers ? Math.ceil(digits * 7.3) + 18 : 0;
  return {
    old: column + (reverts ? REVERT.room : 0),
    divider: DIVIDER_WIDTH,
    new: column + (ticks ? TICK.room : 0),
  };
}

/** The width of each outer strip of edge marks; a host lays its own rows over the panes by it. */
export const BAND_EDGE_WIDTH = 7;

/**
 * The marks along one outer edge: where each change lies along the side's text, as a scrollbar would show it —
 * over the whole text when it is taller than the pane, at the lines themselves when it is not.
 */
const EdgeMarks: React.FC<{ side: Side; kinds: readonly ChangeKind[]; geometry: BandGeometry | null }> = ({
  side,
  kinds,
  geometry,
}) => {
  if (geometry === null) return <div className="oh-band-diff__edge" aria-hidden />;
  const old = side === 'old';
  const total = Math.max(old ? geometry.oldEnd : geometry.newEnd, old ? geometry.oldView : geometry.newView, 1);
  return (
    <div className="oh-band-diff__edge" aria-hidden>
      {geometry.changes.map((span, index) => {
        const top = old ? span.oldTop : span.newTop;
        const bottom = old ? span.oldBottom : span.newBottom;
        return (
          <i
            // biome-ignore lint/suspicious/noArrayIndexKey: the marks are the changes in their own order, redrawn whole.
            key={index}
            data-kind={kinds[index]}
            style={{ top: `${(top / total) * 100}%`, height: `${((bottom - top) / total) * 100}%` }}
          />
        );
      })}
    </div>
  );
};

const BandDiffPanes: React.FC<BandDiffPanesProps> = ({
  ref,
  oldText,
  newText,
  language,
  model,
  highlight,
  collapsed,
  syncScroll,
  showLineNumbers,
  appearance,
  theme,
  dark,
  foldLabel,
  expandTitle,
  ticks,
  reverts,
}) => {
  const { oldLines, newLines, changes } = model;
  const oldContainer = useRef<HTMLDivElement | null>(null);
  const newContainer = useRef<HTMLDivElement | null>(null);
  const gutter = useRef<BandGutterHandle | null>(null);
  const frame = useRef(0);
  const current = useRef(-1);

  const marks = useMemo(
    () =>
      changes.map((change) =>
        change.kind === 'modified'
          ? markChange(
              oldLines.slice(change.oldStart, change.oldEnd),
              newLines.slice(change.newStart, change.newEnd),
              highlight,
            )
          : null,
      ),
    [changes, oldLines, newLines, highlight],
  );
  const kinds = useMemo(() => changes.map((change) => change.kind), [changes]);
  const widths = useMemo(
    () =>
      bandGutterWidths(oldLines.length, newLines.length, showLineNumbers, ticks !== undefined, reverts !== undefined),
    [oldLines, newLines, showLineNumbers, ticks, reverts],
  );

  // The folds a press has opened stay open while the same changes are shown collapsed.
  const [opened, setOpened] = useState<ReadonlySet<string>>(NONE_OPENED);
  const [wholeOpened, setWholeOpened] = useState(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: other changes, or a collapse turned off, start from every fold closed.
  useLayoutEffect(() => {
    setOpened(NONE_OPENED);
    setWholeOpened(false);
    current.current = -1;
  }, [changes, collapsed]);
  // A pair with no change, collapsed, is one fold: no line of it is drawn until that fold is pressed.
  const whole = collapsed && changes.length === 0 && !wholeOpened;
  const folds = useMemo(() => {
    if (!collapsed) return NO_FOLDS;
    return computeFolds(changes, oldLines.length, newLines.length, FOLD).filter((fold) => !opened.has(foldKey(fold)));
  }, [collapsed, changes, oldLines, newLines, opened]);
  // What each fold's strip says: where the last line it hides sits in the file, on each side.
  const places = useMemo<FoldPlaces>(() => {
    const said = (lines: readonly string[], ends: readonly number[]): string[] => {
      const last = ends.map((end) => end - 1);
      const paths = structurePaths(lines, language, last);
      return ends.map((_, index) => (paths?.[index] ?? []).join(PLACE_JOIN));
    };
    return {
      old: said(oldLines, folds.map((fold) => fold.oldEnd)),
      new: said(newLines, folds.map((fold) => fold.newEnd)),
    };
  }, [folds, oldLines, newLines, language]);
  const openFold = useCallback((fold: Fold) => {
    setOpened((keys) => new Set(keys).add(foldKey(fold)));
  }, []);

  const [measured, setMeasured] = useState<BandGeometry | null>(null);
  const requestDraw = useCallback(() => {
    if (frame.current !== 0) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      gutter.current?.draw();
    });
  }, []);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  const onMeasured = useCallback(
    (geometry: BandGeometry) => {
      setMeasured(geometry);
      requestDraw();
    },
    [requestDraw],
  );

  const editors = useBandEditors({ oldContainer, newContainer, oldText, newText, language, appearance, theme });

  useLayoutEffect(() => {
    if (editors === null) return;
    const painted = [
      editors.old.createDecorationsCollection(paneDecorations('old', changes, marks, oldLines.length)),
      editors.new.createDecorationsCollection(paneDecorations('new', changes, marks, newLines.length)),
    ];
    return () => {
      for (const collection of painted) collection.clear();
    };
  }, [editors, changes, marks, oldLines, newLines]);

  // The fold under the pointer: its strips say it, and the gutter's next frame draws its line as they do.
  const lit = useRef(-1);
  const lightFold = useCallback(
    (index: number) => {
      lit.current = index;
      requestDraw();
    },
    [requestDraw],
  );
  useBandFolds({ editors, folds, places, label: foldLabel, expandTitle, onOpen: openFold, onLit: lightFold });
  const geometry = useBandGeometry({
    editors,
    changes,
    folds,
    oldCount: oldLines.length,
    newCount: newLines.length,
    onMeasured,
  });
  useBandScroll({ editors, geometry, sync: syncScroll, onScroll: requestDraw });

  // The gutter, and the gap round a fold's label, stand on the editors' own ground, whatever the theme makes it.
  const root = useRef<HTMLDivElement | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the theme is read for its change alone — the editors' ground moves with it.
  useLayoutEffect(() => {
    const pane = editors?.new.getDomNode();
    if (pane === null || pane === undefined) return;
    const ground = getComputedStyle(pane).getPropertyValue('--vscode-editor-background');
    root.current?.style.setProperty('--oh-band-ground', ground);
  }, [editors, theme]);

  // The gutter draws what the last render gave it: the kinds, the widths, whether numbers show.
  useEffect(requestDraw);

  useImperativeHandle(ref, () => ({
    step(by): void {
      const spans = geometry.current.changes;
      if (editors === null || spans.length === 0) return;
      current.current = Math.max(0, Math.min(spans.length - 1, current.current + by));
      const span = spans[current.current];
      const anchor = editors.new.getLayoutInfo().height * CARRY_ANCHOR;
      editors.new.setScrollTop(Math.max(0, span.newTop - anchor));
      if (!syncScroll) editors.old.setScrollTop(Math.max(0, span.oldTop - anchor));
    },
  }));

  return (
    <div
      ref={root}
      className={dark ? 'oh-band-diff oh-band-diff--dark' : 'oh-band-diff'}
      data-testid="band-diff-panes"
    >
      <EdgeMarks side="old" kinds={kinds} geometry={measured} />
      <div className="oh-band-diff__pane oh-band-diff__pane--old" data-testid="band-diff-old">
        <div ref={oldContainer} />
      </div>
      <BandGutter
        ref={gutter}
        editors={editors}
        geometry={geometry}
        changes={changes}
        kinds={kinds}
        oldCount={oldLines.length}
        newCount={newLines.length}
        showNumbers={showLineNumbers}
        widths={widths}
        ticks={ticks}
        reverts={reverts}
        lit={lit}
      />
      <div className="oh-band-diff__pane oh-band-diff__pane--new" data-testid="band-diff-new">
        <div ref={newContainer} />
      </div>
      <EdgeMarks side="new" kinds={kinds} geometry={measured} />
      {whole && (
        // Over the editors, which an editor cannot be told to hide whole: the frame of the panes, and the one fold.
        <div className="oh-band-diff__same" data-testid="band-diff-same">
          <div className="oh-band-diff__edge" aria-hidden />
          <div className="oh-band-diff__pane" />
          <div
            className="oh-band-diff__gutter"
            style={{ flex: `0 0 ${widths.old + widths.divider + widths.new}px` }}
            aria-hidden
          />
          <div className="oh-band-diff__pane" />
          <div className="oh-band-diff__edge" aria-hidden />
          <button
            type="button"
            className="oh-band-diff__fold oh-band-diff__same-fold"
            title={foldLabel(Math.max(oldLines.length, newLines.length))}
            aria-label={expandTitle}
            onClick={() => setWholeOpened(true)}
            data-testid="band-diff-same-fold"
          >
            <i className="oh-band-diff__fold-wave" />
          </button>
        </div>
      )}
    </div>
  );
};

export default BandDiffPanes;
