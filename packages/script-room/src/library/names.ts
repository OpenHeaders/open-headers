/**
 * The room's own library, by name — what a script reaches beside `oh`
 * that the engine itself does not have. The names are the ones the
 * script editor declares for every runtime; nothing is given under a
 * name it does not declare.
 *
 * The library is not evaluated with the runner, and not as one text
 * either: its names stand in groups, and each group is a text of its
 * own (`./inside/entries`, bundled to `./built/library-text`). A room
 * stands a getter in for each name (`../inside/library-stand-ins`), and
 * the first script to touch one has its group's text handed in from
 * outside the engine and evaluated then. A run that touches no name
 * pays nothing, and one that touches a name pays for that name's group
 * alone: measured, an engine takes about an eighth of a millisecond to
 * compile a thousand characters, and all the groups together are more
 * than sixteen thousand.
 *
 * Every text of the unit is bundled from this module, so it holds names
 * and nothing else.
 */

/**
 * The library's groups, and the names each gives a script on the
 * engine's global object. A group is what one name cannot be had
 * without: the names made of the same modules.
 */
export const LIBRARY_GROUPS = [
  { group: 'codecs', names: ['TextEncoder', 'TextDecoder'] },
  { group: 'clone', names: ['structuredClone'] },
  { group: 'timers', names: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] },
  { group: 'crypto', names: ['crypto'] },
  { group: 'addresses', names: ['URL', 'URLSearchParams'] },
] as const;

export type LibraryGroup = (typeof LIBRARY_GROUPS)[number]['group'];

/** The names one group gives. */
export type NamesOf<Group extends LibraryGroup> = Extract<
  (typeof LIBRARY_GROUPS)[number],
  { group: Group }
>['names'][number];

/** Every name the library gives a script. */
export type LibraryName = NamesOf<LibraryGroup>;

/** What a group's text hands over once evaluated. */
export interface LibraryPart {
  /** A value under each of the group's names. */
  values: Readonly<Partial<Record<LibraryName, unknown>>>;
  /** To be called when a run ends, where a group keeps something for a run: what the run left waiting in it ends with the run. */
  runEnded?(): void;
}

/** The name the inside finds the library's texts under, on the engine's global object: a function of the room's own, asked with a group's name (`./library-text`). */
export const LIBRARY_TEXT_FUNCTION = 'libraryText';

/** The name the library finds its wake under: the room's function that answers when a time has passed (`./wake`). */
export const LIBRARY_WAKE_FUNCTION = 'libraryWake';

/** The name the library finds its randomness under: the room's function that answers bytes of the platform's own (`./random`). */
export const LIBRARY_RANDOM_FUNCTION = 'libraryRandom';

/** The name the library finds its reading of addresses under: the room's function over the platform's own parser (`./address`). */
export const LIBRARY_ADDRESS_FUNCTION = 'libraryAddress';

/** The name the library finds its digests under: the room's function that has the platform hash, and sign with a key (`./digest`). */
export const LIBRARY_DIGEST_FUNCTION = 'libraryDigest';

/**
 * The name a group's text finds its receiver under. The text is
 * evaluated as the body of a function with this one parameter, so the
 * receiver is no name on the global object and no script can stand in
 * for it. `./inside/hand-over` declares the same name.
 */
export const HAND_OVER_PARAMETER = 'handOver';
