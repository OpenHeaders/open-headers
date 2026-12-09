/**
 * CLI shell build — one Node bundle, `dist/cli.js`, shebanged for the
 * `oh` bin entry. Everything is statically packed (workspace packages
 * included): no CDN, no runtime fetch, no remote code — the enterprise
 * packing constraint applies to every distribution. What the entry
 * loads on demand lands beside it under `dist/assets/`: the rules'
 * room with the rules engine it alone loads, and `oh spec lint` with a
 * spec's readers.
 */

import { readFileSync } from 'node:fs';
import { moduleHasSideEffects } from '@openheaders/core/bundling/module-side-effects';
import { defineConfig } from 'vite';
import { resolveChangelogEntry } from './src/bundling/changelog-entry';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

export default defineConfig({
  define: {
    __CLI_VERSION__: JSON.stringify(pkg.version),
    __CLI_BUILD__: JSON.stringify('script'),
    __CLI_CHANGELOG__: JSON.stringify(resolveChangelogEntry(pkg.version)),
  },
  build: {
    target: 'node22',
    ssr: true,
    outDir: 'dist',
    emptyOutDir: true,
    minify: 'esbuild',
    rollupOptions: {
      treeshake: { moduleSideEffects: moduleHasSideEffects },
      input: {
        cli: 'src/cli.ts',
      },
      output: {
        entryFileNames: '[name].js',
        banner: '#!/usr/bin/env node\n',
      },
    },
  },
  ssr: {
    noExternal: true,
  },
});
