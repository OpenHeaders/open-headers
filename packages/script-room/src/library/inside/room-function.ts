/**
 * A function of the room's own, as the library holds it — taken off the
 * engine's global object once, when the text of the group that needs it
 * is evaluated (`../room-functions` is where a room gets them). A room
 * opened without one has not that group: its text fails where it asks,
 * in one sentence.
 */

/** One text in; one text out, now or later. */
export type RoomFunction = (text: string) => string | Promise<string>;

function isRoomFunction(value: unknown): value is RoomFunction {
  return typeof value === 'function';
}

export function roomFunction(name: string): RoomFunction {
  const held: unknown = Reflect.get(globalThis, name);
  if (!isRoomFunction(held)) throw new Error(`the room was opened without its ${name}`);
  return held;
}
