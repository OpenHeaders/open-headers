/**
 * Write the inside's texts — the unit's runner bundled to the one script
 * a room evaluates before any other, and the room's own library bundled
 * a group a text, each evaluated at the first touch of one of its
 * group's names (`./inside-text.mjs` holds the rule).
 *
 *   node build/write-inside-text.mjs
 *
 * Run it after any change to `src/inside/`, to `src/library/`, to the
 * runner core, or to the bundler's version: the unit's suite fails
 * until each committed text is what the sources bundle to.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import {
  bundleInsideText,
  bundleLibraryTexts,
  INSIDE_TEXT_MODULE,
  LIBRARY_TEXT_MODULE,
  renderInsideTextModule,
  renderLibraryTextModule,
} from './inside-text.mjs';

function write(module, rendered) {
  mkdirSync(dirname(module), { recursive: true });
  writeFileSync(module, rendered);
}

const inside = await bundleInsideText();
write(INSIDE_TEXT_MODULE, renderInsideTextModule(inside));
console.log(`write-inside-text: wrote the inside's text (${inside.length} characters)`);

const library = await bundleLibraryTexts();
write(LIBRARY_TEXT_MODULE, renderLibraryTextModule(library));
for (const [group, text] of Object.entries(library)) {
  console.log(`write-inside-text: wrote the library's ${group} (${text.length} characters)`);
}
