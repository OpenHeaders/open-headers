/**
 * The script rooms' worker as one text — the pass a browser host's
 * build runs, and the module of that build it is handed in as
 * (`./room-walls`).
 *
 * In a browser a script runs in an engine on a worker inside a
 * sandboxed frame, and that frame's origin is opaque: no file of the
 * app can be a worker's address there. So the worker — the unit's entry
 * with the engine, the runner and the library behind it — is bundled
 * here, in a pass of its own, into one self-contained script, and
 * handed to the frame's script as the text of a module of the host's
 * build. The frame starts its workers from a blob of it; nothing is
 * fetched and nothing is written beside the frame's own script.
 *
 * The rule of that bundling lives here and nowhere else: each browser
 * host's build config imports this module by its path and says only
 * where the app is and how its files are made small.
 */

import * as path from 'node:path';
import { type BuildOptions, type Plugin, build as viteBuild } from 'vite';
import { ROOM_WORKER_ENTRY, ROOM_WORKER_TEXT } from './room-walls';

/** What a host's build says of itself to the pass. */
export interface RoomWorkerBuild {
  /** The app's folder: the unit's worker entry is found from it. */
  root: string;
  /** How the text is made small, as the app's own files are. */
  minify: BuildOptions['minify'];
  /** That minifier's options, where the app has any. */
  terserOptions?: BuildOptions['terserOptions'];
}

export interface RoomWorkerText {
  /** The worker's whole script. */
  text: string;
  /** The files it was built from: a watching build builds it again after a save of one. */
  sources: string[];
}

// The text is a classic worker's script, which has no `import.meta`
// and no document: where a module of it asks for its own address (the
// engine's loader does, as it loads), that is the worker's own.
const workerScriptAddress: Plugin = {
  name: 'room-worker-script-address',
  enforce: 'pre',
  resolveImportMeta: (property) => (property === 'url' ? 'self.location.href' : null),
};

/** Bundles the rooms' worker into one script, or fails: one file, and nothing beside it. */
export async function buildRoomWorkerText(host: RoomWorkerBuild): Promise<RoomWorkerText> {
  const built = await viteBuild({
    configFile: false,
    root: host.root,
    publicDir: false,
    logLevel: 'warn',
    plugins: [workerScriptAddress],
    build: {
      write: false,
      // A worker's script and no page: the page pipeline would write
      // the file the engine's loader names beside it, which nothing
      // reads (the engine's bytes are in the text).
      ssr: true,
      target: 'es2022',
      minify: host.minify,
      ...(host.terserOptions !== undefined && { terserOptions: host.terserOptions }),
      sourcemap: false,
      rollupOptions: {
        input: ROOM_WORKER_ENTRY,
        output: { format: 'iife', inlineDynamicImports: true },
      },
    },
    ssr: {
      target: 'webworker',
      noExternal: true,
    },
    define: {
      globalThis: 'globalThis',
    },
  });
  const files = (Array.isArray(built) ? built : [built]).flatMap((one) => ('output' in one ? one.output : []));
  const [worker, ...others] = files;
  if (worker === undefined || others.length > 0 || worker.type !== 'chunk') {
    throw new Error(
      `The script rooms' worker is one self-contained script; its build wrote ${files.map((file) => file.fileName).join(', ') || 'nothing'}.`,
    );
  }
  return { text: worker.code, sources: worker.moduleIds.filter((moduleId) => path.isAbsolute(moduleId)) };
}

/**
 * The worker's text as a module of the host's build. The pass runs when
 * the frame's script asks for the text, so only in a build that has
 * such a frame.
 */
export function roomWorkerTextPlugin(host: RoomWorkerBuild): Plugin {
  const resolvedId = `\0${ROOM_WORKER_TEXT}`;
  return {
    name: 'room-worker-text',
    resolveId(id) {
      return id === ROOM_WORKER_TEXT ? resolvedId : undefined;
    },
    async load(id) {
      if (id !== resolvedId) return undefined;
      const worker = await buildRoomWorkerText(host);
      for (const source of worker.sources) this.addWatchFile(source);
      return `export default ${JSON.stringify(worker.text)};`;
    },
  };
}
