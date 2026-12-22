/**
 * The layout as it is drawn. A layout is the person's arrangement of
 * every window the host holds; which of them are offered now is a fact
 * of the moment — who the reader is, whether a workspace is held — and
 * it can land after the layout is read. A window that is not offered is
 * left out of what is drawn and keeps its slot, its place and whether it
 * stood open, so it comes back as it was left.
 */

import { ALL_DOCK_SLOTS } from './constants';
import type { DockSlot, DockState, ToolLayoutState } from './types';

export type IsOffered<T extends string> = (id: T) => boolean;

/** The open window of a dock as it is drawn: none where the one that stood open is not offered. */
export function drawnActive<T extends string>(dock: DockState<T>, isOffered: IsOffered<T>): T | null {
  return dock.active !== null && isOffered(dock.active) ? dock.active : null;
}

/** A dock's windows as they are drawn, in their order. */
export function drawnWindows<T extends string>(dock: DockState<T>, isOffered: IsOffered<T>): T[] {
  return dock.windows.filter(isOffered);
}

/** Where a place counted among a dock's drawn windows falls in its whole list. */
export function placeAmongAll<T extends string>(
  dock: DockState<T>,
  drawnPlace: number,
  isOffered: IsOffered<T>,
): number {
  const before = drawnWindows(dock, isOffered)[Math.max(0, drawnPlace)];
  return before === undefined ? dock.windows.length : dock.windows.indexOf(before);
}

export function offeredView<T extends string>(layout: ToolLayoutState<T>, isOffered: IsOffered<T>): ToolLayoutState<T> {
  const docks = {} as Record<DockSlot, DockState<T>>;
  for (const slot of ALL_DOCK_SLOTS) {
    const dock = layout.docks[slot];
    docks[slot] = { windows: drawnWindows(dock, isOffered), active: drawnActive(dock, isOffered) };
  }
  return { ...layout, docks, hidden: layout.hidden.filter(isOffered) };
}
