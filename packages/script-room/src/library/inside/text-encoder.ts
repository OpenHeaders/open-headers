/**
 * `TextEncoder` for an engine that has none, as the script editor
 * declares it: a text as its UTF-8 bytes.
 *
 * The bytes are written by the engine's own built-ins and by no loop of
 * script, which writes a megabyte thirty times slower: a half of a pair
 * with no partner is replaced, the text is written as UTF-8 with every
 * byte a character, and those characters are read out as bytes the way
 * any bytes that crossed the wall are (`./engine-base64`). They are the
 * bytes the app's one UTF-8 rule writes (`utf8ToBase64` in the core),
 * which the unit's suite holds this module to for every code unit. Each
 * built-in is held as the engine made it (`./engine-own`), so this
 * module runs in the engine and nowhere else.
 */

import { base64ToBytes } from './engine-base64';
import { engineOwn } from './engine-own';

type TextToText = (text: string) => string;

const wellFormed = engineOwn<(this: string) => string>(String.prototype, 'toWellFormed');
const percentEncoded = engineOwn<TextToText>(globalThis, 'encodeURIComponent');
const byteACharacter = engineOwn<TextToText>(globalThis, 'unescape');
const base64Of = engineOwn<TextToText>(globalThis, 'btoa');

export class TextEncoder {
  get encoding(): 'utf-8' {
    return 'utf-8';
  }

  encode(input = ''): Uint8Array {
    return base64ToBytes(base64Of(byteACharacter(percentEncoded(wellFormed.call(`${input}`)))));
  }
}
