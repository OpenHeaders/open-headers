/**
 * `URLSearchParams` for an engine that has none, as the script editor
 * declares it: a list of names and values, read from and written as the
 * text of a form (`application/x-www-form-urlencoded`) by hand, as the
 * standard does it — a space is a plus, every byte but a letter, a
 * digit and `*-._` is a percent and two digits, and a text that is not
 * UTF-8 is read with the replacement.
 *
 * A list that belongs to an address is kept in step with it
 * (`./url`): whoever made the list is told its new text at every
 * change, and puts a new list in its place when the address's own
 * query changes.
 */

import { TextDecoder } from './text-decoder';
import { TextEncoder } from './text-encoder';

type Pair = [name: string, value: string];

/** Told the list's text whenever the list changed. */
type Changed = (written: string) => void;

interface Held {
  pairs: Pair[];
  changed?: Changed;
}

/** What each list holds, out of a script's reach. */
const held = new WeakMap<object, Held>();

function heldBy(params: object): Held {
  const found = held.get(params);
  if (found === undefined) throw new TypeError('this is no URLSearchParams');
  return found;
}

/** A value as the text a list holds: a half of a pair with no partner becomes the replacement. */
function textOf(value: unknown): string {
  return `${value}`.replace(/\p{Cs}/gu, '�');
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const HEX = '0123456789ABCDEF';

/** Whether a byte is written as itself: a letter, a digit, or one of `*-._`. */
function writtenAsItself(byte: number): boolean {
  return (
    (byte >= 0x30 && byte <= 0x39) ||
    (byte >= 0x41 && byte <= 0x5a) ||
    (byte >= 0x61 && byte <= 0x7a) ||
    byte === 0x2a ||
    byte === 0x2d ||
    byte === 0x2e ||
    byte === 0x5f
  );
}

function written(text: string): string {
  let out = '';
  for (const byte of encoder.encode(text)) {
    if (writtenAsItself(byte)) out += String.fromCharCode(byte);
    else if (byte === 0x20) out += '+';
    else out += `%${HEX.charAt(byte >> 4)}${HEX.charAt(byte & 0x0f)}`;
  }
  return out;
}

function hexDigit(code: number): number {
  if (code >= 0x30 && code <= 0x39) return code - 0x30;
  if (code >= 0x41 && code <= 0x46) return code - 0x37;
  if (code >= 0x61 && code <= 0x66) return code - 0x57;
  return -1;
}

/** One name or value as it was written: a plus is a space, a percent and two digits one byte, the bytes UTF-8. */
function read(text: string): string {
  const bytes = encoder.encode(text.replaceAll('+', ' '));
  const out = new Uint8Array(bytes.length);
  let length = 0;
  for (let at = 0; at < bytes.length; at += 1) {
    const high = bytes[at] === 0x25 ? hexDigit(bytes[at + 1] ?? 0) : -1;
    const low = high < 0 ? -1 : hexDigit(bytes[at + 2] ?? 0);
    if (low < 0) out[length] = bytes[at] ?? 0;
    else {
      out[length] = (high << 4) | low;
      at += 2;
    }
    length += 1;
  }
  return decoder.decode(out.subarray(0, length));
}

/** The pairs a query's text holds; a question mark before it is not part of it. */
function pairsOf(query: string): Pair[] {
  const pairs: Pair[] = [];
  for (const piece of (query.startsWith('?') ? query.slice(1) : query).split('&')) {
    if (piece === '') continue;
    const cut = piece.indexOf('=');
    pairs.push(cut < 0 ? [read(piece), ''] : [read(piece.slice(0, cut)), read(piece.slice(cut + 1))]);
  }
  return pairs;
}

function textOfPairs(pairs: readonly Pair[]): string {
  return pairs.map(([name, value]) => `${written(name)}=${written(value)}`).join('&');
}

function isIterable(value: object): value is Iterable<unknown> {
  return typeof Reflect.get(value, Symbol.iterator) === 'function';
}

/** The pairs a list is made from: a query's text, a list of pairs, or an object's own names and values. */
function pairsFrom(init: unknown): Pair[] {
  if (init === undefined) return [];
  if (init === null || (typeof init !== 'object' && typeof init !== 'function')) return pairsOf(textOf(init));
  if (!isIterable(init)) return Object.keys(init).map((name) => [textOf(name), textOf(Reflect.get(init, name))]);

  const pairs: Pair[] = [];
  for (const entry of init) {
    const pair = typeof entry === 'object' && entry !== null && isIterable(entry) ? [...entry] : [];
    if (pair.length !== 2) throw new TypeError('URLSearchParams: each pair is a name and a value');
    pairs.push([textOf(pair[0]), textOf(pair[1])]);
  }
  return pairs;
}

/** Says a list changed to whoever it belongs to. */
function tell(params: Held): void {
  params.changed?.(textOfPairs(params.pairs));
}

export class URLSearchParams {
  constructor(init?: unknown) {
    held.set(this, { pairs: pairsFrom(init) });
  }

  get size(): number {
    return heldBy(this).pairs.length;
  }

  append(name: string, value: string): void {
    const params = heldBy(this);
    params.pairs.push([textOf(name), textOf(value)]);
    tell(params);
  }

  delete(name: string, value?: string): void {
    const params = heldBy(this);
    const wanted = textOf(name);
    const only = value === undefined ? undefined : textOf(value);
    params.pairs = params.pairs.filter(([has, holds]) => has !== wanted || (only !== undefined && holds !== only));
    tell(params);
  }

  get(name: string): string | null {
    const wanted = textOf(name);
    return heldBy(this).pairs.find(([has]) => has === wanted)?.[1] ?? null;
  }

  getAll(name: string): string[] {
    const wanted = textOf(name);
    return heldBy(this)
      .pairs.filter(([has]) => has === wanted)
      .map(([, value]) => value);
  }

  has(name: string, value?: string): boolean {
    const wanted = textOf(name);
    const only = value === undefined ? undefined : textOf(value);
    return heldBy(this).pairs.some(([has, holds]) => has === wanted && (only === undefined || holds === only));
  }

  set(name: string, value: string): void {
    const params = heldBy(this);
    const wanted = textOf(name);
    const first = params.pairs.find(([has]) => has === wanted);
    if (first === undefined) params.pairs.push([wanted, textOf(value)]);
    else {
      first[1] = textOf(value);
      params.pairs = params.pairs.filter((pair) => pair === first || pair[0] !== wanted);
    }
    tell(params);
  }

  sort(): void {
    const params = heldBy(this);
    params.pairs.sort(([one], [other]) => (one < other ? -1 : one > other ? 1 : 0));
    tell(params);
  }

  forEach(callback: (value: string, key: string, parent: URLSearchParams) => void, thisArg?: unknown): void {
    if (typeof callback !== 'function') throw new TypeError('URLSearchParams.forEach takes a function to call');
    for (const [name, value] of this) callback.call(thisArg, value, name, this);
  }

  /** Each pair as the list holds it when its turn comes: a list changed on the way is read as it then is. */
  *entries(): IterableIterator<[string, string]> {
    const params = heldBy(this);
    for (let at = 0; at < params.pairs.length; at += 1) {
      const pair = params.pairs[at];
      if (pair !== undefined) yield [pair[0], pair[1]];
    }
  }

  *keys(): IterableIterator<string> {
    for (const [name] of this.entries()) yield name;
  }

  *values(): IterableIterator<string> {
    for (const [, value] of this.entries()) yield value;
  }

  [Symbol.iterator](): IterableIterator<[string, string]> {
    return this.entries();
  }

  toString(): string {
    return textOfPairs(heldBy(this).pairs);
  }
}

/** A list for an address's `query`, which tells `whenChanged` its new text at every change a script makes to it. */
export function paramsOfAddress(query: string, whenChanged: Changed): URLSearchParams {
  const params = new URLSearchParams(query);
  heldBy(params).changed = whenChanged;
  return params;
}

/** Puts the pairs of `query` in the place of what `params` held, telling no one: the address itself changed. */
export function refill(params: URLSearchParams, query: string): void {
  heldBy(params).pairs = pairsOf(query);
}
