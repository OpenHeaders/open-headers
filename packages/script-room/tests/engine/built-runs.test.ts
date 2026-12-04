/**
 * The three things one build made — the WebAssembly file, its loader
 * and its function table — run a text together, driven by the binding's
 * engine-free core as a host will drive them: the file compiled once, a
 * fresh instance over a memory object the host hands in.
 */

import { readFileSync } from 'node:fs';
import { newQuickJSWASMModuleFromVariant, type QuickJSWASMModule } from 'quickjs-emscripten-core';
import { beforeAll, describe, expect, it } from 'vitest';
import loadEngine from '../../src/engine/built/engine.mjs';
import { EngineFunctionTable } from '../../src/engine/built/function-table';
import { ENGINE_START_BYTES } from '../../src/limits';

const WASM_PAGE = 65536;
const START_PAGES = ENGINE_START_BYTES / WASM_PAGE;
const MAX_PAGES = START_PAGES * 2;

let compiled: WebAssembly.Module;

async function freshEngine(): Promise<{ engine: QuickJSWASMModule; memory: WebAssembly.Memory }> {
  const memory = new WebAssembly.Memory({ initial: START_PAGES, maximum: MAX_PAGES });
  const loadOverMemory = () =>
    loadEngine({
      wasmMemory: memory,
      instantiateWasm: async (imports, onSuccess) => {
        const instance = await WebAssembly.instantiate(compiled, imports);
        onSuccess(instance);
        return instance.exports;
      },
      print: () => {},
      printErr: () => {},
    });
  const engine = await newQuickJSWASMModuleFromVariant({
    type: 'sync',
    importFFI: async () => EngineFunctionTable,
    importModuleLoader: async () => loadOverMemory,
  });
  return { engine, memory };
}

/** One text evaluated as a script in an engine of its own; its value, read out as plain data. */
function evaluated(engine: QuickJSWASMModule, text: string): unknown {
  const runtime = engine.newRuntime();
  const context = runtime.newContext();
  const value = context.unwrapResult(context.evalCode(text, 'text.js', { type: 'global' }));
  const plain: unknown = context.dump(value);
  value.dispose();
  context.dispose();
  runtime.dispose();
  return plain;
}

beforeAll(async () => {
  const bytes = readFileSync(new URL('../../src/engine/built/engine.wasm', import.meta.url));
  compiled = await WebAssembly.compile(new Uint8Array(bytes));
});

describe('the built engine runs', () => {
  it('evaluates a text and hands its value back', async () => {
    const { engine } = await freshEngine();
    expect(evaluated(engine, '[1, 2, 3].map((n) => n * 2).join(",")')).toBe('2,4,6');
  });

  it('calls a host function and runs the promise job that waited on it', async () => {
    const { engine } = await freshEngine();
    const runtime = engine.newRuntime();
    const context = runtime.newContext();
    const ask = context.newFunction('ask', (text) => context.newString(`host got ${context.getString(text)}`));
    context.setProp(context.global, 'ask', ask);
    ask.dispose();

    context
      .unwrapResult(context.evalCode('Promise.resolve(ask("text")).then((v) => { globalThis.out = v; });'))
      .dispose();
    expect(context.unwrapResult(runtime.executePendingJobs())).toBe(1);
    const out = context.getProp(context.global, 'out');
    expect(context.getString(out)).toBe('host got text');

    out.dispose();
    context.dispose();
    runtime.dispose();
  });

  it('stops a text that never ends when the host says so, past its catch and its finally', async () => {
    const { engine } = await freshEngine();
    const runtime = engine.newRuntime();
    let asked = 0;
    runtime.setInterruptHandler(() => {
      asked += 1;
      return asked > 3;
    });
    const context = runtime.newContext();
    const result = context.evalCode(
      'try { while (true) {} } catch { globalThis.caught = true; } finally { globalThis.ended = true; }',
    );

    expect(result.error).toBeDefined();
    if (result.error) {
      expect(context.dump(result.error)).toMatchObject({ name: 'InternalError', message: 'interrupted' });
      result.error.dispose();
    }
    runtime.removeInterruptHandler();
    const after = context.unwrapResult(context.evalCode('typeof caught + " " + typeof ended'));
    expect(context.getString(after)).toBe('undefined undefined');
    after.dispose();

    context.dispose();
    runtime.dispose();
  });

  it("cannot grow past the maximum of the host's memory object", async () => {
    const { engine, memory } = await freshEngine();
    const runtime = engine.newRuntime();
    const context = runtime.newContext();
    const result = context.evalCode('const hold = []; while (true) hold.push(new Array(100000).fill(1.5));');

    expect(result.error).toBeDefined();
    if (result.error) {
      expect(context.dump(result.error)).toMatchObject({ message: 'out of memory' });
      result.error.dispose();
    }
    expect(memory.buffer.byteLength).toBeLessThanOrEqual(MAX_PAGES * WASM_PAGE);

    context.dispose();
    runtime.dispose();
  });

  it("holds nothing of the engine's file-and-process library, and no name of its host", async () => {
    const { engine } = await freshEngine();
    const names = ['std', 'os', 'bjson', 'process', 'require', 'fetch', 'setTimeout', 'WebAssembly', 'console'];
    const held = evaluated(
      engine,
      `(${JSON.stringify(names)}).filter((name) => typeof globalThis[name] !== 'undefined').join(',')`,
    );
    expect(held).toBe('');
  });

  it('has a base64 of bytes of its own, to write and to read', async () => {
    const { engine } = await freshEngine();
    expect(evaluated(engine, 'typeof Uint8Array.prototype.toBase64 + " " + typeof Uint8Array.fromBase64')).toBe(
      'function function',
    );
    expect(evaluated(engine, 'new Uint8Array([0, 1, 2, 251]).toBase64()')).toBe('AAEC+w==');
    expect(evaluated(engine, 'Uint8Array.fromBase64("AAEC+w==").join()')).toBe('0,1,2,251');
  });

  it('has the four built-ins a text is written as UTF-8 bytes by, and they write them', async () => {
    const { engine } = await freshEngine();
    expect(
      evaluated(
        engine,
        '[String.prototype.toWellFormed, encodeURIComponent, unescape, btoa].map((held) => typeof held).join()',
      ),
    ).toBe('function,function,function,function');
    expect(evaluated(engine, 'btoa(unescape(encodeURIComponent("a\\u00e9\\u2713\\ud83d".toWellFormed())))')).toBe(
      Buffer.from('aé✓�', 'utf8').toString('base64'),
    );
  });

  it('reads no text as a module unless the host says it is one', async () => {
    const { engine } = await freshEngine();
    const runtime = engine.newRuntime();
    const context = runtime.newContext();
    const result = context.evalCode('export const a = 1;');

    expect(result.error).toBeDefined();
    if (result.error) {
      expect(context.dump(result.error)).toMatchObject({ name: 'SyntaxError' });
      result.error.dispose();
    }
    context.unwrapResult(context.evalCode('export const a = 1;', 'text.js', { type: 'module' })).dispose();

    context.dispose();
    runtime.dispose();
  });
});
