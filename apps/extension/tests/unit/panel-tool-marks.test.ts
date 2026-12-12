/**
 * The panel's tool badges — "Bi" on the buttons that make a Browser
 * Interceptor rule, "api" on the one that makes an API request — are
 * drawn by the stylesheet as masks. Each mask is the drawing of its icon
 * in `shared/icons`, and both take one format: 13 px, the muted grey at
 * rest, the product's blue under the pointer.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const UI = path.resolve(__dirname, '../../../../packages/ui/src');
const palette = readFileSync(path.join(UI, 'panel/styles/panel-surface.css'), 'utf8');
const toolbar = readFileSync(path.join(UI, 'panel/styles/panel-toolbar.css'), 'utf8');
const DARK_BLOCK = "[data-theme='dark'] {";

function icon(name: string): string {
  return readFileSync(path.join(UI, 'shared/icons', `${name}.tsx`), 'utf8');
}

function mask(name: string): string {
  return palette.match(new RegExp(`${name}:\\s*(url\\("[^"]+"\\));`))?.[1] ?? '';
}

function rule(selector: string): string {
  const at = toolbar.indexOf(`${selector} {`);
  return at < 0 ? '' : toolbar.slice(at, toolbar.indexOf('}', at));
}

describe('the panel’s tool badges', () => {
  it('draws "Bi" as the interceptor’s icon draws it', () => {
    const letters = icon('RequestRulesIcon').match(/\n\s+d="([^"]+)"/)?.[1] ?? '';
    expect(letters.length).toBeGreaterThan(40);
    expect(mask('--dt-bi-mark')).toContain(`d='${letters}'`);
  });

  it('draws "api" as the API Requests icon draws it', () => {
    const letters = [...icon('ApiRequestsIcon').matchAll(/'(M[\d.][^']+)'/g)].map((found) => found[1]).join('');
    expect(letters.length).toBeGreaterThan(400);
    expect(mask('--dt-api-mark')).toContain(`d='${letters}'`);
  });

  it('crops both to the tile, as the icons do', () => {
    for (const name of ['--dt-bi-mark', '--dt-api-mark']) expect(mask(name)).toContain("viewBox='1.25 1.25 13.5 13.5'");
  });

  it('gives both buttons one format: 13 px, grey at rest, the product’s blue under the pointer', () => {
    const rest = rule('.dt-btn--oh::before,\n.dt-btn--api::before');
    expect(rest).toContain('width: 13px;');
    expect(rest).toContain('height: 13px;');
    expect(rest).toContain('background: var(--dt-text-muted);');
    expect(rest).toContain('\n  -webkit-mask: var(--dt-bi-mark) ');
    expect(rest).toContain('\n  mask: var(--dt-bi-mark) ');
    // The rule of its own, after the one both share.
    const own = rule('\n\n.dt-btn--api::before');
    expect(own).toContain('\n  -webkit-mask-image: var(--dt-api-mark);');
    expect(own).toContain('\n  mask-image: var(--dt-api-mark);');
    const woken = rule('.dt-btn--oh:hover:not(:disabled)::before,\n.dt-btn--api:hover:not(:disabled)::before');
    expect(woken).toContain('background: var(--dt-brand);');
  });

  it('draws the badge that stands in a line of text as "Bi" too, in the same grey', () => {
    const inline = rule('\n.dt-oh-mark');
    expect(inline).toContain('background: var(--dt-text-muted);');
    expect(inline).toContain('\n  -webkit-mask: var(--dt-bi-mark) ');
    expect(inline).toContain('\n  mask: var(--dt-bi-mark) ');
  });

  it('defines the product’s blue for the light and the dark theme', () => {
    const darkAt = palette.indexOf(DARK_BLOCK);
    expect(darkAt).toBeGreaterThan(0);
    expect(palette.slice(0, darkAt)).toMatch(/^\s*--dt-brand:\s*#4a7fe8;/m);
    expect(palette.slice(darkAt, palette.indexOf('\n}', darkAt))).toMatch(/^\s*--dt-brand:\s*#5890ff;/m);
  });
});
