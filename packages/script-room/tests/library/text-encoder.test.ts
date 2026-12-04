/**
 * The library's encoder, held to the platform's own, in the built
 * engine: every text encodes to the bytes the platform's encoder
 * writes. The encoder reads its bytes with the engine's own built-in,
 * so it runs in a room here and on no other platform.
 */

import { describe, expect, it } from 'vitest';
import { roomWithInside } from '../inside/inside-rooms';
import { TEXTS } from './utf8-texts';

/** The text `expression` comes to in a fresh room, where `TextEncoder` is the library's. */
async function inARoom(expression: string): Promise<string> {
  const room = await roomWithInside();
  const outcome = await room.run(expression);
  if (outcome.outcome !== 'text') throw new Error(`the room came to ${JSON.stringify(outcome)}`);
  return outcome.text;
}

/** How many code units one room encodes: each alone and after a high half. */
const UNITS_A_ROOM = 0x2000;

describe("the library's encoder", () => {
  it.each(TEXTS)('writes the bytes the platform writes for %j', async (text) => {
    expect(await inARoom(`new TextEncoder().encode(${JSON.stringify(text)}).join()`)).toBe(
      new TextEncoder().encode(text).join(),
    );
  });

  it('writes every code unit there is as the platform does, alone and after a high half', async () => {
    const platform = new TextEncoder();
    for (let from = 0; from <= 0xffff; from += UNITS_A_ROOM) {
      const written = await inARoom(
        `(() => {
           const encoder = new TextEncoder();
           const written = [];
           for (let unit = ${from}; unit < ${from + UNITS_A_ROOM}; unit += 1) {
             const alone = String.fromCharCode(unit);
             written.push(encoder.encode(alone).join(), encoder.encode('\\ud83d' + alone).join());
           }
           return written.join(';');
         })()`,
      );
      const inTheRoom = written.split(';');
      for (let unit = from; unit < from + UNITS_A_ROOM; unit += 1) {
        const alone = String.fromCharCode(unit);
        const at = (unit - from) * 2;
        if (inTheRoom[at] !== platform.encode(alone).join()) throw new Error(`unit ${unit} alone`);
        if (inTheRoom[at + 1] !== platform.encode(`\ud83d${alone}`).join()) throw new Error(`unit ${unit} paired`);
      }
    }
  }, 30_000);

  it('writes a long text whole', async () => {
    const text = 'aé✓\u{1f600}'.repeat(5000);
    expect(await inARoom(`new TextEncoder().encode(${JSON.stringify(text)}).join()`)).toBe(
      new TextEncoder().encode(text).join(),
    );
  });

  it('writes nothing for no text, and a value that is no text as its text', async () => {
    const said = await inARoom(
      `(() => {
         const encoder = new TextEncoder();
         return JSON.stringify([
           encoder.encode().length,
           encoder.encode(undefined).length,
           Array.from(encoder.encode(12)),
           encoder.encode('a') instanceof Uint8Array,
           encoder.encoding,
         ]);
       })()`,
    );
    expect(JSON.parse(said)).toEqual([0, 0, [0x31, 0x32], true, 'utf-8']);
  });
});
