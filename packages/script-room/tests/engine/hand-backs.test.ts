/**
 * What a run hands back as it runs, at the wall: one text a call, taken
 * at once and answered with nothing, counted with the text the run
 * settles to in the one length that may cross — and past that length
 * not copied out, nothing after it taken, and the crossing "too long".
 */

import { describe, expect, it } from 'vitest';
import { newEngine } from '../../src/engine/artifact';
import {
  HAND_BACK_TAKES_A_TEXT,
  type HostFunctions,
  MOST_CALLS_OUT,
  raiseTextWall,
  type TextWall,
} from '../../src/engine/text-wall';
import { ENGINE_START_BYTES } from '../../src/limits';
import { handEndedWait, NEVER_ENDS, NO_END } from '../hosts';

const START_PAGES = ENGINE_START_BYTES / 65536;

/** A wall whose one hand-back, `says`, notes every text it was handed. */
async function notingWall(
  maxChars = 100,
  hostFunctions: HostFunctions = {},
): Promise<{ wall: TextWall; said: string[] }> {
  const memory = new WebAssembly.Memory({ initial: START_PAGES, maximum: START_PAGES * 2 });
  const engine = await newEngine(memory, NEVER_ENDS);
  const said: string[] = [];
  const wall = raiseTextWall(engine.newContext(), maxChars, hostFunctions, { says: (text) => void said.push(text) });
  return { wall, said };
}

describe('a text a run hands back as it runs', () => {
  it('is taken at once, in the order it was handed back, and answered with nothing', async () => {
    const { wall, said } = await notingWall();
    expect(await wall.cross('String(says("a")) + typeof says("b")', NO_END)).toEqual({
      came: 'text',
      text: 'undefinedundefined',
    });
    expect(said).toEqual(['a', 'b']);
  });

  it('is one text: anything else is refused where it was handed back, and taken by no one', async () => {
    const { wall, said } = await notingWall(1000);
    const refused = `[() => says(),() => says(42), () => says({ toString: () => "made into one" })]
      .map((handBack) => { try { handBack(); return "taken"; } catch (error) { return error.name + ": " + error.message; } })
      .join("|")`;
    const sentence = `TypeError: ${HAND_BACK_TAKES_A_TEXT}`;
    expect(await wall.cross(refused, NO_END)).toEqual({ came: 'text', text: [sentence, sentence, sentence].join('|') });
    expect(said).toEqual([]);
  });

  it('is refused for no call that is out: handing back holds nothing of the host', async () => {
    const { wall, said } = await notingWall(100, { ask: () => new Promise<string>(() => {}) });
    // As many calls out as may be, holding as much text as may be: the next call to the host is refused.
    const crossing = await wall.cross(
      `for (let n = 0; n < ${MOST_CALLS_OUT}; n += 1) ask("x".repeat(n === 0 ? 100 : 0));
       says("still heard");
       try { ask(""); "asked" } catch { "refused" }`,
      NO_END,
    );
    expect(crossing).toEqual({ came: 'text', text: 'refused' });
    expect(said).toEqual(['still heard']);
  });
});

describe('what a run hands back, together', () => {
  it('may be as long as one text that may cross, the text it settles to counted with it', async () => {
    const { wall, said } = await notingWall(100);
    expect(await wall.cross('says("x".repeat(30)); says("x".repeat(30)); "y".repeat(40)', NO_END)).toEqual({
      came: 'text',
      text: 'y'.repeat(40),
    });
    expect(said.map((text) => text.length)).toEqual([30, 30]);
  });

  it('is too long when the text it settles to is one character more', async () => {
    const { wall, said } = await notingWall(100);
    expect(await wall.cross('says("x".repeat(60)); "y".repeat(41)', NO_END)).toEqual({ came: 'too-long' });
    expect(said.map((text) => text.length)).toEqual([60]);
  });

  it('is too long from the text that passes the length: it is not taken, and nothing after it is, however short', async () => {
    const { wall, said } = await notingWall(100);
    const crossing = await wall.cross(
      'says("x".repeat(60)); says("x".repeat(41)); says("z"); says(""); "ended"',
      NO_END,
    );
    expect(crossing).toEqual({ came: 'too-long' });
    expect(said.map((text) => text.length)).toEqual([60]);
  });

  it('is too long for one text longer than may cross, by its real length', async () => {
    const { wall, said } = await notingWall(100);
    expect(await wall.cross('says("x".repeat(101)); "ended"', NO_END)).toEqual({ came: 'too-long' });
    expect(said).toEqual([]);
  });

  it('is too long whatever else the run came to: a value that is no text, a throw, a promise nothing settles', async () => {
    for (const ending of ['42', 'throw new Error("its own")', 'new Promise(() => {})']) {
      const { wall } = await notingWall(100);
      expect(await wall.cross(`says("x".repeat(101)); ${ending}`, NO_END)).toEqual({ came: 'too-long' });
    }
  });

  it("is its caller's to read when the wait was ended under it", async () => {
    const { wall } = await notingWall(100, { ask: () => new Promise<string>(() => {}) });
    const wait = handEndedWait();
    const crossing = wall.cross('says("x".repeat(101)); ask("a")', wait);
    wait.end();
    expect(await crossing).toEqual({ came: 'left-waiting' });
  });

  it('is counted for each crossing from nothing', async () => {
    const { wall, said } = await notingWall(100);
    expect(await wall.cross('says("x".repeat(101)); "first"', NO_END)).toEqual({ came: 'too-long' });
    expect(await wall.cross('says("x".repeat(90)); "second"', NO_END)).toEqual({ came: 'text', text: 'second' });
    expect(await wall.cross('says("x".repeat(90)); "third"', NO_END)).toEqual({ came: 'text', text: 'third' });
    expect(said.map((text) => text.length)).toEqual([90, 90]);
  });

  it('never copies out a text past the length: a script that hands back without end holds nothing of its host', async () => {
    const { wall, said } = await notingWall(1000);
    const crossing = await wall.cross(
      'const long = "x".repeat(600); for (let n = 0; n < 5000; n += 1) says(long); "ended"',
      NO_END,
    );
    expect(crossing).toEqual({ came: 'too-long' });
    expect(said).toHaveLength(1);
  });
});

describe("a hand-back that fails on the host's side", () => {
  it("ends the crossing as a fault of the wall's own side, in none of the script's words", async () => {
    const memory = new WebAssembly.Memory({ initial: START_PAGES, maximum: START_PAGES * 2 });
    const engine = await newEngine(memory, NEVER_ENDS);
    const wall = raiseTextWall(
      engine.newContext(),
      100,
      {},
      {
        says: () => {
          throw new Error('the keeper failed');
        },
      },
    );
    await expect(wall.cross('try { says("a"); } catch {} "went on"', NO_END)).rejects.toThrow('the keeper failed');
  });
});
