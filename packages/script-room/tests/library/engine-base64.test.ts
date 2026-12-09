/**
 * Bytes as base64 inside the engine, against the host's side of the
 * wall: the inside's module, bundled as the library's texts are and
 * evaluated in a bare room, writes the text the host's module writes
 * and reads the bytes the host's module wrote, at every length around a
 * group of three and past a quarter of a megabyte. It holds the
 * engine's built-in as it found it, and fails where it is evaluated in
 * an engine that has none.
 */

import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { beforeAll, describe, expect, it } from 'vitest';
import { openRoom, type Room } from '../../src/engine/room';
import { bytesToBase64 } from '../../src/library/base64-bytes';
import { narrowRoomLimits } from '../../src/limits';

const MODULE = fileURLToPath(new URL('../../src/library/inside/engine-base64.ts', import.meta.url));
const LIMITS = narrowRoomLimits({ timeMs: 5000 });

/** The name the module's two functions are under in a room. */
const HELD = 'engineBase64';

let moduleText: string;

beforeAll(async () => {
  const built = await build({
    entryPoints: [MODULE],
    bundle: true,
    write: false,
    format: 'iife',
    globalName: HELD,
    platform: 'neutral',
    target: 'es2022',
    logLevel: 'silent',
  });
  const [output] = built.outputFiles;
  if (built.outputFiles.length !== 1 || output === undefined) throw new Error('the module is not one file');
  moduleText = output.text;
});

/** A bare room with the module evaluated in it. */
async function roomWithModule(): Promise<Room> {
  const room = await openRoom(LIMITS);
  expect(await room.run(`${moduleText}; undefined`)).toEqual({ outcome: 'no-text' });
  return room;
}

async function textOf(room: Room, expression: string): Promise<string> {
  const outcome = await room.run(expression);
  if (outcome.outcome !== 'text') throw new Error(`the room came to ${JSON.stringify(outcome)}`);
  return outcome.text;
}

/** `length` bytes that go through every value, starting at `from`: the same on both sides of the wall. */
function bytesFrom(from: number, length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  for (let at = 0; at < length; at += 1) bytes[at] = (from + at * 7) % 256;
  return bytes;
}

const BYTES_FROM = `(from, length) => {
  const bytes = new Uint8Array(length);
  for (let at = 0; at < length; at += 1) bytes[at] = (from + at * 7) % 256;
  return bytes;
}`;

describe('bytes as base64 inside the engine', () => {
  it.each([0, 1, 2, 3, 4, 5, 255, 256, 1023, 1024, 1025, 65_536, 100_003, 262_145])(
    'writes %d bytes as the host does, and reads the host’s writing of them',
    async (length) => {
      const room = await roomWithModule();
      const bytes = bytesFrom(length, length);
      const hosts = bytesToBase64(bytes);

      // Compared as a fact, not as two texts: a megabyte that differed would be printed whole.
      const written = await textOf(room, `${HELD}.bytesToBase64((${BYTES_FROM})(${length}, ${length}))`);
      expect(written === hosts).toBe(true);

      const read = await textOf(
        room,
        `(() => {
           const read = ${HELD}.base64ToBytes(${JSON.stringify(hosts)});
           const bytes = (${BYTES_FROM})(${length}, ${length});
           return String(read instanceof Uint8Array && read.length === bytes.length && read.every((byte, at) => byte === bytes[at]));
         })()`,
      );
      expect(read).toBe('true');
    },
  );

  it('writes a view of a longer buffer as its own bytes alone', async () => {
    const room = await roomWithModule();
    const view = bytesFrom(3, 64).subarray(10, 30);
    expect(await textOf(room, `${HELD}.bytesToBase64((${BYTES_FROM})(3, 64).subarray(10, 30))`)).toBe(
      bytesToBase64(view),
    );
  });

  it('reads bytes into a buffer of their own, no longer than they are', async () => {
    const room = await roomWithModule();
    expect(await textOf(room, `String(${HELD}.base64ToBytes('AAEC+w==').buffer.byteLength)`)).toBe('4');
  });

  it.each(['not base64!', 'A', 'AA=', 'A-_A', 'AAEC='])('fails on %j, which is no base64', async (text) => {
    const room = await roomWithModule();
    expect(await room.run(`${HELD}.base64ToBytes(${JSON.stringify(text)})`)).toMatchObject({
      outcome: 'threw',
      name: 'SyntaxError',
    });
  });

  it('holds the built-in it found: what a script puts under its two names later changes nothing', async () => {
    const room = await roomWithModule();
    await room.run(
      `Uint8Array.prototype.toBase64 = () => 'forged'; Uint8Array.fromBase64 = () => new Uint8Array([9]); undefined`,
    );
    expect(await textOf(room, `${HELD}.bytesToBase64(new Uint8Array([0, 1, 2]))`)).toBe('AAEC');
    expect(await textOf(room, `${HELD}.base64ToBytes('AAEC').join()`)).toBe('0,1,2');
  });

  it.each([
    ['toBase64', 'delete Uint8Array.prototype.toBase64'],
    ['fromBase64', 'delete Uint8Array.fromBase64'],
  ])('fails where it is evaluated in an engine that has no %s', async (name, removal) => {
    const room = await openRoom(LIMITS);
    await room.run(`${removal}; undefined`);
    expect(await room.run(`${moduleText}; undefined`)).toEqual({
      outcome: 'threw',
      name: 'Error',
      message: `the engine has no ${name} of its own`,
    });
  });
});
