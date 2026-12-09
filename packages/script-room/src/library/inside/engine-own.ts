/**
 * A built-in of the engine's own, as the library holds it — taken off
 * its holder once, when the text of a group that needs it is evaluated,
 * as a function of the room's own is (`./room-function`): what a script
 * puts under its name later changes nothing in the library. An engine
 * without it has not that group: its text fails where it asks, in one
 * sentence.
 */

type BuiltIn = (...args: never[]) => unknown;

function isBuiltIn<Held extends BuiltIn>(held: unknown): held is Held {
  return typeof held === 'function';
}

export function engineOwn<Held extends BuiltIn>(holder: object, name: string): Held {
  const held: unknown = Reflect.get(holder, name);
  if (!isBuiltIn<Held>(held)) throw new Error(`the engine has no ${name} of its own`);
  return held;
}
