// Written by the engine's build (`scripts/build-script-engine.mjs`) beside the loader it types.
import type { EmscriptenModuleLoaderOptions, QuickJSEmscriptenModule } from '@jitl/quickjs-ffi-types';

export interface EngineLoaderOptions extends EmscriptenModuleLoaderOptions {
  /** Takes a line the engine's C side writes to its standard output. */
  print?(line: string): void;
  /** Takes a line the engine's C side writes to its standard error. */
  printErr?(line: string): void;
}

declare function loadEngine(options?: EngineLoaderOptions): Promise<QuickJSEmscriptenModule>;
export default loadEngine;
