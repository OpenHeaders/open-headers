/**
 * UTF-8 text → base64 by hand, held to the platform's own encoder: the
 * same bytes for every width of a code point, and for a surrogate with
 * no partner.
 */

import { describe, expect, it } from 'vitest';
import { utf8ToBase64 } from '../../src/scripts/utf8-base64';

function byThePlatform(text: string): string {
  return Buffer.from(new TextEncoder().encode(text)).toString('base64');
}

describe('utf8ToBase64', () => {
  it.each([
    ['nothing', ''],
    ['one byte a character', 'offline'],
    ['two bytes a character', 'Zürich, Ørsted, ñandú'],
    ['three bytes a character', '東京 € ‰'],
    ['four bytes a character', '😀 𝄞 🧪'],
    ['every width in one text', 'a é 東 😀 z'],
    ['the edges of each width', '\u0000\u007f\u0080߿ࠀ￿\u{10000}\u{10ffff}'],
    ['a high surrogate with no partner', 'a\ud83dz'],
    ['a low surrogate with no partner', 'a\ude00z'],
    ['a pair the wrong way round', '\ude00\ud83d'],
    ['a high surrogate at the end', 'end\ud83d'],
    ['two high surrogates, then a whole pair', '\ud83d😀'],
  ])('writes the bytes the platform writes for %s', (_name, text) => {
    expect(utf8ToBase64(text)).toBe(byThePlatform(text));
  });

  it('writes the same bytes for every code unit there is, alone', () => {
    let units = '';
    for (let unit = 0; unit <= 0xffff; unit += 1) units += String.fromCharCode(unit, 0x20);
    expect(utf8ToBase64(units)).toBe(byThePlatform(units));
  });
});
