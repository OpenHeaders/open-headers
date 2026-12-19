/**
 * useSteadyActions — the door a render's functions pass through on their
 * way to something that must stand still.
 *
 * A component above makes its handlers anew whenever it renders: an
 * inline arrow, a callback keyed on a list that moves. Whatever is built
 * from those — a tree's rows, a memoized child — would be built again at
 * every one of those renders though nothing it shows changed. The door
 * hands back one object whose members are made once: each calls the
 * function of its name as it stands when it is called, so a press always
 * reaches the newest one.
 *
 * Which actions are handed at all is a fact a consumer may draw from (a
 * menu entry present or absent), so the object is another one when an
 * action appears or goes, and the same one otherwise.
 */

import { useRef } from 'react';

type Action = (...args: never[]) => unknown;

/** A record whose every member is a function, or left out. */
export type Actions<Shape> = { [Name in keyof Shape]: Action | undefined };

interface Door<Shape> {
  /** The names handed, in the order they were handed. */
  readonly names: string;
  readonly actions: Shape;
}

export function useSteadyActions<Shape extends Actions<Shape>>(handed: Shape): Shape {
  const newest = useRef(handed);
  newest.current = handed;

  const door = useRef<Door<Shape> | null>(null);
  const present = (Object.keys(handed) as Array<keyof Shape & string>).filter((name) => handed[name] !== undefined);
  const names = present.join('\n');
  if (door.current === null || door.current.names !== names) {
    const actions: Partial<Record<keyof Shape, Action>> = {};
    for (const name of present) {
      // An action that left between the build and the press does nothing.
      actions[name] = (...args) => newest.current[name]?.(...args);
    }
    door.current = { names, actions: actions as Shape };
  }
  return door.current.actions;
}
