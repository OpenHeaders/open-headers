/**
 * The rooms' thread — ONE self-contained bundle of the room unit's own
 * entry (`@openheaders/script-room/node/room-thread-entry`): the
 * engine's bytes, the runner's text, the library's texts and the unit's
 * run modules, and nothing of the server. A script's room is started on
 * a worker thread from it (`src/script-sandbox/install.ts`).
 *
 * It is written in the form each distribution starts a thread from
 * (`src/script-sandbox/room-thread-entry.ts`):
 *
 *   • the Node build: a module file, `dist/room-thread.js`, beside the
 *     server's entries;
 *   • the single-file build (`--mode sea`): the text of a CommonJS
 *     script, `dist-sea/room-thread.cjs`, which the pack embeds in the
 *     binary. A thread started from a text runs it as a script of that
 *     kind. It is written after the bundle's own pass, which empties
 *     the folder.
 *
 * Deliberately a separate pass from the server's builds: the engine is
 * on a room's thread and nowhere on the server's own, so none of it may
 * land in a chunk the server's entries load, and the thread loads no
 * chunk of theirs. The bundle imports `node:worker_threads` and nothing
 * else.
 */

import { defineConfig } from 'vite';
import { ROOM_THREAD_FILE, ROOM_THREAD_TEXT } from './src/script-sandbox/room-thread-entry';

/** The mode that writes the single-file build's form. */
const SINGLE_FILE_MODE = 'sea';

export default defineConfig(({ mode }) => {
  const singleFile = mode === SINGLE_FILE_MODE;
  return {
    build: {
      target: 'node22',
      ssr: true,
      outDir: singleFile ? 'dist-sea' : 'dist',
      emptyOutDir: false,
      minify: 'esbuild',
      rollupOptions: {
        input: '@openheaders/script-room/node/room-thread-entry',
        output: {
          ...(singleFile ? { format: 'cjs' as const } : {}),
          entryFileNames: singleFile ? ROOM_THREAD_TEXT : ROOM_THREAD_FILE,
          inlineDynamicImports: true,
        },
      },
    },
    ssr: {
      noExternal: true,
    },
  };
});
