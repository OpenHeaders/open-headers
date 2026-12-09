/**
 * How a group of the library hands its values over — what each group's
 * entry (`./entries`) ends on. Each value goes by the name it is given
 * under, as on a platform, and with them goes what the group must be
 * told when a run ends, where it keeps something for a run.
 *
 * A group's text is evaluated as the body of a function, and `handOver`
 * is that function's one parameter (`HAND_OVER_PARAMETER`).
 */

import type { LibraryGroup, LibraryPart, NamesOf } from '../names';

declare const handOver: (part: LibraryPart) => void;

/** Hands over the values of one group, a value under each of its names and under no other. */
export function handOverGroup<Group extends LibraryGroup>(
  values: Readonly<Record<NamesOf<Group>, unknown>>,
  runEnded?: () => void,
): void {
  for (const [name, value] of Object.entries(values)) {
    if (typeof value === 'function') Object.defineProperty(value, 'name', { value: name, configurable: true });
  }
  handOver(runEnded === undefined ? { values } : { values, runEnded });
}
