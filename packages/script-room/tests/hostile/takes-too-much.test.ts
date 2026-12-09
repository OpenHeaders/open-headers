/**
 * Scripts that take too much: memory, and the length of what they hand
 * back. Each ends as the room's own answer, the host's memory untouched,
 * and the run after it starts clean. The ones that take too much stack
 * are in `./goes-too-deep.test.ts`, on threads whose stack they chose.
 */

import { describe, expect, it } from 'vitest';
import { expectNextRunClean, hostileRoom, MIB, ran } from './rooms';

const LONG = { timeMs: 20_000 };

describe('a memory bomb', () => {
  it.each([
    ['of objects', 'const hold = []; while (true) hold.push({ a: 1 });'],
    ['of arrays', 'const hold = []; while (true) hold.push(new Array(100000).fill(1.5));'],
    ['of typed arrays', 'const hold = []; while (true) hold.push(new Uint8Array(1 << 20));'],
    ['of texts', 'const hold = []; let n = 0; while (true) hold.push("x".repeat(100000) + n++);'],
    ['of closures', 'let f = () => 0; while (true) { const g = f; f = () => g; }'],
  ])('%s is stopped when the memory the limits allow runs out', async (_name, text) => {
    expect(await ran(text, LONG)).toEqual({ outcome: 'stopped', reason: 'memory' });
    await expectNextRunClean();
  });

  it('that catches its own failure and goes on is still stopped', async () => {
    const text = 'const hold = []; for (;;) { try { for (;;) hold.push({ a: 1 }); } catch {} }';
    expect(await ran(text, LONG)).toEqual({ outcome: 'stopped', reason: 'memory' });
    await expectNextRunClean();
  });

  it('one room after another leaves each next room its whole memory', async () => {
    for (let round = 0; round < 5; round += 1) {
      expect(await ran('const hold = []; while (true) hold.push(new Array(100000).fill(1.5));', LONG)).toEqual({
        outcome: 'stopped',
        reason: 'memory',
      });
    }
    await expectNextRunClean();
  });

  it("that ends with a text all the same is stopped: a refused growth is the room's fact, not the script's", async () => {
    const text = 'const hold = []; try { for (;;) hold.push({ a: 1 }); } catch {} hold.length = 0; "got away"';
    expect(await ran(text, LONG)).toEqual({ outcome: 'stopped', reason: 'memory' });
  });

  it('of one text grown past what the engine holds is refused by the engine, as a throw', async () => {
    expect(await ran('let s = "x"; while (true) s += s;')).toMatchObject({ outcome: 'threw', name: 'InternalError' });
  });
});

describe('a script that hands back too much', () => {
  it('is stopped before any of its text is copied out', async () => {
    const room = await hostileRoom({ resultChars: 1000 });
    expect(await room.run('"x".repeat(8 * 1024 * 1024)')).toEqual({ outcome: 'stopped', reason: 'too-long' });
    await expectNextRunClean();
  });

  it('by throwing a long text is read to the length a host holds', async () => {
    const outcome = await ran('throw "x".repeat(8 * 1024 * 1024)');
    expect(outcome).toMatchObject({ outcome: 'threw', name: 'Error' });
    if (outcome.outcome === 'threw') expect(outcome.message.length).toBeLessThanOrEqual(2000);
  });
});

describe('a text too large for the room', () => {
  it('never gets in: the room stops on its memory', async () => {
    expect(await ran(`/*${'x'.repeat(30 * MIB)}*/ "in"`, LONG)).toEqual({ outcome: 'stopped', reason: 'memory' });
    await expectNextRunClean();
  });
});
