/**
 * The library's text codecs, held to the platform's own: every text
 * encodes to the bytes the platform's encoder writes, and every run of
 * bytes, whole or broken, decodes to the text the platform's decoder
 * reads, replacement for replacement.
 */

import { describe, expect, it } from 'vitest';
import { TextDecoder as RoomDecoder, TextEncoder as RoomEncoder } from '../../src/library/inside/text-codecs';

const TEXTS = [
  '',
  'plain ASCII',
  'café',
  '✓ three bytes',
  '\u{1f600} four bytes',
  'mixed aé✓\u{1f600}z',
  '\ud83d alone, a high half',
  '\ude00 alone, a low half',
  '\ude00\ud83d the halves the wrong way round',
  '\u0000 a zero',
  '﻿ a mark that is kept',
  '￿ the last of the plane',
];

/** Runs of bytes that are not UTF-8, each a different way. */
const BROKEN: Array<[name: string, bytes: number[]]> = [
  ['a follower with no lead', [0x61, 0x80, 0x62]],
  ['a lead no sequence starts with', [0xc0, 0xaf]],
  ['a lead past the last code point', [0xf5, 0x80, 0x80, 0x80]],
  ['two bytes cut to one', [0xc3]],
  ['three bytes cut to two', [0xe2, 0x9c]],
  ['four bytes cut to three', [0xf0, 0x9f, 0x98]],
  ['a sequence cut short by a letter', [0xe2, 0x9c, 0x41]],
  ['a sequence cut short by another lead', [0xe2, 0xc3, 0xa9]],
  ['three bytes for what two can say', [0xe0, 0x80, 0xaf]],
  ['four bytes for what three can say', [0xf0, 0x80, 0x80, 0xaf]],
  ['a half of a pair written as three bytes', [0xed, 0xa0, 0x80]],
  ['a code point past the last', [0xf4, 0x90, 0x80, 0x80]],
  ['every byte there is', Array.from({ length: 256 }, (_unused, byte) => byte)],
];

describe("the library's encoder", () => {
  it.each(TEXTS)('writes the bytes the platform writes for %j', (text) => {
    expect([...new RoomEncoder().encode(text)]).toEqual([...new TextEncoder().encode(text)]);
  });

  it('writes every code unit there is as the platform does, alone and after a high half', () => {
    const encoder = new RoomEncoder();
    const platform = new TextEncoder();
    for (let unit = 0; unit <= 0xffff; unit += 1) {
      const alone = String.fromCharCode(unit);
      const paired = `\ud83d${alone}`;
      if (encoder.encode(alone).join() !== platform.encode(alone).join()) throw new Error(`unit ${unit} alone`);
      if (encoder.encode(paired).join() !== platform.encode(paired).join()) throw new Error(`unit ${unit} paired`);
    }
  });

  it('writes nothing for no text, and a value that is no text as its text', () => {
    const encoder = new RoomEncoder();
    expect(encoder.encode()).toEqual(new Uint8Array(0));
    expect(encoder.encode(undefined)).toEqual(new Uint8Array(0));
    expect([...encoder.encode(String(12))]).toEqual([0x31, 0x32]);
    expect(encoder.encode('a')).toBeInstanceOf(Uint8Array);
    expect(encoder.encoding).toBe('utf-8');
  });
});

describe("the library's decoder", () => {
  it.each(TEXTS)('reads back the platform’s bytes of %j as the platform does', (text) => {
    const bytes = new TextEncoder().encode(text);
    expect(new RoomDecoder().decode(bytes)).toBe(new TextDecoder().decode(bytes));
  });

  it.each(BROKEN)('reads %s as the platform does, replacement for replacement', (_name, bytes) => {
    const broken = Uint8Array.from(bytes);
    expect(new RoomDecoder().decode(broken)).toBe(new TextDecoder().decode(broken));
  });

  it.each(BROKEN)('refuses %s when it was made to', (_name, bytes) => {
    expect(() => new RoomDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bytes))).toThrow(TypeError);
  });

  it('reads every pair of bytes there is as the platform does', () => {
    const decoder = new RoomDecoder();
    const platform = new TextDecoder();
    const pair = new Uint8Array(3);
    pair[2] = 0x41;
    for (let first = 0x80; first <= 0xff; first += 1) {
      for (let second = 0; second <= 0xff; second += 1) {
        pair[0] = first;
        pair[1] = second;
        if (decoder.decode(pair) !== platform.decode(pair)) throw new Error(`bytes ${first} ${second}`);
      }
    }
  });

  it('reads a long text whole, across every stretch it is made in', () => {
    const text = 'aé✓\u{1f600}'.repeat(5000);
    expect(new RoomDecoder().decode(new TextEncoder().encode(text))).toBe(text);
  });

  it('drops a mark at the start unless told to keep it, and keeps one anywhere else', () => {
    const marked = Uint8Array.from([0xef, 0xbb, 0xbf, 0x61, 0xef, 0xbb, 0xbf]);
    expect(new RoomDecoder().decode(marked)).toBe('a﻿');
    expect(new RoomDecoder('utf-8', { ignoreBOM: true }).decode(marked)).toBe('﻿a﻿');
  });

  it('reads a buffer, a view of a part of one, and nothing', () => {
    const bytes = new TextEncoder().encode('before ✓ after');
    const decoder = new RoomDecoder();
    expect(decoder.decode(bytes.buffer)).toBe('before ✓ after');
    expect(decoder.decode(new Uint8Array(bytes.buffer, 7, 3))).toBe('✓');
    expect(decoder.decode(new DataView(bytes.buffer, 0, 6))).toBe('before');
    expect(decoder.decode()).toBe('');
  });

  it('says what it is: UTF-8 under every label the standard reads as it, and as it was made', () => {
    for (const label of ['utf-8', 'UTF-8', ' utf8 ', 'unicode-1-1-utf-8']) {
      expect(new RoomDecoder(label).encoding).toBe('utf-8');
    }
    expect(new RoomDecoder()).toMatchObject({ fatal: false, ignoreBOM: false });
    expect(new RoomDecoder('utf-8', { fatal: true, ignoreBOM: true })).toMatchObject({ fatal: true, ignoreBOM: true });
  });

  it.each(['latin1', 'utf-16le', 'windows-1252', 'nothing'])('says in one sentence that %s is not here', (label) => {
    expect(() => new RoomDecoder(label)).toThrow(
      new RangeError(`TextDecoder: "${label}" is not an encoding a script has here, only utf-8`),
    );
  });
});
