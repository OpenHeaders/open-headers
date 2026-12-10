import { useFixedRowWindow } from '@openheaders/ui/shared/virtual-window';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { TextRowCut } from '../../data/byte-rows';

interface TextRowsProps {
  text: string;
  /** How the text is cut to the columns the pane has. */
  cut: (text: string, columns: number) => TextRowCut;
}

/** One row's height — the window's and the stylesheet's (`.dt-body-row`). */
const TEXT_ROW_PX = 18;

/** The characters the width of one is read from. */
const PROBE = '0'.repeat(64);

/** Columns drawn in a pane with no width yet (an unlaid-out mount, jsdom). */
const UNLAID_COLUMNS = 80;

/**
 * A long text in a fixed-width face, cut to the pane's columns and drawn as
 * rows of one height: only the rows in view are mounted, so a text of any
 * length is drawn at once.
 */
export default function TextRows({ text, cut }: TextRowsProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLSpanElement>(null);
  const [columns, setColumns] = useState<number | null>(null);

  // The columns are read before paint, so the first frame is already cut to the pane.
  useLayoutEffect(() => {
    const el = scroller.current;
    const mark = probe.current;
    if (el === null || mark === null) return;
    const measure = (): void => {
      const style = getComputedStyle(el);
      const paddingPx = (Number.parseFloat(style.paddingLeft) || 0) + (Number.parseFloat(style.paddingRight) || 0);
      const widthPx = el.clientWidth - paddingPx;
      const characterPx = mark.getBoundingClientRect().width / PROBE.length;
      setColumns(widthPx > 0 && characterPx > 0 ? Math.max(1, Math.floor(widthPx / characterPx)) : UNLAID_COLUMNS);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const rows = useMemo(() => (columns === null ? null : cut(text, columns)), [text, columns, cut]);
  const rowWindow = useFixedRowWindow(scroller, rows?.count ?? 0, TEXT_ROW_PX);

  // biome-ignore lint/correctness/useExhaustiveDependencies: another text starts at the top
  useLayoutEffect(() => {
    if (scroller.current !== null) scroller.current.scrollTop = 0;
    rowWindow.remeasure();
  }, [text]);

  const mounted: React.ReactNode[] = [];
  if (rows !== null) {
    for (let row = rowWindow.start; row < rowWindow.end; row++) {
      mounted.push(
        <div key={row} className="dt-body-row">
          {rows.row(row)}
        </div>,
      );
    }
  }

  return (
    <div className="dt-body-rows" ref={scroller} onScroll={rowWindow.onScroll}>
      <div className="dt-body-rows-probe" aria-hidden="true">
        <span ref={probe}>{PROBE}</span>
      </div>
      <div style={{ height: rowWindow.spacerPx }}>
        <div style={{ transform: `translateY(${rowWindow.offsetPx}px)` }}>{mounted}</div>
      </div>
    </div>
  );
}
