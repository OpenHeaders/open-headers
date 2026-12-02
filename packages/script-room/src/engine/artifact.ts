/**
 * The engine's built file — the one place it is named. What this repo's
 * build made (`./built/`: the WebAssembly file's bytes as text, its
 * loader, its function table) becomes an engine here and nowhere else.
 *
 * The bytes are decoded and compiled once for the life of the host that
 * loaded this module; an engine is then one instance of that compiled
 * file over a memory object the caller hands in, so the caller holds
 * the memory and its maximum. Nothing is fetched and nothing is read
 * from a disk: every host takes the bytes by importing them.
 *
 * Two things the loader would do by itself are stopped here. A file
 * that fails to instantiate ends the load (the loader waits on its
 * success callback alone and would never settle), and a line the
 * engine's C side writes is dropped (the loader would print it on the
 * host's console).
 */

import { newQuickJSWASMModuleFromVariant, type QuickJSWASMModule } from 'quickjs-emscripten-core';
import loadEngine from './built/engine.mjs';
import { ENGINE_WASM_BASE64 } from './built/engine-bytes';
import { EngineFunctionTable } from './built/function-table';

function bytesOf(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

let compiling: Promise<WebAssembly.Module> | undefined;

/** The built file, compiled once. A compile that failed is not kept: the next engine asks again. */
function compiledEngine(): Promise<WebAssembly.Module> {
  compiling ??= WebAssembly.compile(bytesOf(ENGINE_WASM_BASE64)).catch((error: unknown) => {
    compiling = undefined;
    throw error;
  });
  return compiling;
}

function dropLine(): void {}

/** A fresh engine: one instance of the compiled file over `memory`, sharing nothing with any other. */
export async function newEngine(memory: WebAssembly.Memory): Promise<QuickJSWASMModule> {
  const compiled = await compiledEngine();
  return new Promise<QuickJSWASMModule>((resolve, reject) => {
    const loadOverMemory = () =>
      loadEngine({
        wasmMemory: memory,
        instantiateWasm: (imports, onSuccess) => {
          const exports = WebAssembly.instantiate(compiled, imports).then((instance) => {
            onSuccess(instance);
            return instance.exports;
          });
          // The loader drops this promise: a failure ends the load from here.
          exports.catch(reject);
          return exports;
        },
        print: dropLine,
        printErr: dropLine,
      });
    newQuickJSWASMModuleFromVariant({
      type: 'sync',
      importFFI: async () => EngineFunctionTable,
      importModuleLoader: async () => loadOverMemory,
    }).then(resolve, reject);
  });
}
