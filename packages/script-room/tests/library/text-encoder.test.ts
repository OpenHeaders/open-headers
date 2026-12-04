/**
 * The library's encoder, in the built engine, held to two rules at
 * once: every text encodes to the bytes the platform's encoder writes,
 * and to the bytes the app's one UTF-8 rule writes (the core's
 * `utf8ToBase64`, which the runner itself encodes by). The encoder
 * writes its bytes with the engine's own built-ins, so it runs in a
 * room here and on no other platform.
 */

import { utf8ToBase64 } from '@openheaders/core/scripts/utf8-base64';
import { describe, expect, it } from 'vitest';
import { roomWithInside } from '../inside/inside-rooms';
import { TEXTS } from './utf8-texts';

/** The bytes the platform's encoder writes for `text`. */
function platforms(text: string): string {
  return new TextEncoder().encode(text).join();
}

/** The bytes the app's one UTF-8 rule writes for `text`. */
function sharedRules(text: string): string {
  return Buffer.from(utf8ToBase64(text), 'base64').join();
}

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
  it.each(TEXTS)('writes the bytes the platform and the shared rule write for %j', async (text) => {
    const written = await inARoom(`new TextEncoder().encode(${JSON.stringify(text)}).join()`);
    expect(written).toBe(platforms(text));
    expect(written).toBe(sharedRules(text));
  });

  it('writes every code unit there is as the platform and the shared rule do, alone and after a high half', async () => {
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
        const paired = `\ud83d${alone}`;
        if (inTheRoom[at] !== platforms(alone)) throw new Error(`unit ${unit} alone, against the platform`);
        if (inTheRoom[at] !== sharedRules(alone)) throw new Error(`unit ${unit} alone, against the shared rule`);
        if (inTheRoom[at + 1] !== platforms(paired)) throw new Error(`unit ${unit} paired, against the platform`);
        if (inTheRoom[at + 1] !== sharedRules(paired)) throw new Error(`unit ${unit} paired, against the shared rule`);
      }
    }
  }, 30_000);

  it('writes a long text whole', async () => {
    const text = 'aé✓\u{1f600}'.repeat(5000);
    const written = await inARoom(`new TextEncoder().encode(${JSON.stringify(text)}).join()`);
    expect(written === platforms(text)).toBe(true);
    expect(written === sharedRules(text)).toBe(true);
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

  it('holds the built-ins it found: what a script puts under their names later changes nothing', async () => {
    const text = 'mixed aé✓\u{1f600}z \ud83d';
    const written = await inARoom(
      `(() => {
         const encoder = new TextEncoder();
         String.prototype.toWellFormed = () => 'forged';
         globalThis.encodeURIComponent = () => 'forged';
         globalThis.unescape = () => 'forged';
         globalThis.btoa = () => 'Zm9yZ2Vk';
         return encoder.encode(${JSON.stringify(text)}).join();
       })()`,
    );
    expect(written).toBe(platforms(text));
  });

  it.each([
    ['toWellFormed', 'delete String.prototype.toWellFormed'],
    ['encodeURIComponent', 'delete globalThis.encodeURIComponent'],
    ['unescape', 'delete globalThis.unescape'],
    ['btoa', 'delete globalThis.btoa'],
  ])('is not there in an engine that has no %s: its first touch fails in one sentence', async (name, removal) => {
    const room = await roomWithInside();
    expect(await room.run(`${removal}; new TextEncoder()`)).toEqual({
      outcome: 'threw',
      name: 'Error',
      message: `the engine has no ${name} of its own`,
    });
  });
});
