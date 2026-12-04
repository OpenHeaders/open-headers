/**
 * The inside as text — how the unit's own sources become the texts a
 * room evaluates: the runner (`src/inside/entry.ts` and every module
 * behind it), evaluated once before any script, and the room's own
 * library (`src/library/inside/entry.ts`), evaluated at the first touch
 * of one of its names. The rule of that bundling lives here and nowhere
 * else: the writer (`./write-inside-text.mjs`) writes what it gives, and
 * the unit's suite holds each committed text to what it gives now.
 *
 * A text is one script for an engine that has no module loader, no
 * timer and no host object: every import is bundled in, nothing is left
 * to resolve inside. It is minified with no comment
 * kept, so it names no path of the machine that built it, and it is
 * written in ASCII, so it is the same text in any file encoding.
 */

import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const INSIDE_ENTRY = fileURLToPath(new URL('../src/inside/entry.ts', import.meta.url));
const LIBRARY_ENTRY = fileURLToPath(new URL('../src/library/inside/entry.ts', import.meta.url));

/** Where the runner's text is committed, as a module every host imports. */
export const INSIDE_TEXT_MODULE = fileURLToPath(new URL('../src/inside/built/runner-text.ts', import.meta.url));

/** Where the library's text is committed, beside the room's function that hands it in. */
export const LIBRARY_TEXT_MODULE = fileURLToPath(new URL('../src/library/built/library-text.ts', import.meta.url));

/** The sources behind `entry` as they stand now, bundled to one text. */
async function bundleText(entry) {
  const bundled = await build({
    entryPoints: [entry],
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
    throw new Error(`the bundle of ${entry} is not one file`);
  }
  return output.text;
}

/** The runner's sources as they stand now, bundled to one text. */
export function bundleInsideText() {
  return bundleText(INSIDE_ENTRY);
}

/** The library's sources as they stand now, bundled to one text. */
export function bundleLibraryText() {
  return bundleText(LIBRARY_ENTRY);
}

/** A module that holds `text` under `name`, as the writer commits it. */
function renderTextModule(name, about, text) {
  return [
    "// biome-ignore-all format: written by the unit's build, one line",
    '// biome-ignore-all lint/suspicious/noTemplateCurlyInString: the text is a script, held as it was bundled',
    '/**',
    ...about.map((line) => (line === '' ? ' *' : ` * ${line}`)),
    ' *',
    " * WRITTEN BY THE UNIT'S BUILD (`build/write-inside-text.mjs`) from the",
    ' * sources as they stood. Never edited by hand: the suite holds it to',
    ' * what the sources bundle to now.',
    ' */',
    '',
    `export const ${name} =`,
    `  ${JSON.stringify(text)};`,
    '',
  ].join('\n');
}

/** The module that holds the runner's `text`, as the writer commits it. */
export function renderInsideTextModule(text) {
  return renderTextModule(
    'INSIDE_RUNNER_TEXT',
    [
      "The room's inside as text: the app's own runner and the entry that",
      'pins it in a fresh engine (`../entry`), bundled to one script a room',
      'evaluates before any other text.',
    ],
    text,
  );
}

/** The module that holds the library's `text`, as the writer commits it. */
export function renderLibraryTextModule(text) {
  return renderTextModule(
    'LIBRARY_TEXT',
    [
      "The room's own library as text: what a script reaches beside `oh`",
      'that the engine lacks (`../inside/entry`), bundled to one script a',
      'room evaluates at the first touch of one of its names.',
    ],
    text,
  );
}
