/**
 * Bytes as base64, and back, inside the engine — by the engine's own
 * built-in, which writes a megabyte of bytes in half a millisecond
 * where script takes seventy. The host's side of the wall has no such
 * built-in and keeps its own way (`../base64-bytes`); the two write one
 * text and read the same bytes out of it.
 *
 * The built-in's two functions are held as the engine made them
 * (`./engine-own`): what a script puts under their names later changes
 * nothing here.
 */

import { engineOwn } from './engine-own';

type WritesBase64 = (this: Uint8Array) => string;
type ReadsBase64 = (text: string) => Uint8Array<ArrayBuffer>;

const write = engineOwn<WritesBase64>(Uint8Array.prototype, 'toBase64');
const read = engineOwn<ReadsBase64>(Uint8Array, 'fromBase64');

export function bytesToBase64(bytes: Uint8Array): string {
  return write.call(bytes);
}

/** The bytes `text` holds. Throws, as the built-in does, on a text that is no base64. */
export function base64ToBytes(text: string): Uint8Array<ArrayBuffer> {
  return read(text);
}
