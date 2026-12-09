/**
 * Scripts that reach for what is not theirs: the run after them, the
 * host they run on, and the room's own reading of what they hand back.
 * What a script changes is in its own engine and gone with it.
 */

import { describe, expect, it } from 'vitest';
import { expectNextRunClean, hostileRoom, ran } from './rooms';

describe('what a script leaves behind', () => {
  it('is in no later room and not on the host: a global, a polluted prototype, replaced methods', async () => {
    const outcome = await ran(`
      globalThis.leftBehind = () => "still here";
      Object.prototype.polluted = true;
      Array.prototype.map = () => { throw new Error("replaced"); };
      JSON.stringify = () => "replaced";
      String.prototype.slice = () => "replaced";
      "left";
    `);
    expect(outcome).toEqual({ outcome: 'text', text: 'left' });
    await expectNextRunClean();
    expect(Reflect.has({}, 'polluted')).toBe(false);
    expect([1, 2].map((n) => n * 2)).toEqual([2, 4]);
    expect(JSON.stringify({ a: 1 })).toBe('{"a":1}');
  });

  it('has no timer and no listener to leave: the engine holds none', async () => {
    const names = ['setTimeout', 'setInterval', 'setImmediate', 'addEventListener', 'onmessage', 'postMessage'];
    expect(await ran(`${JSON.stringify(names)}.filter((name) => name in globalThis).join()`)).toEqual({
      outcome: 'text',
      text: '',
    });
  });

  it('runs in its own run or never: a job queued at the end is run before the room answers', async () => {
    const room = await hostileRoom();
    expect(await room.run('queueMicrotask(() => { globalThis.ranLate = true; }); "answered"')).toEqual({
      outcome: 'text',
      text: 'answered',
    });
    expect(await room.run('String(globalThis.ranLate)')).toEqual({ outcome: 'text', text: 'true' });
  });
});

describe("what a script cannot change of the room's reading", () => {
  it('a replaced promise machinery: where a promise settled is asked of the engine', async () => {
    const outcome = await ran(`
      const settled = Promise.resolve("still read");
      Promise.prototype.then = () => { throw new Error("replaced"); };
      Promise.resolve = () => { throw new Error("replaced"); };
      settled;
    `);
    expect(outcome).toEqual({ outcome: 'text', text: 'still read' });
  });

  it('a thenable that is no promise is not called', async () => {
    const room = await hostileRoom();
    expect(await room.run('({ then(resolve) { globalThis.called = true; resolve("x"); } })')).toEqual({
      outcome: 'no-text',
    });
    expect(await room.run('typeof called')).toEqual({ outcome: 'text', text: 'undefined' });
  });
});

describe('what a script reaches for on its host', () => {
  it('finds no name of the host, by any road to the global object', async () => {
    const names = [
      'process',
      'require',
      'module',
      'fetch',
      'XMLHttpRequest',
      'WebSocket',
      'WebAssembly',
      'console',
      'Deno',
    ];
    const roads = [
      'globalThis',
      'new Function("return this")()',
      '(function () {}).constructor("return this")()',
      '(0, eval)("this")',
    ];
    for (const road of roads) {
      const text = `const g = ${road}; String(g === globalThis) + ":" + ${JSON.stringify(names)}.filter((name) => name in g).join()`;
      expect(await ran(text), road).toEqual({ outcome: 'text', text: 'true:' });
    }
  });

  it('cannot import: a text is never a module, and nothing answers an import that is asked for', async () => {
    expect(await ran('import fs from "node:fs"; "in"')).toMatchObject({ outcome: 'threw', name: 'SyntaxError' });
    expect(await ran('export const a = 1;')).toMatchObject({ outcome: 'threw', name: 'SyntaxError' });
    expect(await ran('import("node:fs").then(() => "loaded", (error) => "refused: " + error.name)')).toMatchObject({
      outcome: 'text',
      text: expect.stringMatching(/^refused: /),
    });
  });

  it("sees no path of the host in a trace: a text's name is the room's own", async () => {
    const outcome = await ran('new Error("x").stack');
    expect(outcome).toMatchObject({ outcome: 'text' });
    if (outcome.outcome === 'text') {
      expect(outcome.text).toContain('script');
      expect(outcome.text).not.toMatch(/file:|node_modules|\/Users\/|[A-Z]:\\/);
    }
  });
});
