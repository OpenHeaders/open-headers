/**
 * StackedSplit — two panes one above the other, with a divider that is
 * dragged to give one of them more of the height.
 *
 * The split is a share of the container's height, so it holds as the panel
 * changes size; neither pane is dragged below {@link MIN_PANE_PX}. The
 * side-by-side twin is `SplitBodyView`.
 */

import { useCallback, useRef, useState } from 'react';

/** The least height either pane is dragged to. */
const MIN_PANE_PX = 96;

interface StackedSplitProps {
  readonly top: React.ReactNode;
  readonly bottom: React.ReactNode;
  /** The share of the height the upper pane opens with. */
  readonly initialTopShare?: number;
}

export function StackedSplit({ top, bottom, initialTopShare = 0.5 }: StackedSplitProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const [topShare, setTopShare] = useState(initialTopShare);

  const resizeToClientY = useCallback((clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.height <= 0) return;
    // A container too short for two least panes still splits evenly.
    const least = Math.min(0.5, MIN_PANE_PX / rect.height);
    setTopShare(Math.max(least, Math.min(1 - least, (clientY - rect.top) / rect.height)));
  }, []);

  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
  }, []);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (draggingRef.current) resizeToClientY(e.clientY);
    },
    [resizeToClientY],
  );

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  }, []);

  return (
    <div className="dt-stacked-split" ref={containerRef}>
      <section className="dt-stacked-split-pane" style={{ flex: `0 0 ${topShare * 100}%` }}>
        {top}
      </section>
      <div
        className="dt-stacked-split-divider"
        data-testid="oh-stacked-split-divider"
        role="separator"
        aria-orientation="horizontal"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      />
      <section className="dt-stacked-split-pane" style={{ flex: '1 1 0' }}>
        {bottom}
      </section>
    </div>
  );
}
