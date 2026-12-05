/**
 * The panel's status colours — every `--dt-status-*` its styles use is
 * defined in BOTH palettes. One that is used and defined nowhere draws
 * in the plain text colour: a tinted chip becomes a black box.
 */

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const STYLES = path.resolve(__dirname, '../../../../packages/ui/src/panel/styles');
const PALETTE = path.join(STYLES, 'panel-surface.css');
const DARK_BLOCK = "[data-theme='dark'] {";

function stylesheets(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return stylesheets(file);
    return entry.name.endsWith('.css') ? [file] : [];
  });
}

function usedStatusColours(): string[] {
  const used = new Set<string>();
  for (const file of stylesheets(STYLES)) {
    for (const match of readFileSync(file, 'utf8').matchAll(/var\((--dt-status-[a-z-]+)/g)) used.add(match[1]);
  }
  return [...used].sort();
}

function definedIn(block: string): Set<string> {
  return new Set([...block.matchAll(/^\s*(--dt-status-[a-z-]+)\s*:/gm)].map((match) => match[1]));
}

describe('the panel’s status colours', () => {
  const palette = readFileSync(PALETTE, 'utf8');
  const darkAt = palette.indexOf(DARK_BLOCK);
  const light = definedIn(palette.slice(0, darkAt));
  const dark = definedIn(palette.slice(darkAt, palette.indexOf('\n}', darkAt)));

  it('finds both palettes and the colours the styles use', () => {
    expect(darkAt).toBeGreaterThan(0);
    expect(usedStatusColours()).toContain('--dt-status-yellow');
    expect(usedStatusColours().length).toBeGreaterThanOrEqual(4);
  });

  it.each(usedStatusColours())('%s is defined for the light and the dark theme', (colour) => {
    expect(light.has(colour)).toBe(true);
    expect(dark.has(colour)).toBe(true);
  });
});
