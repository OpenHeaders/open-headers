/**
 * The rules engine as one file for Node — how the unit's engine
 * (`src/engine/rules-engine.ts` and every package behind it) becomes the
 * file a host with no page loads: the command line, a server. The rule
 * of that bundling lives here and nowhere else: the writer
 * (`./write-node-engine.mjs`) writes what it gives, and the unit's suite
 * runs what it gives.
 *
 * It is a file of its own because a host's bundler cannot be left to
 * take the engine from its packages: one of them hands `require` to a
 * factory as a parameter, which a bundler that takes that entry does
 * not follow, and the host then builds without a word and does not load
 * the engine.
 *
 * Every package is taken as a browser's bundler takes it, which is how
 * the extension's room already holds the engine. The file then carries
 * no network client, and the one thing it asks its host for is the
 * disk, for a file reader the closed reader (`src/engine/reader.ts`)
 * never calls.
 *
 * The bundler's own notes are not shown: what says the file is whole is
 * the suite's run of it, where no package is installed.
 */

import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const UNIT = fileURLToPath(new URL('..', import.meta.url));
const ENGINE_ENTRY = fileURLToPath(new URL('../src/engine/rules-engine.ts', import.meta.url));

/** The file's name in the folder it is built into: a module wherever it lies. */
export const NODE_ENGINE_FILE = 'rules-engine.mjs';

/** Where the writer puts the file. */
export const NODE_ENGINE_FOLDER = fileURLToPath(new URL('../dist/node-engine/', import.meta.url));

/**
 * The engine's sources as they stand now, built to the one file in
 * `folder`, which is emptied first. Answers the modules the file asks
 * its host for.
 */
export async function buildNodeEngine(folder) {
  const built = await build({
    configFile: false,
    root: UNIT,
    publicDir: false,
    logLevel: 'error',
    build: {
      ssr: true,
      target: 'node22',
      outDir: folder,
      emptyOutDir: true,
      minify: 'esbuild',
      rollupOptions: {
        input: ENGINE_ENTRY,
        output: { entryFileNames: NODE_ENGINE_FILE, inlineDynamicImports: true },
      },
    },
    ssr: { noExternal: true, target: 'webworker' },
  });
  const files = (Array.isArray(built) ? built : [built]).flatMap((one) => ('output' in one ? one.output : []));
  const [file] = files;
  if (files.length !== 1 || file === undefined || file.type !== 'chunk') {
    throw new Error('the build of the rules engine is not one file');
  }
  return [...file.imports, ...file.dynamicImports];
}
