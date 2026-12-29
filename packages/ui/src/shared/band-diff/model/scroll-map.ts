/**
 * How one pane's scroll position reads on the other.
 *
 * The two panes are not padded into alignment, so a place in one maps
 * to the other through the changes: unchanged text maps in proportion,
 * and inside a change the other side follows line for line, then waits
 * at the end of its own shorter part. All offsets are document pixels.
 */

export type Side = 'old' | 'new';

/** One change, or one fold, as it lies in each pane. */
export interface Span {
  oldTop: number;
  oldBottom: number;
  newTop: number;
  newBottom: number;
}

const pick = (from: Side, old: number, next: number): [number, number] => (from === 'old' ? [old, next] : [next, old]);

const scale = (offset: number, fromStart: number, fromEnd: number, toStart: number, toEnd: number): number =>
  fromEnd > fromStart ? toStart + ((offset - fromStart) * (toEnd - toStart)) / (fromEnd - fromStart) : toStart;

/** The offset on the other side that matches `offset` on side `from`. `spans` are the changes, in order. */
export function transferOffset(
  spans: readonly Span[],
  oldEnd: number,
  newEnd: number,
  offset: number,
  from: Side,
): number {
  let oldAt = 0;
  let newAt = 0;
  for (const span of spans) {
    const [ownAt, otherAt] = pick(from, oldAt, newAt);
    const [ownTop, otherTop] = pick(from, span.oldTop, span.newTop);
    const [ownBottom, otherBottom] = pick(from, span.oldBottom, span.newBottom);
    if (offset < ownTop) return scale(offset, ownAt, ownTop, otherAt, otherTop);
    if (offset < ownBottom) return Math.min(otherTop + (offset - ownTop), otherBottom);
    oldAt = span.oldBottom;
    newAt = span.newBottom;
  }
  const [ownAt, otherAt] = pick(from, oldAt, newAt);
  const [ownEnd, otherEnd] = pick(from, oldEnd, newEnd);
  return scale(offset, ownAt, ownEnd, otherAt, otherEnd);
}
