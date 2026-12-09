/**
 * Dragged column widths kept above the grids that show them — a grid
 * that is unmounted while another view is shown comes back with its
 * columns as they were left, and two grids of one id (a request's two
 * Cookies tables, the same tab of another request) share them. Held for
 * as long as the holder is mounted; not kept across a reload.
 */

import { createContext, type Dispatch, type ReactNode, type SetStateAction, useContext, useMemo, useState } from 'react';
import type { ColumnWidths, ColumnWidthsState } from './use-column-resize';

type WidthsById = Readonly<Record<string, ColumnWidths<string>>>;

interface HeldWidths {
  byId: WidthsById;
  setById: Dispatch<SetStateAction<WidthsById>>;
}

const HeldColumnWidthsContext = createContext<HeldWidths | null>(null);

const NO_WIDTHS: ColumnWidths<string> = {};

export function ColumnWidthsProvider({ children }: { children: ReactNode }) {
  const [byId, setById] = useState<WidthsById>({});
  const held = useMemo(() => ({ byId, setById }), [byId]);
  return <HeldColumnWidthsContext.Provider value={held}>{children}</HeldColumnWidthsContext.Provider>;
}

/** The widths kept under `id` by the holder above — a state of the
 *  caller's own where none is mounted. */
export function useColumnWidthsFor(id: string): ColumnWidthsState<string> {
  const held = useContext(HeldColumnWidthsContext);
  const own = useState<ColumnWidths<string>>(NO_WIDTHS);
  const heldWidths = held?.byId[id] ?? NO_WIDTHS;
  const setById = held?.setById;
  const heldState = useMemo<ColumnWidthsState<string> | undefined>(() => {
    if (setById === undefined) return undefined;
    const setWidths: Dispatch<SetStateAction<ColumnWidths<string>>> = (action) =>
      setById((all) => {
        const before = all[id] ?? NO_WIDTHS;
        const after = typeof action === 'function' ? action(before) : action;
        return after === before ? all : { ...all, [id]: after };
      });
    return [heldWidths, setWidths];
  }, [heldWidths, setById, id]);
  return heldState ?? own;
}
