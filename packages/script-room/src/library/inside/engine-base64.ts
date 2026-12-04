/**
 * Bytes as base64, and back, inside the engine — by the engine's own
 * built-in, which writes a megabyte of bytes in half a millisecond
 * where script takes seventy. The host's side of the wall has no such
 * built-in and keeps its own way (`../base64-bytes`); the two write one
 * text and read the same bytes out of it.
 *
 * The built-in's two functions are taken off their holders once, when
 * the text of a group that needs them is evaluated, as a function of
 * the room's own is (`./room-function`): what a script puts under their
 * names later changes nothing here.
 */

type WritesBase64 = (this: Uint8Array) => string;
type ReadsBase64 = (text: string) => Uint8Array<ArrayBuffer>;

function isWriter(held: unknown): held is WritesBase64 {
  return typeof held === 'function';
}

function isReader(held: unknown): held is ReadsBase64 {
  return typeof held === 'function';
}

function engineOwn<Held>(holder: object, name: string, is: (held: unknown) => held is Held): Held {
  const held: unknown = Reflect.get(holder, name);
  if (!is(held)) throw new Error(`the engine has no ${name} of its own`);
  return held;
}

const write = engineOwn(Uint8Array.prototype, 'toBase64', isWriter);
const read = engineOwn(Uint8Array, 'fromBase64', isReader);

export function bytesToBase64(bytes: Uint8Array): string {
  return write.call(bytes);
}

/** The bytes `text` holds. Throws, as the built-in does, on a text that is no base64. */
export function base64ToBytes(text: string): Uint8Array<ArrayBuffer> {
  return read(text);
}
