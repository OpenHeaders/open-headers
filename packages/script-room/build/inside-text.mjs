/**
 * The inside as text — how the unit's own runner (`src/inside/entry.ts`
 * and every module behind it) becomes the one text a room evaluates
 * before any script. The rule of that bundling lives here and nowhere
 * else: the writer (`./write-inside-text.mjs`) writes what it gives, and
 * the unit's suite holds the committed text to what it gives now.
 *
 * The text is one script for an engine that has no module loader, no
 * timer and no host object: every import is bundled in, nothing is left
 * to resolve inside. It is minified with no comment
 * kept, so it names no path of the machine that built it, and it is
 * written in ASCII, so it is the same text in any file encoding.
 */

import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ENTRY = fileURLToPath(new URL('../src/inside/entry.ts', import.meta.url));

/** Where the text is committed, as a module every host imports. */
export const INSIDE_TEXT_MODULE = fileURLToPath(new URL('../src/inside/built/runner-text.ts', import.meta.url));

/** The inside's sources as they stand now, bundled to one text. */
export async function bundleInsideText() {
  const bundled = await build({
    entryPoints: [ENTRY],
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'neutral',
    target: 'es2022',
    minify: true,
    legalComments: 'none',
    charset: 'ascii',
    logLevel: 'silent',
  });
  const [output] = bundled.outputFiles;
  if (bundled.outputFiles.length !== 1 || output === undefined) {
    throw new Error("the inside's bundle is not one file");
  }
  return output.text;
}

/** The module that holds `text`, as the writer commits it. */
export function renderInsideTextModule(text) {
  return [
    "// biome-ignore-all format: written by the unit's build, one line",
    '// biome-ignore-all lint/suspicious/noTemplateCurlyInString: the text is a script, held as it was bundled',
    '/**',
    " * The room's inside as text: the app's own runner and the entry that",
    ' * pins it in a fresh engine (`../entry`), bundled to one script a room',
    ' * evaluates before any other text.',
    ' *',
    " * WRITTEN BY THE UNIT'S BUILD (`build/write-inside-text.mjs`) from the",
    ' * sources as they stood. Never edited by hand: the suite holds it to',
    ' * what the sources bundle to now.',
    ' */',
    '',
    'export const INSIDE_RUNNER_TEXT =',
    `  ${JSON.stringify(text)};`,
    '',
  ].join('\n');
}
