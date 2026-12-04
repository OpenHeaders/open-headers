/**
 * The wall alone, around a fresh context: what comes out is a text or
 * the wall's own word, reading runs no code of the script's, and a
 * thrown value is read the same whatever the script did to the
 * engine's built-ins.
 */

import { describe, expect, it } from 'vitest';
import { newEngine } from '../../src/engine/artifact';
import { type Crossing, raiseTextWall, type TextWall } from '../../src/engine/text-wall';
import { ENGINE_START_BYTES } from '../../src/limits';
import { MAX_MESSAGE_LENGTH, MAX_NAME_LENGTH } from '../../src/received-result';
import { NEVER_ENDS, NO_END } from '../hosts';

const START_PAGES = ENGINE_START_BYTES / 65536;

async function freshWall(maxChars = 1000): Promise<TextWall> {
  const memory = new WebAssembly.Memory({ initial: START_PAGES, maximum: START_PAGES * 2 });
  const engine = await newEngine(memory, NEVER_ENDS);
  return raiseTextWall(engine.newContext(), maxChars);
}

async function crossed(text: string, maxChars?: number): Promise<Crossing> {
  return (await freshWall(maxChars)).cross(text, NO_END);
}

describe('a text out of the wall', () => {
  it('comes out when the run settles to one', async () => {
    expect(await crossed('"plain"')).toEqual({ came: 'text', text: 'plain' });
    expect(await crossed('String(1 + 1) + " of them"')).toEqual({ came: 'text', text: '2 of them' });
  });

  it('comes out of a promise once its jobs have run', async () => {
    expect(await crossed('Promise.resolve("a").then((v) => v + "b").then((v) => v + "c")')).toEqual({
      came: 'text',
      text: 'abc',
    });
    expect(await crossed('(async () => { await null; await null; return "later"; })()')).toEqual({
      came: 'text',
      text: 'later',
    });
  });

  it('is no text when the value is anything else, and nothing is made into one', async () => {
    for (const value of ['42', 'true', 'null', 'undefined', '({})', '[]', '() => "x"', 'Symbol("x")', '10n']) {
      expect(await crossed(value), value).toEqual({ came: 'no-text' });
    }
    expect(await crossed('new String("wrapped")')).toEqual({ came: 'no-text' });
    expect(await crossed('Promise.resolve(42)')).toEqual({ came: 'no-text' });
  });

  it("never calls the value's own toString to read it", async () => {
    const wall = await freshWall();
    expect(
      await wall.cross(
        '({ toString() { globalThis.asked = true; return "x"; }, valueOf() { globalThis.asked = true; } })',
        NO_END,
      ),
    ).toEqual({ came: 'no-text' });
    expect(await wall.cross('typeof asked', NO_END)).toEqual({ came: 'text', text: 'undefined' });
  });

  it('is refused past the longest that may cross, by its real length', async () => {
    expect(await crossed('"x".repeat(10)', 10)).toEqual({ came: 'text', text: 'xxxxxxxxxx' });
    expect(await crossed('"x".repeat(11)', 10)).toEqual({ came: 'too-long' });
    expect(
      await crossed('Object.defineProperty(String.prototype, "length", { get() { return 1; } }); "x".repeat(11)', 10),
    ).toEqual({ came: 'too-long' });
  });

  it('says so when the run leaves a promise nothing will settle', async () => {
    expect(await crossed('new Promise(() => {})')).toEqual({ came: 'never-settles' });
    expect(await crossed('(async () => { await new Promise(() => {}); return "never"; })()')).toEqual({
      came: 'never-settles',
    });
  });
});

describe('a thrown value out of the wall', () => {
  it('is a name and a message', async () => {
    expect(await crossed('throw new TypeError("not that")')).toEqual({
      came: 'threw',
      name: 'TypeError',
      message: 'not that',
    });
    expect(await crossed('null.x')).toMatchObject({ came: 'threw', name: 'TypeError' });
    expect(await crossed('}{')).toMatchObject({ came: 'threw', name: 'SyntaxError' });
  });

  it('is read from a rejected promise and from a job that threw', async () => {
    expect(await crossed('Promise.reject(new RangeError("too far"))')).toEqual({
      came: 'threw',
      name: 'RangeError',
      message: 'too far',
    });
    expect(await crossed('(async () => { await null; throw new Error("in a job"); })()')).toEqual({
      came: 'threw',
      name: 'Error',
      message: 'in a job',
    });
  });

  it('takes a thrown text as its own message, and any other plain value as written', async () => {
    expect(await crossed('throw "just this"')).toEqual({ came: 'threw', name: 'Error', message: 'just this' });
    expect(await crossed('throw 42')).toEqual({ came: 'threw', name: 'Error', message: '42' });
    expect(await crossed('throw undefined')).toEqual({ came: 'threw', name: 'Error', message: 'undefined' });
    expect(await crossed('throw null')).toEqual({ came: 'threw', name: 'Error', message: 'null' });
    expect(await crossed('throw Symbol("s")')).toEqual({ came: 'threw', name: 'Error', message: '' });
  });

  it('answers a text whatever the thrown value does when it is read', async () => {
    const empty = { came: 'threw', name: 'Error', message: '' };
    expect(await crossed('throw { get name() { throw 1; }, get message() { throw 2; } }')).toEqual(empty);
    expect(await crossed('throw { name: 7, message: { toString() { return "made"; } } }')).toEqual(empty);
    expect(await crossed('throw new Proxy({}, { get() { throw new Error("trap"); } })')).toEqual(empty);
    expect(await crossed('throw Object.assign(() => {}, { message: "a function" })')).toMatchObject({
      message: 'a function',
    });
  });

  it('is read the same after the script replaced the built-ins the reading uses', async () => {
    const text = `
      String.prototype.slice = () => "replaced";
      Function.prototype.call = () => "replaced";
      Function.prototype.bind = () => () => "replaced";
      throw new Error("as thrown");
    `;
    expect(await crossed(text)).toEqual({ came: 'threw', name: 'Error', message: 'as thrown' });
  });

  it('is cut to what a host holds, and loses its control characters', async () => {
    const long = await crossed('const e = new Error("m".repeat(100000)); e.name = "n".repeat(100000); throw e;');
    expect(long).toMatchObject({ came: 'threw' });
    if (long.came === 'threw') {
      expect(long.name).toHaveLength(MAX_NAME_LENGTH);
      expect(long.message).toHaveLength(MAX_MESSAGE_LENGTH);
    }
    expect(await crossed('throw new Error("a\\u001b[2Jb\\rc\\td")')).toEqual({
      came: 'threw',
      name: 'Error',
      message: 'a[2Jbc\td',
    });
  });
});
