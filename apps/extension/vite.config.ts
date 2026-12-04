import { execSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { FIREFOX_BETA_EXTENSION_ID } from '@openheaders/core/protocol/constants';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin, build as viteBuild } from 'vite';
import {
  type RoomSources,
  roomSourceFile,
  roomSourcesStand,
  type SourceStamp,
} from './src/bundling/rules-room-sources';
import { belongsInRulesRoom, holdsRulesEngine } from './src/bundling/rules-room-walls';
import {
  isOnRoomThreadAlone,
  isRoomWorkerText,
  ROOM_WORKER_ENTRY,
  ROOM_WORKER_TEXT,
} from './src/bundling/script-room-walls';
import { manifestNamesScriptSandbox, SCRIPT_SANDBOX_PAGE } from './src/offscreen/script-sandbox-page';
import { manifestNamesRulesRoom, RULES_ROOM_PAGE } from './src/spec-rules/rules-room-page';

const browser = process.env.BROWSER || 'chrome';
/** This browser's manifest as it is written, before the build stamps its version. */
const browserManifest: unknown = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, `manifests/${browser}/manifest.json`), 'utf8'),
);
const isDev = process.argv.includes('--watch');
// Two production channels: store packages stay review-permissive
// (class/function names kept for store review), while the GitHub
// release channel ships fully mangled builds.
const isReleaseChannel = process.env.OH_EXT_CHANNEL === 'release';
const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'package.json'), 'utf8')) as { version: string };

// CalVer / semver string from package.json, possibly with `-beta.N` suffix.
const pkgVersion = pkg.version;
// Numeric-only form for Chrome's manifest.version (no `-beta.N`).
// Replaces `X.Y.Z-beta.N` → `X.Y.Z.N`; leaves already-numeric versions alone.
const manifestNumericVersion = pkgVersion.replace(/^(\d+\.\d+\.\d+)-beta\.(\d+)$/, '$1.$2');
const isBeta = /-beta\.\d+$/.test(pkgVersion);
const channel = isBeta ? 'beta' : 'stable';

// Build metadata captured once at config-load time so every plugin sees
// the same values. Reading git is best-effort — dev clones without git
// (rare) get '-dev' placeholders instead of crashing the build.
function git(cmd: string, fallback: string): string {
  try {
    return execSync(`git ${cmd}`, { cwd: __dirname, encoding: 'utf8' }).trim();
  } catch {
    return fallback;
  }
}
const buildInfo = {
  version: pkgVersion,
  commit: git('rev-parse --short=7 HEAD', '0000000'),
  build: Number.parseInt(git('rev-list --count HEAD', '0'), 10) || 0,
  date: new Date().toISOString(),
  channel,
};

// One set of minifier options for every file the build writes, the
// rules' room included; none in dev.
const productionTerserOptions: Record<string, unknown> | undefined = isDev
  ? undefined
  : {
      compress: {
        // Release: extra pass flattens harder, debug-level console
        // calls compile out (warn/error stay for user bug reports).
        passes: isReleaseChannel ? 2 : 1,
        drop_console: false,
        drop_debugger: isReleaseChannel,
        ...(isReleaseChannel && { pure_funcs: ['console.log', 'console.debug', 'console.info'] }),
      },
      mangle: isReleaseChannel
        ? true
        : {
            keep_classnames: true,
            keep_fnames: true,
          },
      format: {
        beautify: false,
        comments: false,
      },
    };

/**
 * Firefox-only: keep the ~8 MB `ts.worker` (the bundled TS compiler +
 * lib.*.d.ts) out of the build — Firefox add-on validation rejects any
 * single file over 5 MB. Two swaps are needed because the worker enters
 * the graph from two directions:
 *
 *   1. `./ts-language-service` — our explicit TS service setup + worker
 *      import. Swapped to a no-op stub.
 *   2. Monaco's `language/typescript/monaco.contribution` — side-effect
 *      imported by Monaco's full `editor.main` entry; its `tsMode` does
 *      `new Worker(new URL('./ts.worker', …))`, which Vite bundles on its
 *      own. Swapped to an empty stub so the TS service never registers.
 *
 * Firefox keeps JS/TS syntax highlighting (the `basic-languages`
 * tokenizers); only the worker-backed language service is dropped.
 * Chrome/Edge/Safari are untouched and keep full type-aware completions.
 *
 * Done as a `resolveId` swap rather than `resolve.alias` because alias
 * does not reliably match the relative `./ts-language-service` specifier
 * across the workspace package boundary.
 */
function firefoxTsServiceStubPlugin(): Plugin {
  const serviceStub = path.resolve(
    __dirname,
    '../../packages/ui/src/workbench/components/monaco/ts-language-service.firefox.ts',
  );
  const contributionStub = path.resolve(
    __dirname,
    '../../packages/ui/src/workbench/components/monaco/monaco-ts-contribution.firefox.ts',
  );
  return {
    name: 'firefox-ts-service-stub',
    enforce: 'pre',
    resolveId(source) {
      if (source === './ts-language-service') return serviceStub;
      if (source.includes('language/typescript/monaco.contribution')) return contributionStub;
      return null;
    },
  };
}

/**
 * `decode-named-character-reference` (a micromark dependency of
 * react-markdown) resolves to `index.dom.js` under the `browser` export
 * condition, which does `document.createElement('i')` at module scope.
 * Rollup hoists it into the shared vendor chunk that the background
 * service worker imports, and `document` doesn't exist there — the SW
 * dies at evaluation. Swap in the package's `index.js` (a pure
 * character-map lookup, same API) so the module is safe in any context.
 */
function domFreeEntityDecodePlugin(): Plugin {
  return {
    name: 'dom-free-entity-decode',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      if (source !== 'decode-named-character-reference') return null;
      const resolved = await this.resolve(source, importer, { skipSelf: true, ...options });
      if (!resolved) return null;
      return resolved.id.replace(/index\.dom\.js$/, 'index.js');
    },
  };
}

/**
 * Release-channel build-time twin of the strip-testid jsx-runtime shim:
 * removes `'data-testid'` object properties from module code, so the
 * selector strings never reach the bundle text at all (the runtime shim
 * still covers ids arriving through computed spreads). AST-based — a
 * property is removed only when its key is exactly the literal
 * `data-testid`, wherever the object appears.
 */
function stripTestIdPropsPlugin(): Plugin {
  interface AstNode {
    type: string;
    start: number;
    end: number;
    [key: string]: unknown;
  }
  const isNode = (value: unknown): value is AstNode =>
    typeof value === 'object' && value !== null && typeof (value as AstNode).type === 'string';
  const walk = (node: unknown, visit: (n: AstNode) => void): void => {
    if (Array.isArray(node)) {
      for (const child of node) walk(child, visit);
      return;
    }
    if (!isNode(node)) return;
    visit(node);
    for (const key of Object.keys(node)) {
      if (key !== 'loc') walk(node[key], visit);
    }
  };
  return {
    name: 'strip-testid-props',
    enforce: 'post',
    transform(code, id) {
      if ((id.includes('node_modules') && !id.includes('@openheaders')) || !code.includes('data-testid')) return null;
      const ranges: Array<[number, number]> = [];
      walk(this.parse(code), (node) => {
        // Object LITERALS only — a `'data-testid'` key in a destructuring
        // pattern is a read/exclusion (the runtime shim's own), not an
        // attribute definition.
        if (node.type !== 'ObjectExpression' || !Array.isArray(node.properties)) return;
        for (const property of node.properties) {
          if (!isNode(property) || property.type !== 'Property') continue;
          const key = property.key;
          if (isNode(key) && key.type === 'Literal' && (key as { value?: unknown }).value === 'data-testid') {
            ranges.push([property.start, property.end]);
          }
        }
      });
      if (ranges.length === 0) return null;
      let out = code;
      for (const [start, end] of ranges.sort((a, b) => b[0] - a[0])) {
        // Take the following comma (or the preceding one for a last
        // property) so the object literal stays valid.
        let sliceEnd = end;
        let sliceStart = start;
        while (sliceEnd < out.length && /\s/.test(out[sliceEnd])) sliceEnd++;
        if (out[sliceEnd] === ',') {
          sliceEnd++;
        } else {
          let before = start - 1;
          while (before >= 0 && /\s/.test(out[before])) before--;
          if (out[before] === ',') sliceStart = before;
        }
        out = out.slice(0, sliceStart) + out.slice(sliceEnd);
      }
      return { code: out, map: null };
    },
  };
}

/**
 * Vite plugin to ensure Chrome Web Store compliance.
 * Replaces webpack's Function constructor usage and removes source map references.
 */
function chromeSafePlugin() {
  return {
    name: 'chrome-safe-plugin',
    generateBundle(_options: unknown, bundle: Record<string, { type: string; code?: string }>) {
      for (const [, chunk] of Object.entries(bundle)) {
        if (chunk.type === 'chunk' && chunk.code) {
          chunk.code = chunk.code
            .replace(
              /return this \|\| new Function\('return this'\)\(\)/g,
              'return this || globalThis || self || window',
            )
            .replace(/\/\/# sourceMappingURL=.+$/gm, '');
        }
      }
    },
  };
}

/**
 * Bundles the running version's canonical changelog entry
 * (`changelog/extension/<year>/<version>.md`, the changelog plan §4.3) as
 * the `virtual:whats-new` module: frontmatter stripped, relative asset
 * refs rewritten to `whats-new-assets/…` with the files emitted at the
 * dist root — never fetched at runtime. Betas amend the base version's
 * living entry file, so the `-beta.N` suffix is stripped before
 * resolving. A version without an entry resolves to the empty string
 * (entry-existence law: bumps from shared-internals rebuilds ship no
 * notes) and the What's New affordances stay hidden.
 */
function whatsNewEntryPlugin(): Plugin {
  const entryVersion = pkgVersion.replace(/-beta\.\d+$/, '');
  const entryDir = path.resolve(__dirname, '../../changelog/extension', entryVersion.split('.')[0]);
  const entryPath = path.resolve(entryDir, `${entryVersion}.md`);
  const assetsDir = path.resolve(entryDir, 'assets', entryVersion);
  const virtualId = 'virtual:whats-new';
  const resolvedVirtualId = `\0${virtualId}`;
  let isBuild = false;
  return {
    name: 'whats-new-entry',
    configResolved(config) {
      isBuild = config.command === 'build';
    },
    resolveId(id) {
      return id === virtualId ? resolvedVirtualId : undefined;
    },
    load(id) {
      if (id !== resolvedVirtualId) return undefined;
      let body = '';
      if (fs.existsSync(entryPath)) {
        body = fs
          .readFileSync(entryPath, 'utf8')
          .replace(/^---\n[\s\S]*?\n---\n/, '')
          .replaceAll(`./assets/${entryVersion}/`, 'whats-new-assets/')
          .trim();
      }
      if (isBuild && fs.existsSync(assetsDir)) {
        for (const file of fs.readdirSync(assetsDir)) {
          this.emitFile({
            type: 'asset',
            fileName: `whats-new-assets/${file}`,
            source: fs.readFileSync(path.resolve(assetsDir, file)),
          });
        }
      }
      return `export default ${JSON.stringify(body)};`;
    },
  };
}

/**
 * Simple plugin to copy static assets to the dist folder with flat paths.
 */
function copyAssetsPlugin() {
  const copies: Array<{ from: string; to: string }> = [
    { from: `manifests/${browser}/manifest.json`, to: 'manifest.json' },
    // Enterprise policy schema for chrome.storage.managed (Chromium
    // reads it via the manifest's `storage.managed_schema`). Copied
    // only where the browser's manifest dir ships one — the existsSync
    // guard below skips the rest.
    { from: `manifests/${browser}/managed_schema.json`, to: 'managed_schema.json' },
    // PERMISSIONS.md — ships inside the packed extension so store
    // reviewers and security-conscious users can read the justification
    // for every permission the manifest requests. See the file header
    // for the invariant: new permissions require a PERMISSIONS.md entry.
    { from: 'PERMISSIONS.md', to: 'PERMISSIONS.md' },
    // Images
    { from: 'src/assets/images/icon16.png', to: 'images/icon16.png' },
    { from: 'src/assets/images/icon48.png', to: 'images/icon48.png' },
    { from: 'src/assets/images/icon128.png', to: 'images/icon128.png' },
    { from: 'src/assets/images/companion-app.png', to: 'images/companion-app.png' },
    { from: 'src/assets/images/logo-pixel.svg', to: 'images/logo-pixel.svg' },
    // Fonts — the bundled PressStart2P .woff2 lives in @openheaders/ui
    // (next to the style files that reference it) and is emitted by
    // Vite through the CSS pipeline. Only its license file needs an
    // explicit copy.
    { from: '../../packages/ui/src/assets/fonts/OFL.txt', to: 'fonts/OFL.txt' },
  ];

  // Safari ships its own `_locales` set over the public one: App Store
  // Connect caps the manifest description at 112 characters, the other
  // stores at 132 (the Safari distribution plan §3). Both sets are
  // committed by `pnpm run locales`; Vite copies `public/` before any
  // `writeBundle` hook runs, so the overlay below lands on top.
  if (browser === 'safari') {
    // The Web Inspector tab icon — Safari is the one engine that draws it
    // as monochrome ink (see the asset's header).
    copies.push({ from: 'src/assets/images/logo-template.svg', to: 'images/logo-template.svg' });
    const safariLocales = path.resolve(__dirname, 'manifests/safari/_locales');
    for (const dir of fs.readdirSync(safariLocales)) {
      copies.push({ from: `manifests/safari/_locales/${dir}/messages.json`, to: `_locales/${dir}/messages.json` });
    }
  }

  return {
    name: 'copy-assets',
    writeBundle() {
      const outDir = path.resolve(__dirname, `dist/${browser}`);
      for (const { from, to } of copies) {
        const src = path.resolve(__dirname, from);
        const dest = path.resolve(outDir, to);
        if (fs.existsSync(src)) {
          fs.mkdirSync(path.dirname(dest), { recursive: true });
          if (to === 'manifest.json') {
            const manifest = JSON.parse(fs.readFileSync(src, 'utf8'));
            // Chrome's manifest.version must be dotted integers (no
            // `-beta.N`), so betas land as `X.Y.Z.N`. The free-text
            // `version_name` field carries the real label users see in
            // `chrome://extensions` so `2026.7.0-beta.1` is not silently
            // displayed as `2026.7.0.1`.
            manifest.version = manifestNumericVersion;
            if (isBeta) {
              manifest.version_name = pkgVersion;
              // Beta channel is its own add-on identity on AMO — swap
              // the gecko id so stable and beta can coexist.
              if (manifest.browser_specific_settings?.gecko) {
                manifest.browser_specific_settings.gecko.id = FIREFOX_BETA_EXTENSION_ID;
              }
            } else {
              delete manifest.version_name;
            }
            fs.writeFileSync(dest, `${JSON.stringify(manifest, null, 2)}\n`);
          } else {
            fs.copyFileSync(src, dest);
          }
        }
      }
      // Emit build metadata for the runtime About surface + log
      // prefixes. Lives next to manifest.json so it's reachable via
      // `chrome.runtime.getURL('build-info.json')`.
      fs.writeFileSync(path.resolve(outDir, 'build-info.json'), `${JSON.stringify(buildInfo, null, 2)}\n`);
    },
  };
}

/**
 * Build the always-on ISOLATED-world fire bridge content script as a
 * self-contained IIFE. Registered via manifest.json content_scripts for
 * `<all_urls>` at document_start, so it runs on every page the extension
 * has host access to. Listens for `oh:fire` CustomEvents dispatched from
 * MAIN-world generated scripts and forwards them to the background as
 * `tabFire` messages. The background filters by per-tab tracking state.
 */
function buildFireBridgePlugin() {
  return {
    name: 'build-fire-bridge',
    async writeBundle() {
      await viteBuild({
        configFile: false,
        // Standalone sub-build must not re-copy the main app's publicDir
        // into its own nested outDir — doing so would shove every asset
        // (including the pre-mount theme initializer) inside the content
        // script's JS output directory for no reason.
        publicDir: false,
        // Match the main build's aliases so this standalone bundle can
        // import shared modules (e.g. @utils/bridge) by name.
        resolve: {
          alias: {
            '@': path.resolve(__dirname, 'src'),
            '@utils': path.resolve(__dirname, 'src/utils'),
          },
        },
        build: {
          outDir: `dist/${browser}/js/content/fire-bridge`,
          emptyOutDir: false,
          minify: isDev ? false : 'terser',
          sourcemap: false,
          lib: {
            entry: path.resolve(__dirname, 'src/background/fire-bridge-content.ts'),
            formats: ['iife'],
            name: 'OhFireBridge',
            fileName: () => 'index.js',
          },
          rollupOptions: {},
        },
        define: {
          globalThis: 'globalThis',
        },
      });
    },
  };
}

/**
 * Build the ISOLATED-world Resource-Timing observer content script as a
 * self-contained IIFE. Registered via manifest.json content_scripts for
 * `<all_urls>` at document_start. Uses PerformanceObserver to report
 * subresource URLs — including memory-cache hits and bfcache restores
 * that webRequest can't see — to the background as `perfResourceEntries`
 * batch messages. Covers the observability gap that leaves rules
 * appearing "not firing" on cached reloads.
 */
function buildPerfObserverPlugin() {
  return {
    name: 'build-perf-observer',
    async writeBundle() {
      await viteBuild({
        configFile: false,
        publicDir: false,
        resolve: {
          alias: {
            '@': path.resolve(__dirname, 'src'),
            '@utils': path.resolve(__dirname, 'src/utils'),
          },
        },
        build: {
          outDir: `dist/${browser}/js/content/perf-observer`,
          emptyOutDir: false,
          minify: isDev ? false : 'terser',
          sourcemap: false,
          lib: {
            entry: path.resolve(__dirname, 'src/background/perf-observer-content.ts'),
            formats: ['iife'],
            name: 'OhPerfObserver',
            fileName: () => 'index.js',
          },
          rollupOptions: {},
        },
        define: {
          globalThis: 'globalThis',
        },
      });
    },
  };
}

/**
 * The outward wall of the rules' room (`src/bundling/rules-room-walls`):
 * the rules engine builds code as it loads, so it may live in the room's
 * own file and in no other. A chunk of this build that holds the engine,
 * or a way to it, fails the build and names the module.
 */
function rulesEngineWallPlugin(): Plugin {
  return {
    name: 'rules-engine-wall',
    generateBundle(_options, bundle) {
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue;
        const inside = chunk.moduleIds.find(holdsRulesEngine);
        if (inside !== undefined) {
          this.error(`The rules engine may be loaded by the rules' room alone; ${chunk.fileName} holds ${inside}.`);
        }
      }
    },
  };
}

/**
 * The script rooms' worker as one text (`src/bundling/script-room-walls`).
 * A request's script runs in an engine on a worker inside the sandbox
 * page, and that page's origin is opaque: no file of the extension can
 * be a worker's address there. So the worker — the room unit's entry
 * with the engine, the runner and the library behind it — is bundled
 * here, in a pass of its own, into one self-contained script, and
 * handed to the sandbox page's script as the text of a module of this
 * build. The page starts its workers from a blob of it; nothing is
 * fetched and nothing is written beside the page's own script.
 *
 * The pass runs when the sandbox page's script asks for the text, so
 * only in a build whose manifest serves that page. A watch session
 * builds it again after a save of a file it was built from.
 */
function roomWorkerTextPlugin(): Plugin {
  const resolvedId = `\0${ROOM_WORKER_TEXT}`;
  // The text is a classic worker's script, which has no `import.meta`
  // and no document: where a module of it asks for its own address (the
  // engine's loader does, as it loads), that is the worker's own.
  const workerScriptAddress: Plugin = {
    name: 'room-worker-script-address',
    enforce: 'pre',
    resolveImportMeta: (property) => (property === 'url' ? 'self.location.href' : null),
  };
  return {
    name: 'room-worker-text',
    resolveId(id) {
      return id === ROOM_WORKER_TEXT ? resolvedId : undefined;
    },
    async load(id) {
      if (id !== resolvedId) return undefined;
      const built = await viteBuild({
        configFile: false,
        root: __dirname,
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
          minify: isDev ? false : 'terser',
          ...(productionTerserOptions !== undefined && { terserOptions: productionTerserOptions }),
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
      const [worker] = files;
      if (files.length !== 1 || worker.type !== 'chunk') {
        this.error(
          `The script rooms' worker is one self-contained script; its build wrote ${files.map((file) => file.fileName).join(', ') || 'nothing'}.`,
        );
      }
      for (const moduleId of worker.moduleIds) {
        if (path.isAbsolute(moduleId)) this.addWatchFile(moduleId);
      }
      return `export default ${JSON.stringify(worker.code)};`;
    },
  };
}

/**
 * The wall of the script rooms (`src/bundling/script-room-walls`): the
 * engine a script runs in is on a room's worker and nowhere else. A
 * chunk of this build that holds a module of a room's thread, and any
 * file but the sandbox page's own script that holds the worker's text,
 * fails the build and names what it found.
 */
function scriptRoomWallPlugin(): Plugin {
  const sandboxPage = path.resolve(__dirname, SCRIPT_SANDBOX_PAGE);
  return {
    name: 'script-room-wall',
    generateBundle(_options, bundle) {
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue;
        const inside = chunk.moduleIds.find(isOnRoomThreadAlone);
        if (inside !== undefined) {
          this.error(`A script's engine may be loaded by a room's worker alone; ${chunk.fileName} holds ${inside}.`);
        }
        if (chunk.facadeModuleId !== sandboxPage && chunk.moduleIds.some(isRoomWorkerText)) {
          this.error(
            `The script rooms' worker may ride in the sandbox page's own script alone; ${chunk.fileName} holds it.`,
          );
        }
      }
    },
  };
}

/**
 * Build the rules' room (`spec-rules.html`, the sandboxed page a spec's
 * text is checked in) as a build of its own, so it shares no file with
 * any other page: the room, the rules unit and the engine in files only
 * the room loads. Built only for a browser whose manifest serves the
 * page as a sandboxed one. The inward wall runs here: a module of the
 * app that is not the rules' fails the room's build.
 *
 * A watch session builds the room once, into a folder of its own beside
 * the installed packages, and copies it in at each rebuild; it builds
 * the room again only after a save of a file the room was built from
 * (`src/bundling/rules-room-sources`).
 */
function buildRulesRoomPlugin(): Plugin {
  const manifest: unknown = JSON.parse(
    fs.readFileSync(path.resolve(__dirname, `manifests/${browser}/manifest.json`), 'utf8'),
  );
  const outDir = path.resolve(__dirname, `dist/${browser}`);
  const sessionRoom = path.resolve(__dirname, `node_modules/.cache/rules-room/${browser}`);
  let sessionRoomSources: RoomSources = new Map();

  const inwardWall: Plugin = {
    name: 'rules-room-holds-only-the-rules',
    generateBundle(_options, bundle) {
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue;
        const stranger = chunk.moduleIds.find((id) => !belongsInRulesRoom(id));
        if (stranger !== undefined) this.error(`The rules' room holds the rules alone; it was handed ${stranger}.`);
      }
    },
  };

  const readSourceStamp = (file: string): SourceStamp | null => {
    const stat = fs.statSync(file, { throwIfNoEntry: false });
    return stat?.isFile() ? { modifiedAt: stat.mtimeMs, size: stat.size } : null;
  };

  /** Builds the room into a folder and answers the app's own files it read, each stamped before it was read. */
  const buildRoomInto = async (folder: string): Promise<RoomSources> => {
    const sources = new Map<string, SourceStamp>();
    const stampSources: Plugin = {
      name: 'rules-room-source-stamps',
      enforce: 'pre',
      load(id) {
        const file = roomSourceFile(id);
        const stamp = file === null ? null : readSourceStamp(file);
        if (file !== null && stamp !== null) sources.set(file, stamp);
        return null;
      },
    };
    await viteBuild({
      configFile: false,
      root: __dirname,
      publicDir: false,
      plugins: [inwardWall, stampSources],
      build: {
        outDir: folder,
        // The session's own folder holds the room alone; the output folder holds every page.
        emptyOutDir: folder === sessionRoom,
        target: 'es2022',
        minify: isDev ? false : 'terser',
        ...(productionTerserOptions !== undefined && { terserOptions: productionTerserOptions }),
        sourcemap: false,
        modulePreload: false,
        // The engine is one large file by design: it is the room's alone.
        chunkSizeWarningLimit: 4600,
        rollupOptions: {
          input: { 'spec-rules': path.resolve(__dirname, RULES_ROOM_PAGE) },
          output: {
            entryFileNames: 'js/spec-rules/index.js',
            chunkFileNames: isReleaseChannel ? 'js/spec-rules/[hash].js' : 'js/spec-rules/[name].js',
          },
        },
      },
      define: {
        globalThis: 'globalThis',
      },
    });
    return sources;
  };

  return {
    name: 'build-rules-room',
    async writeBundle() {
      if (!manifestNamesRulesRoom(manifest)) return;
      if (!isDev) {
        await buildRoomInto(outDir);
        return;
      }
      if (!roomSourcesStand(sessionRoomSources, readSourceStamp)) {
        // A build that fails leaves no room to copy in the next time.
        sessionRoomSources = new Map();
        sessionRoomSources = await buildRoomInto(sessionRoom);
      }
      fs.cpSync(sessionRoom, outDir, { recursive: true });
    },
  };
}

export default defineConfig({
  plugins: [
    ...(browser === 'firefox' ? [firefoxTsServiceStubPlugin()] : []),
    domFreeEntityDecodePlugin(),
    ...(isReleaseChannel ? [stripTestIdPropsPlugin()] : []),
    react(),
    whatsNewEntryPlugin(),
    chromeSafePlugin(),
    copyAssetsPlugin(),
    buildFireBridgePlugin(),
    buildPerfObserverPlugin(),
    rulesEngineWallPlugin(),
    buildRulesRoomPlugin(),
    roomWorkerTextPlugin(),
    scriptRoomWallPlugin(),
  ],

  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      '@utils': path.resolve(__dirname, 'src/utils'),
      // Release packages route element creation through the
      // strip-testid shim so e2e selectors never ship; the -actual
      // alias gives the shim the real runtime without self-resolving.
      ...(isReleaseChannel && {
        'react/jsx-runtime-actual': path.resolve(__dirname, 'node_modules/react/jsx-runtime.js'),
        'react/jsx-runtime': path.resolve(__dirname, 'src/bundling/strip-testid-jsx-runtime.ts'),
      }),
    },
  },

  build: {
    outDir: `dist/${browser}`,
    emptyOutDir: true,
    // All MV3 browsers (Chrome 109+, Firefox 109+, Edge 109+, Safari 16.4+) support ES2022
    target: 'es2022',
    // Vendor (React + Ant Design) and Monaco chunks are large by design — all deps are statically bundled
    chunkSizeWarningLimit: 4600,
    // Dev: skip minification for fast rebuilds
    // Production: Terser — store channel preserves class/function names
    // for store review; release channel mangles fully
    minify: isDev ? false : 'terser',
    ...(productionTerserOptions !== undefined && { terserOptions: productionTerserOptions }),
    sourcemap: false,
    // Disable module preload polyfill — it references `document` which
    // crashes the background service worker.
    modulePreload: false,
    rollupOptions: {
      input: {
        popup: path.resolve(__dirname, 'popup.html'),
        sidepanel: path.resolve(__dirname, 'sidepanel.html'),
        workspace: path.resolve(__dirname, 'workbench.html'),
        delay: path.resolve(__dirname, 'delay.html'),
        devtools: path.resolve(__dirname, 'devtools.html'),
        panel: path.resolve(__dirname, 'panel.html'),
        // Offscreen document + script sandbox page (ARCHITECTURE §19).
        // `sandbox.html` is declared in manifest.json > `sandbox.pages`,
        // which serves it with a unique origin: it may compile the
        // WebAssembly engine a request's script runs in, on workers it
        // starts, which the rest of the extension's `script-src 'self'`
        // refuses. Built only where the manifest serves it so: its
        // script carries the rooms' worker (`roomWorkerTextPlugin`).
        offscreen: path.resolve(__dirname, 'offscreen.html'),
        ...(manifestNamesScriptSandbox(browserManifest) && { sandbox: path.resolve(__dirname, SCRIPT_SANDBOX_PAGE) }),
        // Developer-only showcase page for the merge-conflict editor.
        // Bundled so it's reachable at
        // `chrome-extension://<id>/merge-showcase.html` for visual
        // regression review without manually reproducing each
        // conflict shape. Not surfaced from any UI; users find it
        // by URL only. See `src/dev/merge-showcase.tsx`.
        'merge-showcase': path.resolve(__dirname, 'merge-showcase.html'),
        background: path.resolve(__dirname, 'src/background/index.ts'),
      },
      output: {
        entryFileNames: 'js/[name]/index.js',
        // Release builds hash the chunk names — descriptive names map
        // the internal architecture for anyone unzipping the package.
        // Entry names stay readable: manifest.json references them.
        chunkFileNames: isReleaseChannel ? 'js/chunks/[hash].js' : 'js/chunks/[name].js',
        assetFileNames: (assetInfo) => {
          if (assetInfo.names?.[0]?.endsWith('.css')) {
            return 'css/[name][extname]';
          }
          return 'assets/[name][extname]';
        },
        // Keep every node_module in a single `vendor` chunk — splitting
        // antd/react into separate chunks creates circular dependencies
        // (antd → react → antd etc.) without any byte savings.
        //
        // Exceptions:
        //   • Prettier (+ its plugins) is lazy-loaded on first Format
        //     call via `rules/languages/formatter.ts`; keep it out of
        //     vendor so rollup can emit it as its own lazy chunk.
        //   • `monaco-editor` is huge (~5 MB parsed) and shared across
        //     CodeEditor / ScriptEditor / CodeViewer. Pinning it to a
        //     dedicated `monaco` chunk means incremental rebuilds don't
        //     re-inline Monaco into every consumer chunk (otherwise the
        //     side-effect import graph drags Monaco into RuleContext,
        //     turning that chunk into a 7 MB payload that regenerates
        //     on every edit).
        manualChunks(id) {
          // Vite emits a `__vitePreload` runtime helper at a virtual
          // module id so every dynamic `import()` can go through one
          // path (dep preload, CSS link injection, CSP nonce handling).
          // Rollup's default is to bundle this helper into the largest
          // shared chunk — which ends up being `monaco`. Any surface
          // that uses dynamic imports (prettier in the panel, React.lazy
          // in the request detail views) then statically imports monaco
          // just to reach the helper, forcing Monaco's 4 MB of top-level
          // code to evaluate on surfaces that never render an editor.
          // Pinning the helper to `vendor` — already loaded by every
          // entry — keeps monaco reachable only from surfaces that
          // actually touch the editor.
          if (id.includes('vite/preload-helper')) return 'vendor';
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('/prettier/')) return undefined;
          if (id.includes('/monaco-editor/') || id.includes('/@monaco-editor/')) return 'monaco';
          // xterm reads `window` at module scope (its IdleTaskQueue
          // feature-detects requestIdleCallback), so hoisting it into
          // `vendor` kills the background service worker at evaluation
          // — the decode-named-character-reference failure class. Its
          // only consumer is the lazily imported TerminalPanel, so a
          // dedicated chunk keeps it off every other surface.
          if (id.includes('/@xterm/')) return 'xterm';
          return 'vendor';
        },
      },
    },
  },

  // Build-time constants.
  // __APP_VERSION__ uses the numeric manifest-style version (e.g. 2026.7.0.1 instead of 2026.7.0-beta.1)
  // so callers reading runtime.getManifest().version line up with this constant exactly.
  // globalThis override prevents Vite from using detection code that violates CSP.
  // __WORKFLOW_SESSION_AUTHORING__ is a build's opt-in to authoring a
  // workflow's session steps: off unless the build sets the variable.
  define: {
    __APP_VERSION__: JSON.stringify(manifestNumericVersion),
    __BUILD_INFO__: JSON.stringify(buildInfo),
    __WORKFLOW_SESSION_AUTHORING__: JSON.stringify(process.env.OH_WORKFLOW_SESSION_AUTHORING === '1'),
    globalThis: 'globalThis',
  },

  css: {
    preprocessorOptions: {
      less: {
        javascriptEnabled: true,
      },
    },
  },
});
