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
 * stand-ins stay, and the next touch asks again.
 */

import { HAND_OVER_PARAMETER, LIBRARY_NAMES, type LibraryName, type LibraryValues } from '../library/names';

/** The room's function that hands the library's text in: asked with an empty text, it answers the whole of it. */
export type LibraryTextSource = (asked: string) => string;

export function standInForLibrary(libraryText: LibraryTextSource): void {
  const MakeFunction = Function;
  const define = Object.defineProperty;
  const describe = Object.getOwnPropertyDescriptor;
  const standIns = new Map<LibraryName, () => unknown>();

  function settle(name: LibraryName, value: unknown): void {
    define(globalThis, name, { value, writable: true, configurable: true, enumerable: false });
  }

  function stillStands(name: LibraryName): boolean {
    return describe(globalThis, name)?.get === standIns.get(name);
  }

  function handOver(values: LibraryValues): void {
    for (const name of LIBRARY_NAMES) {
      if (stillStands(name)) settle(name, values[name]);
    }
  }

  /** Evaluates the library's text as a function of one parameter, and calls it with the receiver of its values. */
  function load(): void {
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
}
