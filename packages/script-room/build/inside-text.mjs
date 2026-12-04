/**
 * The inside as text — how the unit's own sources become the texts a
 * room evaluates: the runner (`src/inside/entry.ts` and every module
 * behind it), evaluated once before any script, and the room's own
 * library, a text for each of its groups
 * (`src/library/inside/entries/`), each evaluated at the first touch of
 * one of its group's names. The rule of that bundling lives here and
 * nowhere else: the writer (`./write-inside-text.mjs`) writes what it
 * gives, and the unit's suite holds each committed text to what it
 * gives now.
 *
 * A group of the library is an entry in that folder, and goes by the
 * entry's name: the suite holds the entries that are there to the
 * groups the library's names module lists.
 *
 * A text is one script for an engine that has no module loader, no
 * timer and no host object: every import is bundled in, nothing is left
 * to resolve inside. It is minified with no comment
 * kept, so it names no path of the machine that built it, and it is
 * written in ASCII, so it is the same text in any file encoding.
 */

import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const INSIDE_ENTRY = fileURLToPath(new URL('../src/inside/entry.ts', import.meta.url));
const LIBRARY_ENTRIES = fileURLToPath(new URL('../src/library/inside/entries/', import.meta.url));
const ENTRY_ENDS_IN = '.ts';

/** Where the runner's text is committed, as a module every host imports. */
export const INSIDE_TEXT_MODULE = fileURLToPath(new URL('../src/inside/built/runner-text.ts', import.meta.url));

/** Where the library's texts are committed, beside the room's function that hands them in. */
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

/** The library's groups, by the entries that are there, in the order of their names. */
function libraryGroups() {
  return readdirSync(LIBRARY_ENTRIES)
    .filter((file) => file.endsWith(ENTRY_ENDS_IN))
    .map((file) => file.slice(0, -ENTRY_ENDS_IN.length))
    .sort();
}

/** The library's sources as they stand now, each group bundled to one text, under the group's name. */
export async function bundleLibraryTexts() {
  const groups = libraryGroups();
  const texts = await Promise.all(groups.map((group) => bundleText(join(LIBRARY_ENTRIES, group + ENTRY_ENDS_IN))));
  return Object.fromEntries(groups.map((group, at) => [group, texts[at]]));
}

/** A module that holds `held` (the lines of a value) under `name`, as the writer commits it. */
function renderTextModule(name, about, held) {
  return [
    "// biome-ignore-all format: written by the unit's build, a text a line",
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
    ...held,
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
    [`  ${JSON.stringify(text)};`],
  );
}

/** The module that holds the library's `texts`, each under its group's name, as the writer commits it. */
export function renderLibraryTextModule(texts) {
  return renderTextModule(
    'LIBRARY_TEXTS',
    [
      "The room's own library as text: what a script reaches beside `oh`",
      'that the engine lacks, each group of its names (`../inside/entries`)',
      'bundled to one script a room evaluates at the first touch of one of',
      "the group's names.",
    ],
    ['  {', ...Object.entries(texts).flatMap(([group, text]) => [`    ${group}:`, `      ${JSON.stringify(text)},`]), '  };'],
  );
}
