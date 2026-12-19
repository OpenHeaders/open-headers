/**
 * drag-display — the list as it stands while rows are dragged: the rows
 * that travel are out of it once a landing spot is live, and the landing
 * slot is in it where the drop would land. Every place is one row high,
 * so where a row stands is its place times the row's height: the drag
 * reads the list, never the page.
 *
 * Pure — `TreeDnd` draws what this lists, in this order.
 */

/** The landing slot's entry among the rows' places. */
export const LANDING_SLOT = -1;

/**
 * What is drawn, top to bottom: each entry a row's place in the list, or
 * the landing slot. `isGone` says which rows are out of the layout;
 * `slotBefore` is the row the slot is drawn ahead of — past the last row
 * for a slot at the end, null while no landing spot is live.
 */
export function dragDisplay(rowCount: number, isGone: (index: number) => boolean, slotBefore: number | null): number[] {
  const shown: number[] = [];
  for (let index = 0; index < rowCount; index++) {
    if (slotBefore === index) shown.push(LANDING_SLOT);
    if (!isGone(index)) shown.push(index);
  }
  if (slotBefore !== null && slotBefore >= rowCount) shown.push(LANDING_SLOT);
  return shown;
}
