/**
 * The room: one engine for one run, held to its limits from outside.
 * A text that ends or throws leaves the room open; a room that stopped
 * a run is spent, and says why once.
 */

import { describe, expect, it } from 'vitest';
import { type HostFunctions, openRoom, type Room } from '../../src/engine/room';
import { narrowRoomLimits, type RoomLimits } from '../../src/limits';
import { answersLanded, handAnsweredHost } from '../hosts';

const MIB = 1024 * 1024;

/** Limits small enough that a run that must be stopped is stopped soon. */
function roomWith(narrowing: Partial<RoomLimits> = {}, hostFunctions?: HostFunctions): Promise<Room> {
  return openRoom(narrowRoomLimits({ timeMs: 2000, memoryBytes: 32 * MIB, ...narrowing }), hostFunctions);
}

const SPENT = { outcome: 'stopped', reason: 'spent' };

describe('a text run in a room', () => {
  it('comes to a text, to no text, or to what it threw', async () => {
    const room = await roomWith();
    expect(await room.run('["a", "b"].join("+")')).toEqual({ outcome: 'text', text: 'a+b' });
    expect(await room.run('42')).toEqual({ outcome: 'no-text' });
    expect(await room.run('throw new TypeError("not that")')).toEqual({
      outcome: 'threw',
      name: 'TypeError',
      message: 'not that',
    });
  });

  it('leaves the room open after it ends or throws: the next text finds what it left', async () => {
    const room = await roomWith();
    expect(await room.run('globalThis.kept = "from the first"; undefined')).toEqual({ outcome: 'no-text' });
    expect(await room.run('throw new Error(kept)')).toMatchObject({ outcome: 'threw', message: 'from the first' });
    expect(await room.run('kept')).toEqual({ outcome: 'text', text: 'from the first' });
  });

  it('finds nothing of another room', async () => {
    const first = await roomWith();
    const second = await roomWith();
    await first.run('globalThis.kept = 1; Object.prototype.marked = true;');
    expect(await second.run('typeof kept + " " + typeof ({}).marked')).toEqual({
      outcome: 'text',
      text: 'undefined undefined',
    });
  });

  it('can evaluate a text of its own making, into the same engine and nowhere else', async () => {
    const room = await roomWith();
    expect(await room.run('eval("typeof process + typeof require")')).toEqual({
      outcome: 'text',
      text: 'undefinedundefined',
    });
    expect(await room.run('new Function("return typeof globalThis.fetch")()')).toEqual({
      outcome: 'text',
      text: 'undefined',
    });
  });
});

describe('a room stops a run', () => {
  it('at its deadline, past the catch and the finally of the script, and is spent', async () => {
    const room = await roomWith({ timeMs: 150 });
    const started = performance.now();
    const outcome = await room.run(
      'try { while (true) {} } catch { globalThis.caught = 1; } finally { globalThis.ended = 1; }',
    );
    const took = performance.now() - started;

    expect(outcome).toEqual({ outcome: 'stopped', reason: 'time' });
    expect(took).toBeGreaterThanOrEqual(100);
    expect(took).toBeLessThan(1500);
    expect(await room.run('"again"')).toEqual(SPENT);
  });

  it('at once when its time is nothing, without running the text', async () => {
    const room = await roomWith({ timeMs: 0 });
    expect(await room.run('"never run"')).toEqual({ outcome: 'stopped', reason: 'time' });
  });

  it("counts its time for each run from that run's start, not from its opening", async () => {
    const room = await roomWith({ timeMs: 150 });
    const busyFor = (ms: number, text: string) =>
      `{ const until = Date.now() + ${ms}; while (Date.now() < until) {} } "${text}"`;
    expect(await room.run(busyFor(100, 'first'))).toEqual({ outcome: 'text', text: 'first' });
    expect(await room.run(busyFor(100, 'second'))).toEqual({ outcome: 'text', text: 'second' });
    expect(await room.run(busyFor(400, 'too late'))).toEqual({ outcome: 'stopped', reason: 'time' });
  });

  it('by its own clock: a script that throws the words of an interrupt has only thrown', async () => {
    const room = await roomWith();
    expect(await room.run('throw new InternalError("interrupted")')).toEqual({
      outcome: 'threw',
      name: 'InternalError',
      message: 'interrupted',
    });
    expect(await room.run('"still open"')).toEqual({ outcome: 'text', text: 'still open' });
  });

  it('by its own memory object: a script that throws the words of a memory that ran out, or nothing, has only thrown', async () => {
    const room = await roomWith();
    expect(await room.run('throw new InternalError("out of memory")')).toMatchObject({
      outcome: 'threw',
      name: 'InternalError',
    });
    expect(await room.run('throw null')).toEqual({ outcome: 'threw', name: 'Error', message: 'null' });
  });

  it('when a thrown value never finishes being read', async () => {
    const room = await roomWith({ timeMs: 150 });
    expect(await room.run('throw { get name() { while (true) {} } }')).toEqual({ outcome: 'stopped', reason: 'time' });
  });

  it("when the engine's memory runs out, inside the memory the limits allow", async () => {
    const room = await roomWith({ memoryBytes: 24 * MIB, timeMs: 20_000 });
    expect(await room.run('const hold = []; while (true) hold.push({ a: 1 });')).toEqual({
      outcome: 'stopped',
      reason: 'memory',
    });
    expect(await room.run('"again"')).toEqual(SPENT);
  });

  it("not for the memory its engine's loader asks ahead of its need: a run that takes most of its memory ends as it ended", async () => {
    // The loader asks for a fifth more than it has before it asks for less: refused the first, granted the second.
    const room = await roomWith({ memoryBytes: 32 * MIB, timeMs: 20_000 });
    expect(
      await room.run(
        'const hold = []; for (let n = 0; n < 25; n += 1) hold.push(new Uint8Array(1 << 20)); "held " + hold.length',
      ),
    ).toEqual({ outcome: 'text', text: 'held 25' });
    expect(await room.run('"still open"')).toEqual({ outcome: 'text', text: 'still open' });
  });

  it('where it asked for memory it cannot have, though the script catches every failure and goes on', async () => {
    const room = await roomWith({ memoryBytes: 24 * MIB, timeMs: 20_000 });
    const started = performance.now();
    expect(
      await room.run('const hold = []; for (;;) { try { hold.push("x".repeat(4096) + hold.length); } catch {} }'),
    ).toEqual({
      outcome: 'stopped',
      reason: 'memory',
    });
    expect(performance.now() - started).toBeLessThan(5000);
    expect(await room.run('"again"')).toEqual(SPENT);
  });

  it('at its deadline when each call to its host costs the host time, answered at once', async () => {
    const busyHost = (): string => {
      const until = performance.now() + 20;
      while (performance.now() < until);
      return 'answered';
    };
    const room = await roomWith({ timeMs: 150 }, { ask: busyHost });
    const started = performance.now();
    expect(await room.run('for (;;) ask("x")')).toEqual({ outcome: 'stopped', reason: 'time' });
    expect(performance.now() - started).toBeLessThan(1500);
    expect(await room.run('"again"')).toEqual(SPENT);
  });

  it("when the engine's stack runs out, as the engine's error and not the host's", async () => {
    const room = await roomWith();
    expect(await room.run('function deeper(n) { return deeper(n + 1) + 1; } deeper(0);')).toEqual({
      outcome: 'stopped',
      reason: 'stack',
    });
    expect(await room.run('"again"')).toEqual(SPENT);
  });

  it('never runs with a stack of nothing — the engine would read it as no limit', async () => {
    const room = await roomWith({ stackBytes: 0 });
    expect(await room.run('"never run"')).toEqual({ outcome: 'stopped', reason: 'stack' });
    expect(await room.run('"again"')).toEqual(SPENT);
  });

  it('on a stack too small to run anything in', async () => {
    const room = await roomWith({ stackBytes: 1024 });
    expect(await room.run('"too deep already"')).toEqual({ outcome: 'stopped', reason: 'stack' });
  });

  it('when the text it came to is longer than a run may hand back', async () => {
    const room = await roomWith({ resultChars: 100 });
    expect(await room.run('"x".repeat(100)')).toMatchObject({ outcome: 'text' });
    expect(await room.run('"x".repeat(101)')).toEqual({ outcome: 'stopped', reason: 'too-long' });
    expect(await room.run('"again"')).toEqual(SPENT);
  });

  it('when it leaves a promise nothing will settle', async () => {
    const room = await roomWith();
    expect(await room.run('new Promise(() => {})')).toEqual({ outcome: 'stopped', reason: 'never-settles' });
    expect(await room.run('"again"')).toEqual(SPENT);
  });

  it('for good once it is closed', async () => {
    const room = await roomWith();
    room.close();
    expect(await room.run('"after the close"')).toEqual(SPENT);
  });
});

describe('a run that calls its host', () => {
  it('waits for the answer and comes to its text; the room stays open', async () => {
    const host = handAnsweredHost();
    const room = await roomWith({}, { ask: host.ask });
    const outcome = room.run('ask("the question").then((answer) => answer + ", read")');
    await answersLanded();
    host.answer(0, 'the answer');
    expect(await outcome).toEqual({ outcome: 'text', text: 'the answer, read' });
    expect(host.asked).toEqual(['the question']);
    expect(await room.run('"still open"')).toEqual({ outcome: 'text', text: 'still open' });
  });

  it('is stopped at its deadline when no answer comes, with no engine running to interrupt', async () => {
    const host = handAnsweredHost();
    const room = await roomWith({ timeMs: 150 }, { ask: host.ask });
    const started = performance.now();
    const outcome = await room.run('ask("never answered")');
    const took = performance.now() - started;

    expect(outcome).toEqual({ outcome: 'stopped', reason: 'time' });
    expect(took).toBeGreaterThanOrEqual(100);
    expect(took).toBeLessThan(1500);
    expect(await room.run('"again"')).toEqual(SPENT);
  });

  it('is stopped at its deadline when the answer comes in time and the script then never ends', async () => {
    const room = await roomWith({ timeMs: 150 }, { ask: async () => 'answered' });
    expect(await room.run('ask("x").then(() => { while (true) {} })')).toEqual({ outcome: 'stopped', reason: 'time' });
  });

  it('never takes in an answer that came after it was stopped', async () => {
    const host = handAnsweredHost();
    const room = await roomWith({ timeMs: 100 }, { ask: host.ask });
    expect(await room.run('ask("x").then((answer) => { globalThis.late = answer; })')).toEqual({
      outcome: 'stopped',
      reason: 'time',
    });
    host.answer(0, 'too late');
    await answersLanded();
    expect(await room.run('typeof late')).toEqual(SPENT);
  });

  it('ends as spent, at once, when the room is closed under it', async () => {
    const host = handAnsweredHost();
    const room = await roomWith({ timeMs: 5000 }, { ask: host.ask });
    const started = performance.now();
    const outcome = room.run('ask("x")');
    await answersLanded();
    room.close();
    expect(await outcome).toEqual(SPENT);
    expect(performance.now() - started).toBeLessThan(1000);
  });
});

describe('two texts handed to one room', () => {
  it('run one at a time, in the order they were handed in', async () => {
    const host = handAnsweredHost();
    const room = await roomWith({}, { ask: host.ask });
    const first = room.run('ask("x").then((answer) => { globalThis.order = "first got " + answer; return order; })');
    const second = room.run('order + ", then the second"');
    await answersLanded();
    host.answer(0, 'its answer');
    expect(await first).toEqual({ outcome: 'text', text: 'first got its answer' });
    expect(await second).toEqual({ outcome: 'text', text: 'first got its answer, then the second' });
  });

  it('each have their own time, counted from their own turn', async () => {
    const host = handAnsweredHost();
    const room = await roomWith({ timeMs: 200 }, { ask: host.ask });
    const first = room.run('ask("x")');
    const second = room.run('{ const until = Date.now() + 120; while (Date.now() < until) {} } "in its own time"');
    setTimeout(() => host.answer(0, "after most of the first one's time"), 120);
    expect(await first).toMatchObject({ outcome: 'text' });
    expect(await second).toEqual({ outcome: 'text', text: 'in its own time' });
  });

  it('find the room spent when the one before them stopped it', async () => {
    const room = await roomWith({ timeMs: 100 });
    const first = room.run('while (true) {}');
    const second = room.run('"never run"');
    expect(await first).toEqual({ outcome: 'stopped', reason: 'time' });
    expect(await second).toEqual(SPENT);
  });
});

describe('what a run brings to its turn', () => {
  it("is a time of its own, shorter than the room allows, and the run after it is held to the room's", async () => {
    const room = await roomWith({ timeMs: 2000 });
    const busyFor = (ms: number, text: string) =>
      `{ const until = Date.now() + ${ms}; while (Date.now() < until) {} } "${text}"`;
    expect(await room.run(busyFor(60, 'in its own time'), { timeMs: 500 })).toEqual({
      outcome: 'text',
      text: 'in its own time',
    });
    // Longer than the time the run before it brought: that time went with its run.
    expect(await room.run(busyFor(700, 'in the time of the room'))).toEqual({
      outcome: 'text',
      text: 'in the time of the room',
    });

    const started = performance.now();
    expect(await room.run('while (true) {}', { timeMs: 120 })).toEqual({ outcome: 'stopped', reason: 'time' });
    expect(performance.now() - started).toBeLessThan(1500);
  });

  it("is never a time past the room's own", async () => {
    const room = await roomWith({ timeMs: 120 });
    const started = performance.now();
    expect(await room.run('while (true) {}', { timeMs: 30_000 })).toEqual({ outcome: 'stopped', reason: 'time' });
    expect(performance.now() - started).toBeLessThan(1500);
  });

  it.each([0, -1, Number.NaN])('is a time of %s: the run is stopped without being run or told', async (timeMs) => {
    const room = await roomWith();
    let told = false;
    const outcome = await room.run('"never run"', {
      timeMs,
      begins() {
        told = true;
      },
    });
    expect(outcome).toEqual({ outcome: 'stopped', reason: 'time' });
    expect(told).toBe(false);
  });

  it('is told when its turn comes, not when it was handed in', async () => {
    const host = handAnsweredHost();
    const room = await roomWith({}, { ask: host.ask });
    const told: string[] = [];
    const first = room.run('ask("x")', { begins: () => told.push('first') });
    const second = room.run('"second"', { begins: () => told.push('second') });
    await answersLanded();
    expect(told).toEqual(['first']);

    host.answer(0, 'answered');
    await first;
    await second;
    expect(told).toEqual(['first', 'second']);
  });

  it('is told before its text runs', async () => {
    const seen: string[] = [];
    const room = await roomWith(
      {},
      {
        ask(text) {
          seen.push(text);
          return 'answered';
        },
      },
    );
    await room.run('ask("the text ran")', { begins: () => seen.push('the turn began') });
    expect(seen).toEqual(['the turn began', 'the text ran']);
  });

  it('is told nothing in a room that is spent', async () => {
    const room = await roomWith({ timeMs: 100 });
    const told: string[] = [];
    const first = room.run('while (true) {}', { begins: () => told.push('first') });
    const second = room.run('"never run"', { begins: () => told.push('second') });
    expect(await first).toEqual({ outcome: 'stopped', reason: 'time' });
    expect(await second).toEqual(SPENT);
    expect(told).toEqual(['first']);
  });

  it("that throws when told is a fault on the host's side: the text never runs, and the room is spent", async () => {
    const room = await roomWith();
    const outcome = await room.run('globalThis.ran = 1; "ran"', {
      begins() {
        throw new Error('the host could not begin it');
      },
    });
    expect(outcome).toEqual({ outcome: 'stopped', reason: 'fault', detail: 'Error: the host could not begin it' });
    expect(await room.run('"again"')).toEqual(SPENT);
  });
});
