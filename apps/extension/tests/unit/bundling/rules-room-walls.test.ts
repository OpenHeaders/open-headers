/**
 * The two walls of the rules' room, said of a module's path: the engine
 * and every way to it are the room's alone, and the room's build holds
 * its entry, the rules unit, installed packages and the bundler's own
 * helpers — no other module of the app.
 */

import { describe, expect, it } from 'vitest';
import { belongsInRulesRoom, holdsRulesEngine } from '@/bundling/rules-room-walls';

const REPO = '/Users/johndoe/open-headers';

describe('holdsRulesEngine — what no page but the room may hold', () => {
  it.each([
    `${REPO}/packages/spec-rules/src/engine/lint.ts`,
    `${REPO}/packages/spec-rules/src/engine/reader.ts`,
    `${REPO}/packages/spec-rules/src/realm/rules-realm.ts`,
    `${REPO}/node_modules/.pnpm/@stoplight+spectral-core@1.24.1/node_modules/@stoplight/spectral-core/dist/index.js`,
    'C:\\Users\\johndoe\\open-headers\\packages\\spec-rules\\src\\engine\\lint.ts',
  ])('%s', (moduleId) => {
    expect(holdsRulesEngine(moduleId)).toBe(true);
  });
});

describe('holdsRulesEngine — what any page may hold', () => {
  it.each([
    `${REPO}/packages/spec-rules/src/finding.ts`,
    `${REPO}/packages/spec-rules/src/host.ts`,
    `${REPO}/packages/spec-rules/src/protocol.ts`,
    `${REPO}/packages/spec-rules/src/received-findings.ts`,
    `${REPO}/packages/oracle-host-browser/src/spec-rules/rules-frame-client.ts`,
    `${REPO}/node_modules/.pnpm/valibot@1.4.2/node_modules/valibot/dist/index.js`,
    `${REPO}/apps/extension/src/host/install-spec-rules.ts`,
  ])('%s', (moduleId) => {
    expect(holdsRulesEngine(moduleId)).toBe(false);
  });
});

describe('belongsInRulesRoom — what the room is built from', () => {
  it.each([
    `${REPO}/apps/extension/spec-rules.html`,
    `${REPO}/apps/extension/src/spec-rules/room.ts`,
    `${REPO}/packages/spec-rules/src/realm/rules-realm.ts`,
    `${REPO}/packages/spec-rules/src/engine/lint.ts`,
    `${REPO}/packages/spec-rules/src/protocol.ts`,
    `${REPO}/node_modules/.pnpm/valibot@1.4.2/node_modules/valibot/dist/index.js`,
    `${REPO}/node_modules/.pnpm/ajv@8.17.1/node_modules/ajv/dist/ajv.js?commonjs-module`,
    '\0vite/preload-helper.js',
    '\0commonjsHelpers.js',
    'vite/modulepreload-polyfill',
    '__vite-browser-external',
    '__vite-browser-external:fs',
    'C:\\Users\\johndoe\\open-headers\\apps\\extension\\src\\spec-rules\\room.ts',
  ])('%s', (moduleId) => {
    expect(belongsInRulesRoom(moduleId)).toBe(true);
  });
});

describe('belongsInRulesRoom — what fails the room’s build', () => {
  it.each([
    `${REPO}/packages/core/src/scripts/runtime.ts`,
    `${REPO}/packages/ui/src/workbench/App.tsx`,
    `${REPO}/packages/oracle-host-browser/src/live/iframe-sandbox-realm.ts`,
    `${REPO}/apps/extension/src/host/install-spec-rules.ts`,
    `${REPO}/apps/extension/src/offscreen/sandbox.ts`,
  ])('%s', (moduleId) => {
    expect(belongsInRulesRoom(moduleId)).toBe(false);
  });
});
