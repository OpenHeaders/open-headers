/**
 * The panel's status and row colours — every `--dt-status-*` and
 * `--dt-row-*` its styles use is defined in BOTH palettes. One that is
 * used and defined nowhere draws in the plain text colour, or not at
 * all: a tinted chip becomes a black box, a marked row loses its mark.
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

function usedPaletteColours(): string[] {
  const used = new Set<string>();
  for (const file of stylesheets(STYLES)) {
    for (const match of readFileSync(file, 'utf8').matchAll(/var\((--dt-(?:status|row)-[a-z-]+)/g)) used.add(match[1]);
  }
  return [...used].sort();
}

function definedIn(block: string): Set<string> {
  return new Set([...block.matchAll(/^\s*(--dt-(?:status|row)-[a-z-]+)\s*:/gm)].map((match) => match[1]));
}

function rule(sheet: string, selector: string): string {
  const at = sheet.indexOf(`${selector} {`);
  return at < 0 ? '' : sheet.slice(at, sheet.indexOf('}', at));
}

describe('the panel’s status and row colours', () => {
  const palette = readFileSync(PALETTE, 'utf8');
  const darkAt = palette.indexOf(DARK_BLOCK);
  const light = definedIn(palette.slice(0, darkAt));
  const dark = definedIn(palette.slice(darkAt, palette.indexOf('\n}', darkAt)));

  it('finds both palettes and the colours the styles use', () => {
    expect(darkAt).toBeGreaterThan(0);
    expect(usedPaletteColours()).toContain('--dt-status-yellow');
    expect(usedPaletteColours()).toContain('--dt-row-highlighted');
    expect(usedPaletteColours().length).toBeGreaterThanOrEqual(12);
  });

  it.each(usedPaletteColours())('%s is defined for the light and the dark theme', (colour) => {
    expect(light.has(colour)).toBe(true);
    expect(dark.has(colour)).toBe(true);
  });

  it('draws the Highlighted chip in its rows’ own wash and bar', () => {
    const storage = readFileSync(path.join(STYLES, 'panel-storage.css'), 'utf8');
    const row = rule(storage, '.dt-storage-grid .dt-storage-row--highlighted:hover');
    const chip = rule(storage, '.dt-storage-highlight-chip');
    for (const drawn of [row, chip]) {
      expect(drawn).toContain('background: var(--dt-row-highlighted);');
      expect(drawn).toContain('box-shadow: inset 3px 0 0 var(--dt-row-highlighted-bar);');
    }
    expect(chip).toContain('color: var(--dt-text);');
  });

  it('deepens the chip’s wash under the pointer, and leaves its rows’ as it is', () => {
    const storage = readFileSync(path.join(STYLES, 'panel-storage.css'), 'utf8');
    expect(rule(storage, '.dt-storage-highlight-chip:focus-visible')).toContain(
      'background: var(--dt-row-highlighted-hover);',
    );
    expect(storage).toContain('.dt-storage-highlight-chip:hover,\n.dt-storage-highlight-chip:focus-visible {');
    expect(rule(storage, '.dt-storage-grid .dt-storage-row--highlighted:hover')).not.toContain('highlighted-hover');
  });
});
