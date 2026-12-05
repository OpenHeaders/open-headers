/**
 * A Storage grid's draggable columns: the style that carries the
 * grid-template to the header and every row, and each header cell's
 * grip. The dragged widths are kept by the Storage tool window, above
 * the sections — a section is unmounted when another is shown, and its
 * columns come back as they were left. A grid drawn outside that
 * window keeps its own.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import {
  type CSSProperties,
  createContext,
  type Dispatch,
  type ReactNode,
  type RefObject,
  type SetStateAction,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import { type ColumnWidths, type ColumnWidthsState, useColumnResize } from '../use-column-resize';
import type { StorageColumnResize } from './StorageColumnHeaderCell';
import {
  type StorageGridModel,
  storageColumnMinWidth,
  storageGridTemplate,
  storageGripEdge,
  storageGrowRoom,
} from './storage-grid-columns';

type WidthsByGrid = Readonly<Record<string, ColumnWidths<string>>>;

interface HeldWidths {
  byGrid: WidthsByGrid;
  setByGrid: Dispatch<SetStateAction<WidthsByGrid>>;
}

const StorageGridWidthsContext = createContext<HeldWidths | null>(null);

const NO_WIDTHS: ColumnWidths<string> = {};

export function StorageGridWidthsProvider({ children }: { children: ReactNode }) {
  const [byGrid, setByGrid] = useState<WidthsByGrid>({});
  const held = useMemo(() => ({ byGrid, setByGrid }), [byGrid]);
  return <StorageGridWidthsContext.Provider value={held}>{children}</StorageGridWidthsContext.Provider>;
}

export interface StorageGridColumns {
  /** For the grid element: the template its header and rows read. */
  gridStyle: CSSProperties;
  /** A header cell's grip — none for the column that takes the spare room. */
  resizeFor: (key: string, label: string) => StorageColumnResize | undefined;
  /** For the header cell of the column that takes the spare room — a
   *  drag reads from it how much there is left to give. */
  stretchRef: RefObject<HTMLDivElement | null>;
}

export function useStorageGridColumns(model: StorageGridModel): StorageGridColumns {
  const t = useT();
  const held = useContext(StorageGridWidthsContext);
  const gridId = model.id;
  const heldWidths = held?.byGrid[gridId] ?? NO_WIDTHS;
  const setByGrid = held?.setByGrid;
  const heldState = useMemo<ColumnWidthsState<string> | undefined>(() => {
    if (setByGrid === undefined) return undefined;
    const setWidths: Dispatch<SetStateAction<ColumnWidths<string>>> = (action) =>
      setByGrid((all) => {
        const before = all[gridId] ?? NO_WIDTHS;
        const after = typeof action === 'function' ? action(before) : action;
        return after === before ? all : { ...all, [gridId]: after };
      });
    return [heldWidths, setWidths];
  }, [heldWidths, setByGrid, gridId]);

  const minWidthFor = useCallback((key: string) => storageColumnMinWidth(model, key), [model]);
  const { columnWidths, registerCellRef, beginResize, resetColumnWidth } = useColumnResize(minWidthFor, heldState);
  const stretchRef = useRef<HTMLDivElement | null>(null);

  const gridStyle = useMemo(
    () => ({ '--dt-storage-cols': storageGridTemplate(model, columnWidths) }) as CSSProperties,
    [model, columnWidths],
  );

  const resizeFor = (key: string, label: string): StorageColumnResize | undefined => {
    const edge = storageGripEdge(model, key);
    if (edge === null) return undefined;
    return {
      edge,
      ariaLabel: t('panel.inspector.streams.resizeColumnAria', { column: label }),
      cellRef: registerCellRef(key),
      onPointerDown: (e) => {
        const stretch = stretchRef.current;
        const room = stretch ? storageGrowRoom(model, stretch.getBoundingClientRect().width) : undefined;
        beginResize(e, key, edge, room);
      },
      onDoubleClick: () => resetColumnWidth(key),
    };
  };

  return { gridStyle, resizeFor, stretchRef };
}
