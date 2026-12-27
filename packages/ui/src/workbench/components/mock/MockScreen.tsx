/**
 * MockScreen — a mock's one screen (the mocks plan, ruling 36): what the
 * mock answers on the left, and docked beside it what it took and what
 * it keeps — always in view.
 *
 * The two share one grid whose docked track is a custom property, as a
 * workflow's graph and its panel do: the divider's drag writes that
 * property and nothing else, so a resize of the pane is the layout
 * engine's alone. An editor pane too narrow for the two side by side
 * stacks them, and the stylesheet alone decides which it is
 * (`.oh-mock-screen`, the workbench's editor stylesheet): both dividers
 * are always mounted, and the layout shows the one it uses.
 */

import { Sash, type SashSession } from '@openheaders/ui/shared/dock-layout';
import type React from 'react';
import { useCallback, useLayoutEffect, useRef } from 'react';

const RUN_WIDTH_VAR = '--oh-mock-run-width';
const RUN_HEIGHT_VAR = '--oh-mock-run-height';
const RUN_WIDTH_MIN = 260;
const RUN_HEIGHT_MIN = 120;
/** What a drag of a divider leaves the left side, along the divider's axis. */
const ANSWERS_WIDTH_MIN = 320;
const ANSWERS_HEIGHT_MIN = 160;

/**
 * Where each divider was last dragged to — kept for this page's life,
 * for every mock's tab. `null` leaves the stylesheet's own default.
 */
const dragged: { width: number | null; height: number | null } = { width: null, height: null };

function applyTrack(root: HTMLElement, name: string, px: number | null): void {
  if (px === null) root.style.removeProperty(name);
  else root.style.setProperty(name, `${px}px`);
}

function applyDragged(root: HTMLElement): void {
  applyTrack(root, RUN_WIDTH_VAR, dragged.width);
  applyTrack(root, RUN_HEIGHT_VAR, dragged.height);
}

interface MockScreenProps {
  /** What the mock answers: its routes, its settings. */
  answers: React.ReactNode;
  /** What its run left: its log, its state. */
  run: React.ReactNode;
}

const MockScreen: React.FC<MockScreenProps> = ({ answers, run }) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const runRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    if (rootRef.current) applyDragged(rootRef.current);
  }, []);

  const beginWidth = useCallback((): SashSession | null => {
    const root = rootRef.current;
    const pane = runRef.current;
    if (!root || !pane) return null;
    return {
      start: pane.clientWidth,
      min: RUN_WIDTH_MIN,
      max: Math.max(RUN_WIDTH_MIN, root.clientWidth - ANSWERS_WIDTH_MIN),
      apply: (px) => root.style.setProperty(RUN_WIDTH_VAR, `${px}px`),
      commit: (px) => {
        dragged.width = Math.round(px);
      },
    };
  }, []);

  const beginHeight = useCallback((): SashSession | null => {
    const root = rootRef.current;
    const pane = runRef.current;
    if (!root || !pane) return null;
    return {
      start: pane.clientHeight,
      min: RUN_HEIGHT_MIN,
      max: Math.max(RUN_HEIGHT_MIN, root.clientHeight - ANSWERS_HEIGHT_MIN),
      apply: (px) => root.style.setProperty(RUN_HEIGHT_VAR, `${px}px`),
      commit: (px) => {
        dragged.height = Math.round(px);
      },
    };
  }, []);

  const resetWidth = useCallback(() => {
    dragged.width = null;
    if (rootRef.current) applyDragged(rootRef.current);
  }, []);

  const resetHeight = useCallback(() => {
    dragged.height = null;
    if (rootRef.current) applyDragged(rootRef.current);
  }, []);

  return (
    <div ref={rootRef} className="oh-mock-screen" data-testid="mock-screen">
      <div className="oh-mock-answers" data-testid="mock-answers">
        {answers}
      </div>
      <aside ref={runRef} className="oh-mock-run" data-testid="mock-run">
        <Sash axis="x" edge="start" begin={beginWidth} onReset={resetWidth} />
        <Sash axis="y" edge="start" begin={beginHeight} onReset={resetHeight} />
        {/* The pane's own room is what the Log lays itself out by. */}
        <div className="oh-mock-run-body">{run}</div>
      </aside>
    </div>
  );
};

export default MockScreen;
