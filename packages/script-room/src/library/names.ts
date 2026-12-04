/**
 * The room's own library, by name — what a script reaches beside `oh`
 * that the engine itself does not have. The names are the ones the
 * script editor declares for every runtime; nothing is given under a
 * name it does not declare.
 *
 * The library is a text of its own (`./inside/entry`, bundled to
 * `./built/library-text`). It is not evaluated with the runner: a room
 * stands a getter in for each name (`../inside/library-stand-ins`), and
 * the first script to touch one has the text handed in from outside the
 * engine and evaluated then. A run that touches none pays nothing for
 * it.
 *
 * Both texts are bundled from this module, so it holds names and
 * nothing else.
 */

/** Every name the library gives a script, on the engine's global object. */
export const LIBRARY_NAMES = [
  'TextEncoder',
  'TextDecoder',
  'structuredClone',
  'setTimeout',
  'clearTimeout',
  'setInterval',
  'clearInterval',
  'crypto',
  'URL',
  'URLSearchParams',
] as const;

export type LibraryName = (typeof LIBRARY_NAMES)[number];

/** A value under each of the library's names. */
export type LibraryValues = Readonly<Record<LibraryName, unknown>>;

/** What the library's text hands over once evaluated. */
export interface Library {
  values: LibraryValues;
  /** To be called when a run ends: what the run left waiting in the library ends with it. */
  runEnded(): void;
}

/** The name the inside finds the library's text under, on the engine's global object: a function of the room's own. */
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
 * The name the library's text finds its receiver under. The text is
 * evaluated as the body of a function with this one parameter, so the
 * receiver is no name on the global object and no script can stand in
 * for it. `./inside/entry` declares the same name.
 */
export const HAND_OVER_PARAMETER = 'handOver';
