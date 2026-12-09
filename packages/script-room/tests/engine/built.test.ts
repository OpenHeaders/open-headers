/**
 * The built engine, held to what made it. No ordinary build compiles
 * the engine: these cases are what stops a committed file its record
 * does not name, a C side or a pinned input that moved with no rebuild,
 * and a file that reaches for more of its host than the room allows.
 */

import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import record from '../../src/engine/built/build-record.json';
import { ENGINE_WASM_BASE64 } from '../../src/engine/built/engine-bytes';
import { ENGINE_START_BYTES } from '../../src/limits';

const BUILT = new URL('../../src/engine/built/', import.meta.url);
const ENGINE_SOURCES = new URL('../../../../native/script-engine/', import.meta.url);

const RECORD_FILE = 'build-record.json';
const WASM_FILE = 'engine.wasm';
const LOADER_FILE = 'engine.mjs';
const TABLE_FILE = 'function-table.ts';
const WASM_PAGE = 65536;

function sha256(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function builtFile(name: string): Buffer {
  return readFileSync(new URL(name, BUILT));
}

async function compiledEngine(): Promise<WebAssembly.Module> {
  return WebAssembly.compile(new Uint8Array(builtFile(WASM_FILE)));
}

/** The functions the table calls, read from its source: one `cwrap('QTS_…'` a function. */
function tableFunctions(): string[] {
  return [
    ...builtFile(TABLE_FILE)
      .toString('utf8')
      .matchAll(/cwrap\('(QTS_\w+)'/g),
  ].map((match) => match[1] ?? '');
}

/** The functions the loader hands the host by name: one `._QTS_…=` a function. */
function loaderFunctions(): string[] {
  return [
    ...builtFile(LOADER_FILE)
      .toString('utf8')
      .matchAll(/\._(QTS_\w+)=/g),
  ].map((match) => match[1] ?? '');
}

describe('the built engine and its record', () => {
  it('holds every output at the hash its record names', () => {
    for (const [name, { sha256: recorded }] of Object.entries(record.outputs)) {
      expect(sha256(builtFile(name)), name).toBe(recorded);
    }
  });

  it('holds no file its record does not name', () => {
    const held = readdirSync(BUILT).filter((name) => name !== RECORD_FILE && name !== '.gitattributes');
    expect(held.sort()).toEqual(Object.keys(record.outputs).sort());
  });

  it('was built from the inputs that are pinned now', () => {
    const pinned: unknown = JSON.parse(readFileSync(new URL('inputs.json', ENGINE_SOURCES), 'utf8'));
    expect(record.inputs).toEqual(pinned);
  });

  it('was built from the C side as it stands now', () => {
    expect(sha256(readFileSync(new URL('c/interface.c', ENGINE_SOURCES)))).toBe(record.cSide.sha256);
  });

  it("holds the file's bytes once more as text, the same bytes", () => {
    expect(sha256(Buffer.from(ENGINE_WASM_BASE64, 'base64'))).toBe(record.outputs[WASM_FILE].sha256);
  });

  it('names its compiler by a digest and its engine by a hash', () => {
    expect(record.inputs.toolchain.digest).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(record.inputs.engine.sha256).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('the built engine and its function table', () => {
  // The compiler shortens the file's own export names; the loader is
  // where each keeps its name, so the loader is what the table is held to.
  it('calls the functions the loader names, each once, and no other', () => {
    const called = tableFunctions();
    expect(called.length).toBeGreaterThan(0);
    expect(new Set(called).size).toBe(called.length);
    expect([...called].sort()).toEqual(loaderFunctions().sort());
  });

  it('is given the allocator pair by the loader', () => {
    const loader = builtFile(LOADER_FILE).toString('utf8');
    expect(loader).toContain('._malloc=');
    expect(loader).toContain('._free=');
  });
});

describe('what the built engine asks of its host', () => {
  // Read from the loader at the build: the five calls of the C side (a
  // host function, the interrupt, a module's source, a module's name,
  // the freeing of a host reference) and thirteen of the C runtime's
  // (two aborts, exit, two clocks, the local time, the time zone, a
  // timer, the heap's growth, three stubs of output). A number that
  // moves is a build that reaches for something new: read the loader.
  const HOST_FUNCTIONS = 18;

  it('imports its memory, eighteen functions, and nothing else', async () => {
    const imports = WebAssembly.Module.imports(await compiledEngine());
    expect(imports.filter((entry) => entry.kind === 'memory')).toHaveLength(1);
    expect(imports.filter((entry) => entry.kind === 'function')).toHaveLength(HOST_FUNCTIONS);
    expect(imports).toHaveLength(HOST_FUNCTIONS + 1);
  });

  it('starts in the memory the limits name, and in no less', async () => {
    const engine = await compiledEngine();
    const over = (memory: WebAssembly.Memory): WebAssembly.Imports => {
      const imports: WebAssembly.Imports = {};
      for (const entry of WebAssembly.Module.imports(engine)) {
        const group = imports[entry.module] ?? {};
        group[entry.name] = entry.kind === 'memory' ? memory : () => 0;
        imports[entry.module] = group;
      }
      return imports;
    };
    const startPages = ENGINE_START_BYTES / WASM_PAGE;

    await expect(
      WebAssembly.instantiate(engine, over(new WebAssembly.Memory({ initial: startPages, maximum: startPages }))),
    ).resolves.toBeInstanceOf(WebAssembly.Instance);
    await expect(
      WebAssembly.instantiate(engine, over(new WebAssembly.Memory({ initial: startPages - 1, maximum: startPages }))),
    ).rejects.toBeInstanceOf(WebAssembly.LinkError);
  });

  it('exports functions and nothing else — no memory, table or global of its own', async () => {
    const kinds = new Set(WebAssembly.Module.exports(await compiledEngine()).map((entry) => entry.kind));
    expect([...kinds]).toEqual(['function']);
  });

  it('takes the five calls of the C side from the host by name', () => {
    const loader = builtFile(LOADER_FILE).toString('utf8');
    const asked = [...loader.matchAll(/\.callbacks\.(\w+)\(/g)].map((match) => match[1] ?? '');
    expect(asked.sort()).toEqual([
      'callFunction',
      'freeHostRef',
      'loadModuleSource',
      'normalizeModule',
      'shouldInterrupt',
    ]);
  });
});
