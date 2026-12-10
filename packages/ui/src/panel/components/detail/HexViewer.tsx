import { useFixedRowWindow } from '@openheaders/ui/shared/virtual-window';
import { useLayoutEffect, useRef } from 'react';
import { hexRow, hexRowCount } from '../../data/byte-rows';

interface HexViewerProps {
  data: Uint8Array;
}

/** One row's height — the window's and the stylesheet's (`.dt-hex-row`). */
const HEX_ROW_PX = 20;

/** Bytes as a hex dump: only the rows in view are mounted, whatever the body's length. */
export default function HexViewer({ data }: HexViewerProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const rowWindow = useFixedRowWindow(scroller, hexRowCount(data), HEX_ROW_PX);

  // biome-ignore lint/correctness/useExhaustiveDependencies: other bytes start at the top
  useLayoutEffect(() => {
    if (scroller.current !== null) scroller.current.scrollTop = 0;
    rowWindow.remeasure();
  }, [data]);

  const rows: React.ReactNode[] = [];
  for (let row = rowWindow.start; row < rowWindow.end; row++) {
    const cut = hexRow(data, row);
    rows.push(
      <div key={row} className="dt-hex-row">
        <span className="dt-hex-offset">{cut.offset}</span>
        <span className="dt-hex-bytes">{cut.hex}</span>
        <span className="dt-hex-ascii">{cut.ascii}</span>
      </div>,
    );
  }

  return (
    <div className="dt-hex-viewer" ref={scroller} onScroll={rowWindow.onScroll}>
      <div style={{ height: rowWindow.spacerPx }}>
        <div style={{ transform: `translateY(${rowWindow.offsetPx}px)` }}>{rows}</div>
      </div>
    </div>
  );
}
