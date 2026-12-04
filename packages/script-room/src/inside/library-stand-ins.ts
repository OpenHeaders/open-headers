/**
 * The library's stand-ins — a getter under each of the library's names
 * (`../library/names`), put on the engine's global object before any
 * script runs. The first script to read one has the library's text
 * handed in by the room and evaluated; every name whose stand-in still
 * stands then becomes the library's value, an ordinary property a
 * script may write over as on any platform.
 *
 * A name a script gave a value of its own before that keeps it: a
 * stand-in is replaced only while it is still the one put here. What
 * the stand-ins need of the engine (the function constructor, the
 * property calls) is held from the moment the entry ran, so a script
 * that replaces a built-in afterwards changes nothing they do.
 *
 * The library's text can fail to arrive — the room's function is a
 * host function like any other, and answers the wall's one sentence
 * then. The script that touched the name reads that sentence, the
 * stand-ins stay, and the next touch asks again. Once it arrived it is
 * evaluated no second time: a room has one library, and a stand-in a
 * script kept and calls again finds that one.
 *
 * The library is told when a run ends ({@link StoodIn}), since some of
 * what it gives a run must end with it. A room whose scripts touched no
 * library name has no one to tell.
 */

import { HAND_OVER_PARAMETER, LIBRARY_NAMES, type Library, type LibraryName } from '../library/names';

/** The room's function that hands the library's text in: asked with an empty text, it answers the whole of it. */
export type LibraryTextSource = (asked: string) => string;

/** The library as the inside holds it once its stand-ins are up. */
export interface StoodIn {
  /** A run ended: the library is told, when a script of this room has touched it. */
  runEnded(): void;
}

export function standInForLibrary(libraryText: LibraryTextSource): StoodIn {
  const MakeFunction = Function;
  const define = Object.defineProperty;
  const describe = Object.getOwnPropertyDescriptor;
  const standIns = new Map<LibraryName, () => unknown>();
  let library: Library | undefined;

  function settle(name: LibraryName, value: unknown): void {
    define(globalThis, name, { value, writable: true, configurable: true, enumerable: false });
  }

  function stillStands(name: LibraryName): boolean {
    return describe(globalThis, name)?.get === standIns.get(name);
  }

  function handOver(handed: Library): void {
    library = handed;
    for (const name of LIBRARY_NAMES) {
      if (stillStands(name)) settle(name, handed.values[name]);
    }
  }

  /** Evaluates the library's text as a function of one parameter, and calls it with the receiver of what it hands over. */
  function load(): void {
    if (library !== undefined) return;
    const make = new MakeFunction(HAND_OVER_PARAMETER, libraryText(''));
    make(handOver);
  }

  for (const name of LIBRARY_NAMES) {
    const standIn = (): unknown => {
      load();
      return describe(globalThis, name)?.value;
    };
    standIns.set(name, standIn);
    define(globalThis, name, {
      get: standIn,
      set: (value: unknown) => settle(name, value),
      configurable: true,
      enumerable: false,
    });
  }

  return { runEnded: () => library?.runEnded() };
}
