/**
 * A Storage grid's draggable columns: the style that carries the
 * grid-template to the header and every row, and each header cell's
 * grip. The dragged widths are kept by the Storage tool window, above
 * the sections — a section is unmounted when another is shown, and its
 * columns come back as they were left. A grid drawn outside that
 * window keeps its own.
 */

import { type CSSProperties, type RefObject, useMemo } from 'react';
import type { PaneGridModel } from '../pane-grid-columns';
import { type ColumnGrip, usePaneGridColumns } from '../use-pane-grid-columns';

export interface StorageGridColumns {
  /** For the grid element: the template its header and rows read. */
  gridStyle: CSSProperties;
  /** A header cell's grip — none for the column that takes the spare room. */
  resizeFor: (key: string, label: string) => ColumnGrip | undefined;
  /** For the header cell of the column that takes the spare room — a
   *  drag reads from it how much there is left to give. */
  stretchRef: RefObject<HTMLDivElement | null>;
}

export function useStorageGridColumns(model: PaneGridModel): StorageGridColumns {
  const { template, gripFor, stretchRef } = usePaneGridColumns(model);
  const gridStyle = useMemo(() => ({ '--dt-storage-cols': template }) as CSSProperties, [template]);
  return { gridStyle, resizeFor: gripFor, stretchRef };
}
