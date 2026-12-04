/**
 * The library's stand-ins — a getter under each of the library's names
 * (`../library/names`), put on the engine's global object before any
 * script runs. The first script to read one has the text of that name's
 * group handed in by the room and evaluated; every name of the group
 * whose stand-in still stands then becomes the group's value, an
 * ordinary property a script may write over as on any platform. The
 * other groups stay stood in for until one of their own names is read.
 *
 * A name a script gave a value of its own before that keeps it: a
 * stand-in is replaced only while it is still the one put here. What
 * the stand-ins need of the engine (the function constructor, the
 * property calls) is held from the moment the entry ran, so a script
 * that replaces a built-in afterwards changes nothing they do.
 *
 * A group's text can fail to arrive — the room's function is a host
 * function like any other, and answers the wall's one sentence then.
 * The script that touched the name reads that sentence, the stand-ins
 * stay, and the next touch asks again. Once it arrived it is evaluated
 * no second time: a room has each group once, and a stand-in a script
 * kept and calls again finds the one that is there.
 *
 * A group that keeps something for a run is told when a run ends
 * ({@link StoodIn}). A group no script of this room has touched has
 * nothing to be told.
 */

import {
  HAND_OVER_PARAMETER,
  LIBRARY_GROUPS,
  type LibraryGroup,
  type LibraryName,
  type LibraryPart,
} from '../library/names';

/** The room's function that hands the library's texts in: asked with a group's name, it answers that group's text. */
export type LibraryTextSource = (group: string) => string;

/** The library as the inside holds it once its stand-ins are up. */
export interface StoodIn {
  /** A run ended: each group a script of this room has touched is told, where it asks to be. */
  runEnded(): void;
}

export function standInForLibrary(libraryText: LibraryTextSource): StoodIn {
  const MakeFunction = Function;
  const define = Object.defineProperty;
  const describe = Object.getOwnPropertyDescriptor;

  function settle(name: LibraryName, value: unknown): void {
    define(globalThis, name, { value, writable: true, configurable: true, enumerable: false });
  }

  /** Stands in for one group's names; answers what tells the group, once it is there, that a run ended. */
  function standInForGroup(group: LibraryGroup, names: readonly LibraryName[]): () => void {
    const standIns = new Map<LibraryName, () => unknown>();
    let part: LibraryPart | undefined;

    function stillStands(name: LibraryName): boolean {
      return describe(globalThis, name)?.get === standIns.get(name);
    }

    function handOver(handed: LibraryPart): void {
      part = handed;
      for (const name of names) {
        if (stillStands(name)) settle(name, handed.values[name]);
      }
    }

    /** Evaluates the group's text as a function of one parameter, and calls it with the receiver of what it hands over. */
    function load(): void {
      if (part !== undefined) return;
      const make = new MakeFunction(HAND_OVER_PARAMETER, libraryText(group));
      make(handOver);
    }

    for (const name of names) {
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

    return () => part?.runEnded?.();
  }

  const groupsEnded = LIBRARY_GROUPS.map(({ group, names }) => standInForGroup(group, names));

  return {
    runEnded() {
      for (const ended of groupsEnded) ended();
    },
  };
}
