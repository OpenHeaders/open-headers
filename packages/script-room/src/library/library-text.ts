/**
 * The room's function that hands the library in — the first of the
 * room's own functions a library name needs. Asked with the name of a
 * group (`./names`), it answers that group's text as the unit's build
 * committed it (`./built/library-text`), at once.
 *
 * Any other ask fails, and a script that made it reads the wall's one
 * sentence: a room has the groups its names module lists and no text
 * beside them.
 */

import type { HostFunction } from '../engine/text-wall';
import { LIBRARY_TEXTS } from './built/library-text';
import { LIBRARY_GROUPS, type LibraryGroup } from './names';

/** A text for every group: a group the build wrote none for does not compile. */
const TEXTS: Readonly<Record<LibraryGroup, string>> = LIBRARY_TEXTS;

function isGroup(asked: string): asked is LibraryGroup {
  return LIBRARY_GROUPS.some(({ group }) => group === asked);
}

export const libraryText: HostFunction = (group) => {
  if (!isGroup(group)) throw new Error('an ask for a part of the library a room does not have');
  return TEXTS[group];
};
