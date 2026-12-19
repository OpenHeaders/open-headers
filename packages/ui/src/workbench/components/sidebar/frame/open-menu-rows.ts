/**
 * open-menu-rows — the rows of a frame that have a menu open.
 *
 * A row's menu hangs off the row: were the row to leave the page as its
 * list scrolls, the menu would go with it. The lists read this set and
 * keep its rows mounted (`pinned-rows.ts`). The set is read by the lists
 * alone, so a menu that opens draws no view and no other row.
 *
 * A row counts its own open menus (it has several) and tells one fact:
 * a menu of it is open, or none is.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

export interface OpenMenuRows {
  /** A row has a menu open, or has none any more. */
  readonly tell: (id: string, open: boolean) => void;
  readonly subscribe: (tell: () => void) => () => void;
  readonly read: () => ReadonlySet<string>;
}

export function createOpenMenuRows(): OpenMenuRows {
  let open: ReadonlySet<string> = new Set();
  const told = new Set<() => void>();
  return {
    tell: (id, isOpen) => {
      if (open.has(id) === isOpen) return;
      const next = new Set(open);
      if (isOpen) next.add(id);
      else next.delete(id);
      open = next;
      for (const tell of [...told]) tell();
    },
    subscribe: (tell) => {
      told.add(tell);
      return () => {
        told.delete(tell);
      };
    },
    read: () => open,
  };
}

/** The frame's set, made with the frame. */
export function useOpenMenuRows(): OpenMenuRows {
  return useState(createOpenMenuRows)[0];
}

/**
 * A row's own count of its open menus: what it hands its face's menus,
 * each named, to say they opened or closed. A row that leaves the page
 * with a menu open takes it along.
 */
export function useRowMenus(
  id: string,
  tell: (id: string, open: boolean) => void,
): (menu: string, open: boolean) => void {
  const open = useRef<Set<string> | null>(null);
  useEffect(
    () => () => {
      if (open.current !== null && open.current.size > 0) tell(id, false);
    },
    [id, tell],
  );
  return useCallback(
    (menu, isOpen) => {
      if (open.current === null) open.current = new Set();
      const had = open.current.size > 0;
      if (isOpen) open.current.add(menu);
      else open.current.delete(menu);
      const has = open.current.size > 0;
      if (had !== has) tell(id, has);
    },
    [id, tell],
  );
}
