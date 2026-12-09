/**
 * A suite's entry built to one file a plain Node process runs — the
 * unit's sources name no file extension, so Node cannot run them as
 * they lie. Every package is bundled in; the file asks its host for
 * Node's own modules alone.
 */

import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const UNIT = fileURLToPath(new URL('../..', import.meta.url));

/** Builds `entry` (a path from the unit's folder) to `file` in `folder`, and answers where it lies. */
export async function buildEntry(entry: string, folder: string, file: string): Promise<string> {
  await build({
    configFile: false,
    root: UNIT,
    publicDir: false,
    logLevel: 'error',
    build: {
      ssr: true,
      target: 'node22',
      outDir: folder,
      emptyOutDir: false,
      minify: false,
      rollupOptions: {
        input: join(UNIT, entry),
        output: { entryFileNames: file, inlineDynamicImports: true },
      },
    },
    ssr: { noExternal: true },
  });
  return join(folder, file);
}
