/**
 * The library's `structuredClone`, held to the platform's own: a copy
 * equals what it was made of and shares nothing with it, what a value
 * holds twice is held twice by one copy, and what no copy can be made
 * of fails under the platform's name for it.
 */

import { describe, expect, it } from 'vitest';
import { structuredClone as roomClone } from '../../src/library/inside/structured-clone';

class Reading {
  constructor(
    readonly celsius: number,
    readonly at: Date,
  ) {}

  get fahrenheit(): number {
    return this.celsius * 1.8 + 32;
  }
}

const sparse: unknown[] = [1, 2, 3];
sparse[9] = 'ten';

const VALUES: Array<[name: string, value: unknown]> = [
  ['a number', 42],
  ['a text', 'a text'],
  ['a big integer', 12345678901234567890n],
  ['nothing', null],
  ['no value', undefined],
  ['plain data', { name: 'a', list: [1, 'two', { three: 3 }], on: true, none: null, absent: undefined }],
  ['an array with holes', sparse],
  ['a date', new Date(1764849600000)],
  ['a date that is no date', new Date(Number.NaN)],
  ['a regular expression', /a(b+)c/giu],
  [
    'a map',
    new Map<unknown, unknown>([
      ['key', { held: 1 }],
      [{ a: 1 }, new Date(5)],
    ]),
  ],
  ['a set', new Set<unknown>([1, 'two', { three: 3 }])],
  ['a buffer', Uint8Array.from([1, 2, 3, 4]).buffer],
  ['a view of a part of a buffer', new Uint8Array(Uint8Array.from([1, 2, 3, 4, 5, 6]).buffer, 2, 3)],
  ['numbers of sixteen bits', Int16Array.from([-2, 0, 513])],
  ['numbers with a fraction', Float64Array.from([0.5, -1.25, Number.MAX_VALUE])],
  ['big integers in a row', BigInt64Array.from([-1n, 2n ** 40n])],
  ['a view of any kind', new DataView(Uint8Array.from([9, 8, 7, 6]).buffer, 1, 2)],
  ['a number held as an object', Object(7)],
  ['a text held as an object', Object('held')],
  ['an object of a class', new Reading(21, new Date(7))],
  ['a key called __proto__', JSON.parse('{"__proto__": {"polluted": true}, "kept": 1}')],
];

describe("the library's structuredClone", () => {
  it.each(VALUES)('copies %s as the platform does', (_name, value) => {
    const copy = roomClone(value);
    expect(copy).toEqual(structuredClone(value));
    if (typeof value === 'object' && value !== null) expect(copy).not.toBe(value);
  });

  it('shares nothing with what it copied', () => {
    const value = { list: [{ n: 1 }], map: new Map([['k', { n: 2 }]]), bytes: Uint8Array.from([1, 2]) };
    const copy = roomClone(value);
    value.list[0]!.n = 10;
    value.map.get('k')!.n = 20;
    value.bytes[0] = 30;
    expect(copy).toEqual({ list: [{ n: 1 }], map: new Map([['k', { n: 2 }]]), bytes: Uint8Array.from([1, 2]) });
  });

  it('gives an object of a class back as plain data, with no prototype of its own', () => {
    const copy = roomClone(new Reading(21, new Date(7)));
    expect(Object.getPrototypeOf(copy)).toBe(Object.prototype);
    expect(copy).toEqual({ celsius: 21, at: new Date(7) });
  });

  it('keeps a key called __proto__ as a key, and pollutes nothing', () => {
    const copy = roomClone(JSON.parse('{"__proto__": {"polluted": true}}'));
    expect(Object.getPrototypeOf(copy)).toBe(Object.prototype);
    expect(Object.keys(copy as object)).toEqual(['__proto__']);
    expect(({} as { polluted?: boolean }).polluted).toBeUndefined();
  });

  it('holds once what the value holds twice, a value that holds itself among them', () => {
    const shared = { n: 1 };
    const bytes = Uint8Array.from([1, 2, 3, 4]);
    const value: Record<string, unknown> = {
      first: shared,
      second: shared,
      whole: bytes,
      part: new Uint8Array(bytes.buffer, 1, 2),
    };
    value.self = value;
    const set = new Set<unknown>();
    set.add(set);
    value.set = set;

    const copy = roomClone(value) as typeof value & { whole: Uint8Array; part: Uint8Array; set: Set<unknown> };
    expect(copy.self).toBe(copy);
    expect(copy.first).toBe(copy.second);
    expect(copy.first).not.toBe(shared);
    expect(copy.part.buffer).toBe(copy.whole.buffer);
    expect(copy.set.has(copy.set)).toBe(true);
  });

  it.each([
    ['a plain error', new Error('plain')],
    ['a range error', new RangeError('out of range')],
    ['a type error with a cause', new TypeError('typed', { cause: { code: 7 } })],
  ])('copies %s with its kind, its message, its stack and its cause', (_name, error) => {
    const copy = roomClone(error) as Error;
    const platform = structuredClone(error);
    expect(Object.getPrototypeOf(copy)).toBe(Object.getPrototypeOf(platform));
    expect(copy.name).toBe(platform.name);
    expect(copy.message).toBe(platform.message);
    expect(copy.stack).toBe(error.stack);
    expect(copy.cause).toEqual(platform.cause);
    expect(copy).not.toBe(error);
  });

  it('copies an error of a class of the script’s as a plain error', () => {
    class Refused extends Error {}
    const copy = roomClone(new Refused('refused'));
    expect(Object.getPrototypeOf(copy)).toBe(Error.prototype);
    expect(copy).toMatchObject({ name: 'Error', message: 'refused' });
  });

  it.each([
    ['a function', () => 1],
    ['a function held inside', { on: { click: () => 1 } }],
    ['a symbol', Symbol('mine')],
    ['a promise', Promise.resolve(1)],
    ['a weak map', new WeakMap()],
    ['a weak set', new WeakSet()],
    ['a weak reference', new WeakRef({})],
  ])('fails on %s under the platform’s name for it', (_name, value) => {
    const failure = (clone: (value: unknown) => unknown): unknown => {
      try {
        clone(value);
      } catch (thrown) {
        return thrown;
      }
      return undefined;
    };
    const thrown = failure(roomClone);
    expect(thrown).toBeInstanceOf(DOMException);
    expect((thrown as DOMException).name).toBe('DataCloneError');
    expect((failure(structuredClone) as DOMException).name).toBe('DataCloneError');
  });
});
