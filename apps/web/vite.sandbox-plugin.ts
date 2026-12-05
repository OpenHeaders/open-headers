/**
 * Script-sandbox document plugin — the frame the served tab's script
 * rooms live in, as a virtual module. The frame cannot be an ordinary
 * Vite HTML entry: it runs inside an opaque-origin sandboxed iframe
 * where a module script is fetched with CORS and nothing else may load
 * at all. And it cannot be a served page either: a browser routes no
 * opaque-origin frame's navigation through the service worker, so a
 * served page is unreachable from an offline tab. So the plugin bundles
 * the frame's entry (`src/sandbox/sandbox.ts`) in a pass of its own
 * into ONE classic script — the rooms' worker riding in it as a text,
 * by the room unit's own build modules, and their wall held over it —
 * and answers `virtual:openheaders-script-sandbox` with core's
 * self-contained document (the script inline, the policy as a meta tag)
 * as a string; the tab mounts it as the iframe's `srcdoc`. Dev and
 * build share the one `load`, so a dev tab runs scripts too.
 *
 * The document is large (the engine is in it), so the tab asks for the
 * module by a dynamic import at its first script: it is a chunk of its
 * own, precached with every other.
 *
 * The frame is an inline document, so the tab's own page policy holds it
 * too, and names its script by a hash only this plugin can know. A build
 * therefore writes the page's policy as well, as one file at the
 * bundle's root that a server sends with every file of the bundle
 * (core's `page-policy`). A dev session writes none and has no policy.
 */

import { createHash } from 'node:crypto';
import * as path from 'node:path';
import { type BuildOptions, type Plugin, build as viteBuild } from 'vite';
// Relative paths on purpose: Vite bundles the config's relative imports
// itself, while a bare workspace specifier would be left to plain Node,
// which cannot load a package's TypeScript source. The room unit's
// build modules are no export of its package either.
import { SERVED_PAGE_POLICY_FILE, servedPagePolicy } from '../../packages/core/src/scripts/page-policy';
import { scriptSandboxDocument, scriptSandboxInlineScript } from '../../packages/core/src/scripts/sandbox-document';
import { scriptRoomWallPlugin } from '../../packages/script-room/build/room-wall-plugin';
import { roomWorkerTextPlugin } from '../../packages/script-room/build/room-worker-text';

export const SCRIPT_SANDBOX_MODULE_ID = 'virtual:openheaders-script-sandbox';
const RESOLVED_ID = `\0${SCRIPT_SANDBOX_MODULE_ID}`;

/** The frame's own script, from the app's folder: the one script that carries the rooms' worker. */
export const SANDBOX_ENTRY = 'src/sandbox/sandbox.ts';

/** Bundles the frame's entry into one script, or fails: one file, and nothing beside it. */
async function bundleFrameScript(root: string, minify: BuildOptions['minify']): Promise<string> {
  const entry = path.resolve(root, SANDBOX_ENTRY);
  const built = await viteBuild({
    configFile: false,
    root,
    publicDir: false,
    logLevel: 'warn',
    plugins: [roomWorkerTextPlugin({ root, minify }), scriptRoomWallPlugin(entry)],
    build: {
      write: false,
      target: 'es2022',
      minify,
      sourcemap: false,
      modulePreload: false,
      rollupOptions: {
        input: entry,
        output: { format: 'iife', inlineDynamicImports: true },
      },
    },
  });
  const files = (Array.isArray(built) ? built : [built]).flatMap((one) => ('output' in one ? one.output : []));
  const [frame, ...others] = files;
  if (frame === undefined || others.length > 0 || frame.type !== 'chunk') {
    throw new Error(
      `The script sandbox frame is one self-contained script; its build wrote ${files.map((file) => file.fileName).join(', ') || 'nothing'}.`,
    );
  }
  return frame.code;
}

export interface SandboxDocumentPluginOptions {
  /** The origins other than its own that the tab's page reads from: the page policy's to name. */
  readonly pageReadsFrom: readonly string[];
}

export function sandboxDocumentPlugin(options: SandboxDocumentPluginOptions): Plugin {
  let root = '';
  let minify: BuildOptions['minify'] = false;
  let frameScript: string | undefined;
  return {
    name: 'openheaders:sandbox-document',
    configResolved(config) {
      root = config.root;
      minify = config.build.minify;
    },
    resolveId(id) {
      return id === SCRIPT_SANDBOX_MODULE_ID ? RESOLVED_ID : null;
    },
    async load(id) {
      if (id !== RESOLVED_ID) return null;
      frameScript = await bundleFrameScript(root, minify);
      return `export default ${JSON.stringify(scriptSandboxDocument(frameScript))};`;
    },
    generateBundle() {
      if (frameScript === undefined) {
        throw new Error("The page policy names the script rooms' frame by its script; this build bundled none.");
      }
      const frameScriptSha256 = createHash('sha256')
        .update(scriptSandboxInlineScript(frameScript), 'utf8')
        .digest('base64');
      this.emitFile({
        type: 'asset',
        fileName: SERVED_PAGE_POLICY_FILE,
        source: servedPagePolicy({ frameScriptSha256, readsFrom: options.pageReadsFrom }),
      });
    },
  };
}
