/**
 * Write the inside's text — the unit's runner bundled to the one script
 * a room evaluates before any other (`./inside-text.mjs` holds the rule).
 *
 *   node build/write-inside-text.mjs
 *
 * Run it after any change to `src/inside/`, to the runner core, or to
 * the bundler's version: the unit's suite fails until the committed
 * text is what the sources bundle to.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { bundleInsideText, INSIDE_TEXT_MODULE, renderInsideTextModule } from './inside-text.mjs';

const text = await bundleInsideText();
mkdirSync(dirname(INSIDE_TEXT_MODULE), { recursive: true });
writeFileSync(INSIDE_TEXT_MODULE, renderInsideTextModule(text));
console.log(`write-inside-text: wrote the inside's text (${text.length} characters)`);
