import { execSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { moduleHasSideEffects } from '@openheaders/core/bundling/module-side-effects';
import { DEFAULT_CHROME } from '@openheaders/core/chrome';
import { defineConfig, externalizeDepsPlugin } from 'electron-vite';
import copy from 'rollup-plugin-copy';
import type { Plugin } from 'vite';
// By their paths on purpose: the room unit's build modules are no export
// of its package.
import { scriptRoomWallPlugin } from '../../packages/script-room/build/room-wall-plugin';
import { roomWorkerTextPlugin } from '../../packages/script-room/build/room-worker-text';

function git(args: string, fallback: string): string {
  try {
    return execSync(`git ${args}`, { encoding: 'utf8' }).trim() || fallback;
  } catch {
    return fallback;
  }
}

const pkgVersion = (JSON.parse(readFileSync(resolve(__dirname, 'package.json'), 'utf8')) as { version: string })
  .version;
const buildInfo = {
  version: pkgVersion,
  commit: git('rev-parse --short=7 HEAD', '0000000'),
  build: Number.parseInt(git('rev-list --count HEAD', '0'), 10) || 0,
  date: new Date().toISOString(),
  channel: 'stable' as const,
};

// Shipped-artifact hardening, set by the release workflow only — local
// production builds (incl. the Playwright e2e target) stay untouched.
const isReleaseChannel = process.env.OH_DESKTOP_CHANNEL === 'release';

// The hidden Safe window's page. Its own script is the one file of the
// app that may carry the script rooms' worker: the wall below fails a
// build that puts the engine, or that text, in any other.
const SAFE_PAGE = resolve(__dirname, 'src/renderer/sandbox.html');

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
 * The boot shell's colours in `index.html` come from the chrome palette
 * (`@openheaders/core/chrome`) — the table the frame colour, the
 * title-bar overlay and the default theme variants read — so the HTML
 * carries no copy of its own. `%OH_CHROME_<MODE>_<FIELD>%` tokens are
 * stamped before Vite's own env pass; an unknown token fails the build.
 */
function bootShellPalettePlugin(): Plugin {
  const tokens: Record<string, string> = {
    OH_CHROME_LIGHT_FRAME: DEFAULT_CHROME.light.frame,
    OH_CHROME_LIGHT_TEXT: DEFAULT_CHROME.light.text,
    OH_CHROME_DARK_FRAME: DEFAULT_CHROME.dark.frame,
    OH_CHROME_DARK_TEXT: DEFAULT_CHROME.dark.text,
  };
  return {
    name: 'boot-shell-palette',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html.replace(/%(OH_CHROME_[A-Z_]+)%/g, (_match, name: string) => {
          const value = tokens[name];
          if (value === undefined) throw new Error(`index.html: unknown chrome token %%`);
          return value;
        });
      },
    },
  };
}

/**
 * Bundles the running version's canonical changelog entry
 * (`changelog/desktop/<year>/<version>.md`, the changelog plan §4.3) as
 * the `virtual:whats-new` module: frontmatter stripped, relative asset
 * refs rewritten to `whats-new-assets/…` with the files emitted beside
 * the renderer bundle — never fetched at runtime. A version without an
 * entry resolves to the empty string (entry-existence law: bumps from
 * shared-internals rebuilds ship no notes) and the What's New tab
 * affordances stay hidden.
 */
function whatsNewEntryPlugin(): Plugin {
  // Betas amend the base version's living entry file — release builds
  // carry the full tag (`X.Y.Z-beta.N`) in package.json, but the entry
  // and its assets live under the base version.
  const entryVersion = pkgVersion.replace(/-beta\.\d+$/, '');
  const entryDir = resolve(__dirname, '../../changelog/desktop', entryVersion.split('.')[0]);
  const entryPath = resolve(entryDir, `${entryVersion}.md`);
  const assetsDir = resolve(entryDir, 'assets', entryVersion);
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
      if (existsSync(entryPath)) {
        // A Windows checkout holds the entry with CRLF line endings (git's
        // autocrlf); without this the frontmatter stays in and the tab
        // shows it as text.
        body = readFileSync(entryPath, 'utf8')
          .replaceAll('\r\n', '\n')
          .replace(/^---\n[\s\S]*?\n---\n/, '')
          .replaceAll(`./assets/${entryVersion}/`, 'whats-new-assets/')
          .trim();
      }
      if (isBuild && existsSync(assetsDir)) {
        for (const file of readdirSync(assetsDir)) {
          this.emitFile({
            type: 'asset',
            fileName: `whats-new-assets/${file}`,
            source: readFileSync(resolve(assetsDir, file)),
          });
        }
      }
      return `export default ${JSON.stringify(body)};`;
    },
  };
}

/**
 * License-enforcement modules are emitted as their own main-process
 * chunk (`license-core.js`) in every build, so the graph shape never
 * differs between channels; release builds then compile that chunk to
 * V8 bytecode (`scripts/build/compile-license-bytecode.mjs`) and leave
 * a require stub in its place. Matches both source and dist paths of
 * the workspace packages (vite resolves the `import` condition to
 * `src/`, but keep `dist/` covered).
 */
const licenseModulePatterns = [
  /[\\/](?:packages|@openheaders)[\\/]core[\\/](?:src|dist)[\\/]licensing[\\/]/,
  /[\\/](?:packages|@openheaders)[\\/]core[\\/](?:src|dist)[\\/]identity[\\/]daemon-users\.(?:ts|js)/,
  /[\\/](?:packages|@openheaders)[\\/]oracle-host-node[\\/](?:src|dist)[\\/]daemon[\\/]license-(?:slot|refresh-agent)\.(?:ts|js)/,
];
const isLicenseModule = (id: string): boolean => licenseModulePatterns.some((pattern) => pattern.test(id));

const releaseTerserOptions = {
  compress: {
    passes: 2,
    drop_debugger: true,
    // Debug-level console calls compile out; warn/error stay for user
    // bug reports. File diagnostics go through electron-log, untouched.
    pure_funcs: ['console.log', 'console.debug', 'console.info'],
  },
};

export default defineConfig({
  // Main process
  main: {
    plugins: [
      externalizeDepsPlugin({
        exclude: ['@openheaders/core'],
      }),
      scriptRoomWallPlugin(SAFE_PAGE),
    ],
    build: {
      outDir: 'dist-webpack/main',
      lib: {
        // `index` is the app's main-process entry; `script-worker` is
        // the Developer-mode script runtime, forked as a utilityProcess
        // by `src/main/script-sandbox/worker-transport.ts`. Output names
        // follow the entry names, so Electron keeps loading
        // `main/index.js`.
        entry: {
          index: 'src/main.ts',
          'script-worker': 'src/main/script-sandbox/worker/script-worker.ts',
        },
      },
      rollupOptions: {
        treeshake: { moduleSideEffects: moduleHasSideEffects },
        output: {
          entryFileNames: '[name].js',
          // The bytecode compile step needs a stable filename to find.
          chunkFileNames: (chunk) => (chunk.name === 'license-core' ? 'license-core.js' : '[name]-[hash].js'),
          manualChunks: (id) => (isLicenseModule(id) ? 'license-core' : undefined),
        },
        onwarn(warning, warn) {
          // Suppress mixed static/dynamic import warnings — these are intentional lazy-load patterns
          if (
            warning.message?.includes('dynamically imported by') &&
            warning.message?.includes('but also statically imported by')
          )
            return;
          warn(warning);
        },
      },
      minify: process.env.NODE_ENV === 'production' ? 'terser' : false,
      ...(isReleaseChannel && { terserOptions: releaseTerserOptions }),
      sourcemap: process.env.NODE_ENV !== 'production',
    },
    resolve: {
      alias: {
        '@': resolve(__dirname, 'src'),
      },
    },
    define: {
      'process.env.RUNNING_IN_PRODUCTION': JSON.stringify(true),
      // A build's opt-in to authoring a workflow's session steps: off
      // unless the build sets the variable. The agent's save tool runs
      // in this process; the renderer target reads the same variable.
      __WORKFLOW_SESSION_AUTHORING__: JSON.stringify(process.env.OH_WORKFLOW_SESSION_AUTHORING === '1'),
    },
  },

  // Preload script
  preload: {
    plugins: [
      // `electron-log` must be inlined: sandboxed preloads can only
      // `require` electron / events / timers / url, so an externalized
      // `electron-log/preload` would fail to load at runtime.
      externalizeDepsPlugin({
        exclude: ['@openheaders/core', 'electron-log'],
      }),
      scriptRoomWallPlugin(SAFE_PAGE),
    ],
    build: {
      outDir: 'dist-webpack/preload',
      lib: {
        // `index` is the workbench windows' bridge; `sandbox` is the
        // minimal IPC ⇄ postMessage bridge for the hidden script-sandbox
        // window. Output names follow the entry names, so the main
        // window keeps loading `preload/index.js`.
        entry: {
          index: 'src/preload.ts',
          sandbox: 'src/preload/sandbox.ts',
        },
      },
      rollupOptions: {
        output: {
          entryFileNames: '[name].js',
        },
      },
      minify: process.env.NODE_ENV === 'production' ? 'terser' : false,
      ...(isReleaseChannel && { terserOptions: releaseTerserOptions }),
      sourcemap: process.env.NODE_ENV !== 'production',
    },
    resolve: {
      alias: {
        '@': resolve(__dirname, 'src'),
      },
    },
    define: {
      'process.env.RUNNING_IN_PRODUCTION': JSON.stringify(true),
    },
  },

  // Renderer process (React)
  renderer: {
    root: 'src/renderer',
    build: {
      outDir: resolve('dist-webpack/renderer'),
      // Electron loads renderer assets from local disk, not over a network —
      // the default 500KB web-app limit is not meaningful here. The Monaco
      // ts.worker and the main index chunk both sit near 7MB.
      chunkSizeWarningLimit: 8000,
      rollupOptions: {
        treeshake: { moduleSideEffects: moduleHasSideEffects },
        // `sandbox.html` is the hidden script rooms' page — a second,
        // React-free entry whose own script carries the rooms' worker
        // as a text. It ships beside index.html in the renderer bundle.
        input: {
          index: resolve(__dirname, 'src/renderer/index.html'),
          sandbox: SAFE_PAGE,
        },
        onwarn(warning, warn) {
          if (
            warning.message?.includes('dynamically imported by') &&
            warning.message?.includes('but also statically imported by')
          )
            return;
          // Suppress antd "use client" directive warnings
          if (warning.message?.includes('"use client"') && warning.message?.includes('was ignored')) return;
          warn(warning);
        },
        output: {
          manualChunks:
            process.env.NODE_ENV === 'production'
              ? (id: string) => {
                  if (id.includes('node_modules')) {
                    // Match only actual react/react-dom/scheduler packages,
                    // not paths that contain "react" (e.g. rc-util/es/React/)
                    if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) {
                      return 'react';
                    }
                    if (id.includes('antd') || id.includes('@ant-design') || id.match(/rc-[^/]+/)) {
                      return 'antd';
                    }
                  }
                  return undefined;
                }
              : undefined,
        },
      },
      minify: process.env.NODE_ENV === 'production' ? 'terser' : false,
      ...(isReleaseChannel && { terserOptions: releaseTerserOptions }),
      sourcemap: process.env.NODE_ENV !== 'production',
    },
    plugins: [
      bootShellPalettePlugin(),
      whatsNewEntryPlugin(),
      ...(isReleaseChannel ? [stripTestIdPropsPlugin()] : []),
      // The script rooms' worker as one text, bundled when the Safe
      // page's script asks for it.
      roomWorkerTextPlugin({
        root: __dirname,
        minify: process.env.NODE_ENV === 'production' ? 'terser' : false,
        ...(isReleaseChannel && { terserOptions: releaseTerserOptions }),
      }),
      scriptRoomWallPlugin(SAFE_PAGE),
      copy({
        targets: [
          {
            src: 'src/renderer/images/*',
            dest: 'dist-webpack/renderer/images',
          },
        ],
        hook: 'writeBundle',
      }),
    ],
    resolve: {
      alias: {
        '@': resolve(__dirname, 'src'),
        // Release packages route element creation through the
        // strip-testid shim so e2e selectors never ship; the -actual
        // alias gives the shim the real runtime without self-resolving.
        ...(isReleaseChannel && {
          'react/jsx-runtime-actual': resolve(__dirname, 'node_modules/react/jsx-runtime.js'),
          'react/jsx-runtime': resolve(__dirname, 'src/renderer/bundling/strip-testid-jsx-runtime.ts'),
        }),
        react: resolve(__dirname, 'node_modules/react'),
        'react-dom': resolve(__dirname, 'node_modules/react-dom'),
        scheduler: resolve(__dirname, 'node_modules/scheduler'),
      },
    },
    css: {
      preprocessorOptions: {
        less: {
          javascriptEnabled: true,
          math: 'always',
          modifyVars: {
            '@primary-color': '#0071e3',
            '@link-color': '#0071e3',
            '@success-color': '#34c759',
            '@warning-color': '#ff9f0a',
            '@error-color': '#ff3b30',
            '@font-size-base': '14px',
            '@heading-color': '#1d1d1f',
            '@text-color': '#1d1d1f',
            '@text-color-secondary': '#86868b',
            '@disabled-color': '#d2d2d7',
            '@border-radius-base': '6px',
            '@border-color-base': '#d2d2d7',
            '@box-shadow-base': '0 1px 2px rgba(0, 0, 0, 0.08)',
            '@font-family':
              '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Helvetica Neue", Arial, sans-serif',
          },
        },
      },
    },
    define: {
      'process.env.RUNNING_IN_PRODUCTION': JSON.stringify(true),
      __BUILD_INFO__: JSON.stringify(buildInfo),
      // Used by @openheaders/ui's StatusBar / PanelStatusBar. The
      // extension's vite.config.ts injects this from its manifest
      // version; desktop uses its own package.json version (CalVer).
      __APP_VERSION__: JSON.stringify(pkgVersion),
      // A build's opt-in to authoring a workflow's session steps: off
      // unless the build sets the variable.
      __WORKFLOW_SESSION_AUTHORING__: JSON.stringify(process.env.OH_WORKFLOW_SESSION_AUTHORING === '1'),
    },
  },
});
