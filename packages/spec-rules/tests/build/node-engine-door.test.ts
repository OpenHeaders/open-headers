/**
 * The unit's door to the rules engine as one file for Node: it names
 * the file the writer writes, and what a host imports through it is the
 * engine a room is handed.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { NODE_ENGINE_FILE, NODE_ENGINE_FOLDER } from '../../build/node-engine.mjs';
import type { RulesEngine } from '../../src/realm/rules-realm';

type TheDoorIsAnEngine = typeof import('@openheaders/spec-rules/node-engine') extends RulesEngine ? true : never;

describe("the unit's door to the rules engine for Node", () => {
  it('names the file the writer writes', () => {
    const manifest: { exports: Record<string, { default: string }> } = JSON.parse(
      readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
    );
    const door = manifest.exports['./node-engine'].default;
    expect(fileURLToPath(new URL(`../../${door}`, import.meta.url))).toBe(join(NODE_ENGINE_FOLDER, NODE_ENGINE_FILE));
  });

  it('is typed as the engine a room is handed', () => {
    const theDoorIsAnEngine: TheDoorIsAnEngine = true;
    expect(theDoorIsAnEngine).toBe(true);
  });
});
