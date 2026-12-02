/**
 * The room: one engine for one run, held to its limits from outside.
 * A text that ends or throws leaves the room open; a room that stopped
 * a run is spent, and says why once.
 */

import { describe, expect, it } from 'vitest';
import { openRoom, type Room } from '../../src/engine/room';
import { narrowRoomLimits, type RoomLimits } from '../../src/limits';

const MIB = 1024 * 1024;

/** Limits small enough that a run that must be stopped is stopped soon. */
function roomWith(narrowing: Partial<RoomLimits> = {}): Promise<Room> {
  return openRoom(narrowRoomLimits({ timeMs: 2000, memoryBytes: 32 * MIB, ...narrowing }));
}

const SPENT = { outcome: 'stopped', reason: 'spent' };

describe('a text run in a room', () => {
  it('comes to a text, to no text, or to what it threw', async () => {
    const room = await roomWith();
    expect(room.run('["a", "b"].join("+")')).toEqual({ outcome: 'text', text: 'a+b' });
    expect(room.run('42')).toEqual({ outcome: 'no-text' });
    expect(room.run('throw new TypeError("not that")')).toEqual({
      outcome: 'threw',
      name: 'TypeError',
      message: 'not that',
    });
  });

  it('leaves the room open after it ends or throws: the next text finds what it left', async () => {
    const room = await roomWith();
    expect(room.run('globalThis.kept = "from the first"; undefined')).toEqual({ outcome: 'no-text' });
    expect(room.run('throw new Error(kept)')).toMatchObject({ outcome: 'threw', message: 'from the first' });
    expect(room.run('kept')).toEqual({ outcome: 'text', text: 'from the first' });
  });

  it('finds nothing of another room', async () => {
    const first = await roomWith();
    const second = await roomWith();
    first.run('globalThis.kept = 1; Object.prototype.marked = true;');
    expect(second.run('typeof kept + " " + typeof ({}).marked')).toEqual({
      outcome: 'text',
      text: 'undefined undefined',
    });
  });

  it('can evaluate a text of its own making, into the same engine and nowhere else', async () => {
    const room = await roomWith();
    expect(room.run('eval("typeof process + typeof require")')).toEqual({
      outcome: 'text',
      text: 'undefinedundefined',
    });
    expect(room.run('new Function("return typeof globalThis.fetch")()')).toEqual({
      outcome: 'text',
      text: 'undefined',
    });
  });
});

describe('a room stops a run', () => {
  it('at its deadline, past the catch and the finally of the script, and is spent', async () => {
    const room = await roomWith({ timeMs: 150 });
    const started = performance.now();
    const outcome = room.run(
      'try { while (true) {} } catch { globalThis.caught = 1; } finally { globalThis.ended = 1; }',
    );
    const took = performance.now() - started;

    expect(outcome).toEqual({ outcome: 'stopped', reason: 'time' });
    expect(took).toBeGreaterThanOrEqual(100);
    expect(took).toBeLessThan(1500);
    expect(room.run('"again"')).toEqual(SPENT);
  });

  it('at once when its time is nothing, without running the text', async () => {
    const room = await roomWith({ timeMs: 0 });
    expect(room.run('"never run"')).toEqual({ outcome: 'stopped', reason: 'time' });
  });

  it('counts its time from its opening, across the texts it runs', async () => {
    const room = await roomWith({ timeMs: 150 });
    expect(room.run('"in time"')).toEqual({ outcome: 'text', text: 'in time' });
    expect(room.run('const until = Date.now() + 400; while (Date.now() < until) {} "too late"')).toEqual({
      outcome: 'stopped',
      reason: 'time',
    });
  });

  it('by its own clock: a script that throws the words of an interrupt has only thrown', async () => {
    const room = await roomWith();
    expect(room.run('throw new InternalError("interrupted")')).toEqual({
      outcome: 'threw',
      name: 'InternalError',
      message: 'interrupted',
    });
    expect(room.run('"still open"')).toEqual({ outcome: 'text', text: 'still open' });
  });

  it('by its own memory object: a script that throws the words of a memory that ran out, or nothing, has only thrown', async () => {
    const room = await roomWith();
    expect(room.run('throw new InternalError("out of memory")')).toMatchObject({
      outcome: 'threw',
      name: 'InternalError',
    });
    expect(room.run('throw null')).toEqual({ outcome: 'threw', name: 'Error', message: 'null' });
  });

  it('when a thrown value never finishes being read', async () => {
    const room = await roomWith({ timeMs: 150 });
    expect(room.run('throw { get name() { while (true) {} } }')).toEqual({ outcome: 'stopped', reason: 'time' });
  });

  it("when the engine's memory runs out, inside the memory the limits allow", async () => {
    const room = await roomWith({ memoryBytes: 24 * MIB, timeMs: 20_000 });
    expect(room.run('const hold = []; while (true) hold.push({ a: 1 });')).toEqual({
      outcome: 'stopped',
      reason: 'memory',
    });
    expect(room.run('"again"')).toEqual(SPENT);
  });

  it("when the engine's stack runs out, as the engine's error and not the host's", async () => {
    const room = await roomWith();
    expect(room.run('function deeper(n) { return deeper(n + 1) + 1; } deeper(0);')).toEqual({
      outcome: 'stopped',
      reason: 'stack',
    });
    expect(room.run('"again"')).toEqual(SPENT);
  });

  it('never runs with a stack of nothing — the engine would read it as no limit', async () => {
    const room = await roomWith({ stackBytes: 0 });
    expect(room.run('"never run"')).toEqual({ outcome: 'stopped', reason: 'stack' });
    expect(room.run('"again"')).toEqual(SPENT);
  });

  it('on a stack too small to run anything in', async () => {
    const room = await roomWith({ stackBytes: 1024 });
    expect(room.run('"too deep already"')).toEqual({ outcome: 'stopped', reason: 'stack' });
  });

  it('when the text it came to is longer than a run may hand back', async () => {
    const room = await roomWith({ resultChars: 100 });
    expect(room.run('"x".repeat(100)')).toMatchObject({ outcome: 'text' });
    expect(room.run('"x".repeat(101)')).toEqual({ outcome: 'stopped', reason: 'too-long' });
    expect(room.run('"again"')).toEqual(SPENT);
  });

  it('when it leaves a promise nothing will settle', async () => {
    const room = await roomWith();
    expect(room.run('new Promise(() => {})')).toEqual({ outcome: 'stopped', reason: 'never-settles' });
    expect(room.run('"again"')).toEqual(SPENT);
  });

  it('for good once it is closed', async () => {
    const room = await roomWith();
    room.close();
    expect(room.run('"after the close"')).toEqual(SPENT);
  });
});
