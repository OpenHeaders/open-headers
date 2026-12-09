import { execSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { moduleHasSideEffects } from '@openheaders/core/bundling/module-side-effects';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
// By its path on purpose: the room unit's build modules are no export of
// its package, and Vite bundles a config's relative imports itself.
import { scriptRoomWallPlugin } from '../../packages/script-room/build/room-wall-plugin';
// By its path too: the one origin the tab's page reads from other than
// its own, for the page policy to name.
import { UPDATE_FEED_ORIGIN } from '../../packages/ui/src/shared/desktop-teaser/update-feed';
import { SANDBOX_ENTRY, sandboxDocumentPlugin } from './vite.sandbox-plugin';
import { serviceWorkerPlugin } from './vite.sw-plugin';

const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'package.json'), 'utf8')) as { version: string };

// Build metadata captured once at config-load time. Reading git is
// best-effort — dev clones without git (rare) get '-dev' placeholders
// instead of crashing the build.
function git(cmd: string, fallback: string): string {
  try {
    return execSync(`git ${cmd}`, { cwd: __dirname, encoding: 'utf8' }).trim();
  } catch {
    return fallback;
  }
}
const buildInfo = {
  version: pkg.version,
  commit: git('rev-parse --short=7 HEAD', '0000000'),
  build: Number.parseInt(git('rev-list --count HEAD', '0'), 10) || 0,
  date: new Date().toISOString(),
  channel: 'stable' as const,
};

export default defineConfig({
  plugins: [
    react(),
    sandboxDocumentPlugin({ pageReadsFrom: [UPDATE_FEED_ORIGIN] }),
    // The wall of the script rooms over the tab's own files: the engine a
    // script runs in is on a room's worker, inside the sandbox document,
    // and in no chunk the tab's page loads.
    scriptRoomWallPlugin(path.resolve(__dirname, SANDBOX_ENTRY)),
    serviceWorkerPlugin({ cacheKey: `oh-web-${buildInfo.version}-${buildInfo.commit}` }),
  ],

  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },

  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    // Vendor (React + Ant Design) and index (Workbench + tab oracle)
    // chunks are large — expected for a single-page Workbench bundle
    // that hosts its own engine.
    chunkSizeWarningLimit: 2200,
    sourcemap: false,
    rollupOptions: {
      treeshake: { moduleSideEffects: moduleHasSideEffects },
      output: {
        // Keep every node_module in a single `vendor` chunk except
        // monaco-editor, which is huge (~5 MB parsed) and must stay a
        // dedicated lazy chunk. Vite's `__vitePreload` helper is pinned
        // to `vendor` — rollup's default places it in the largest shared
        // chunk (monaco), which would make every surface with a dynamic
        // import evaluate Monaco just to reach the helper.
        manualChunks(id) {
          if (id.includes('vite/preload-helper')) return 'vendor';
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('/prettier/')) return undefined;
          if (id.includes('/monaco-editor/') || id.includes('/@monaco-editor/')) return 'monaco';
          return 'vendor';
        },
      },
    },
  },

  // __WORKFLOW_SESSION_AUTHORING__ says whether the build authors a
  // workflow's session steps: on unless the build sets the variable to 0.
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_INFO__: JSON.stringify(buildInfo),
    __WORKFLOW_SESSION_AUTHORING__: JSON.stringify(process.env.OH_WORKFLOW_SESSION_AUTHORING !== '0'),
  },

  css: {
    preprocessorOptions: {
      less: {
        javascriptEnabled: true,
      },
    },
  },
});
