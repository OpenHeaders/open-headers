/**
 * The rules' room page — which manifests serve it as a sandboxed page:
 * the Chrome and the Edge manifest as shipped, never the Firefox or the
 * Safari one; and a manifest of any other shape names none.
 */

import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { manifestNamesRulesRoom, RULES_ROOM_PAGE } from '@/spec-rules/rules-room-page';

const EXTENSION_ROOT = path.resolve(__dirname, '../../..');

function shippedManifest(browser: string): unknown {
  return JSON.parse(fs.readFileSync(path.join(EXTENSION_ROOT, 'manifests', browser, 'manifest.json'), 'utf8'));
}

describe('manifestNamesRulesRoom', () => {
  it.each([
    ['chrome', true],
    ['edge', true],
    ['firefox', false],
    ['safari', false],
  ])('the %s manifest as shipped: %s', (browser, named) => {
    expect(manifestNamesRulesRoom(shippedManifest(browser))).toBe(named);
  });

  it('the page it names exists beside the manifests', () => {
    expect(fs.existsSync(path.join(EXTENSION_ROOT, RULES_ROOM_PAGE))).toBe(true);
  });

  it.each([
    ['no sandbox block', {}],
    ['another sandboxed page alone', { sandbox: { pages: ['sandbox.html'] } }],
    ['a sandbox block with no pages', { sandbox: {} }],
    ['pages that are not a list', { sandbox: { pages: RULES_ROOM_PAGE } }],
    ['a sandbox that is not a block', { sandbox: RULES_ROOM_PAGE }],
    ['no manifest', null],
    ['a text', RULES_ROOM_PAGE],
  ])('names none in %s', (_shape, manifest) => {
    expect(manifestNamesRulesRoom(manifest)).toBe(false);
  });

  it('names it beside any other sandboxed page', () => {
    expect(manifestNamesRulesRoom({ sandbox: { pages: ['sandbox.html', RULES_ROOM_PAGE] } })).toBe(true);
  });
});
