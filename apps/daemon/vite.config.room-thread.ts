/**
 * The rooms' thread — one SELF-CONTAINED module (`dist/room-thread.js`)
 * beside the server's entries, bundled from the room unit's own entry
 * (`@openheaders/script-room/node/room-thread-entry`): the engine's
 * bytes, the runner's text, the library's texts and the unit's run
 * modules, and nothing of the server. A script's room is started on a
 * worker thread from this file (`src/script-sandbox/install.ts`).
 *
 * Deliberately a separate pass from the main build: the engine is on a
 * room's thread and nowhere on the server's own, so none of it may land
 * in a chunk the server's entries load, and the thread loads no chunk
 * of theirs. The file imports `node:worker_threads` and nothing else.
 */

import { defineConfig } from 'vite';
import { ROOM_THREAD_FILE } from './src/script-sandbox/room-thread-file';

export default defineConfig({
  build: {
    target: 'node22',
    ssr: true,
    outDir: 'dist',
    emptyOutDir: false,
    minify: 'esbuild',
    rollupOptions: {
      input: '@openheaders/script-room/node/room-thread-entry',
      output: {
        entryFileNames: ROOM_THREAD_FILE,
        inlineDynamicImports: true,
      },
    },
  },
  ssr: {
    noExternal: true,
  },
});
