/**
 * The built file as an engine: compiled from its bytes held as text,
 * one instance over the memory object the caller hands in, a failed
 * instantiate that ends the load, no line of the engine's on the
 * host's console, and an end its caller can bring about whatever runs
 * inside.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { newEngine } from '../../src/engine/artifact';
import { EngineEnded } from '../../src/engine/engine-gate';
import { ENGINE_START_BYTES } from '../../src/limits';
import { NEVER_ENDS } from '../hosts';

const WASM_PAGE = 65536;
const START_PAGES = ENGINE_START_BYTES / WASM_PAGE;

function memoryOf(initialPages: number, maximumPages: number): WebAssembly.Memory {
  return new WebAssembly.Memory({ initial: initialPages, maximum: maximumPages });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the engine made from the built file', () => {
  it('runs a text in the memory object it was handed', async () => {
    const memory = memoryOf(START_PAGES, START_PAGES * 2);
    const engine = await newEngine(memory, NEVER_ENDS);
    const context = engine.newContext();

    const value = context.unwrapResult(
      context.evalCode('"a text of " + [1, 2, 3].length', 'text.js', { type: 'global' }),
    );
    expect(context.getString(value)).toBe('a text of 3');
    // The engine's heap is the caller's object: what the engine wrote is in it.
    expect(new Uint8Array(memory.buffer).some((byte) => byte !== 0)).toBe(true);

    value.dispose();
    context.dispose();
  });

  it('makes each engine apart from every other', async () => {
    const first = (await newEngine(memoryOf(START_PAGES, START_PAGES), NEVER_ENDS)).newContext();
    const second = (await newEngine(memoryOf(START_PAGES, START_PAGES), NEVER_ENDS)).newContext();

    first.unwrapResult(first.evalCode('globalThis.left = "by the first"', 'text.js', { type: 'global' })).dispose();
    const seen = second.unwrapResult(second.evalCode('typeof left', 'text.js', { type: 'global' }));
    expect(second.getString(seen)).toBe('undefined');

    seen.dispose();
    first.dispose();
    second.dispose();
  });

  it('ends the load when the file cannot be instantiated, where the loader alone would never settle', async () => {
    const tooSmall = memoryOf(START_PAGES - 1, START_PAGES - 1);
    await expect(newEngine(tooSmall, NEVER_ENDS)).rejects.toBeInstanceOf(WebAssembly.LinkError);
  });

  it("writes no line of the engine's on the host's console, even when the engine aborts", async () => {
    const lines = [vi.spyOn(console, 'log'), vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')];
    const engine = await newEngine(memoryOf(START_PAGES, START_PAGES), NEVER_ENDS);
    const context = engine.newContext();
    // A value never freed is what the engine's own check aborts on when its runtime goes.
    context.newObject();

    expect(() => context.dispose()).toThrow(WebAssembly.RuntimeError);
    for (const line of lines) expect(line).not.toHaveBeenCalled();
  });

  it('ends where it next calls out once its caller says it must, whatever the text catches, and is entered no more', async () => {
    let until = Number.POSITIVE_INFINITY;
    const engine = await newEngine(memoryOf(START_PAGES, START_PAGES), () => performance.now() >= until);
    const runtime = engine.newRuntime();
    // An engine that is asked nothing calls nothing out: this has it ask its host every so many steps.
    runtime.setInterruptHandler(() => false);
    const context = runtime.newContext();

    until = performance.now() + 50;
    const started = performance.now();
    expect(() =>
      context.evalCode('for (;;) { try { for (;;) {} } catch {} finally { continue; } }', 'text.js', {
        type: 'global',
      }),
    ).toThrow(EngineEnded);
    expect(performance.now() - started).toBeLessThan(1500);

    until = Number.POSITIVE_INFINITY;
    expect(() => context.evalCode('"again"', 'text.js', { type: 'global' })).toThrow(EngineEnded);
  });
});
