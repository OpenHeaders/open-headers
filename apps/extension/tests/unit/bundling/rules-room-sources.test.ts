/**
 * The rules' room over a watch session: which modules of its build are
 * files of the app's own, and whether a room built from them is still
 * the room — each file as it was read, so a save of one builds the room
 * again and a save of any other file copies it in.
 */

import { describe, expect, it } from 'vitest';
import {
  type ReadSourceStamp,
  type RoomSources,
  roomSourceFile,
  roomSourcesStand,
  type SourceStamp,
} from '@/bundling/rules-room-sources';

const REPO = '/Users/johndoe/open-headers';
const ROOM_ENTRY = `${REPO}/apps/extension/src/spec-rules/room.ts`;
const ROOM_PAGE = `${REPO}/apps/extension/spec-rules.html`;
const ENGINE = `${REPO}/packages/spec-rules/src/engine/lint.ts`;

describe('roomSourceFile — a file of the app’s own', () => {
  it.each([
    [ROOM_ENTRY, ROOM_ENTRY],
    [ROOM_PAGE, ROOM_PAGE],
    [ENGINE, ENGINE],
    [`${ROOM_PAGE}?html-proxy&index=0.js`, ROOM_PAGE],
    [
      'C:\\Users\\johndoe\\open-headers\\packages\\spec-rules\\src\\protocol.ts',
      'C:\\Users\\johndoe\\open-headers\\packages\\spec-rules\\src\\protocol.ts',
    ],
  ])('%s', (moduleId, file) => {
    expect(roomSourceFile(moduleId)).toBe(file);
  });
});

describe('roomSourceFile — what no save in a session changes', () => {
  it.each([
    `${REPO}/node_modules/.pnpm/valibot@1.4.2/node_modules/valibot/dist/index.js`,
    `${REPO}/node_modules/.pnpm/ajv@8.17.1/node_modules/ajv/dist/ajv.js?commonjs-module`,
    'C:\\Users\\johndoe\\open-headers\\node_modules\\.pnpm\\ajv@8.17.1\\node_modules\\ajv\\dist\\ajv.js',
    '\0vite/preload-helper.js',
    '\0commonjsHelpers.js',
    'vite/modulepreload-polyfill',
    '__vite-browser-external',
    '__vite-browser-external:fs',
  ])('%s', (moduleId) => {
    expect(roomSourceFile(moduleId)).toBeNull();
  });
});

describe('roomSourcesStand', () => {
  const asBuilt: Record<string, SourceStamp> = {
    [ROOM_ENTRY]: { modifiedAt: 1_000, size: 420 },
    [ROOM_PAGE]: { modifiedAt: 2_000, size: 811 },
    [ENGINE]: { modifiedAt: 3_000, size: 2_600 },
  };
  const builtFrom: RoomSources = new Map(Object.entries(asBuilt));

  function disk(changed: Record<string, SourceStamp | null> = {}): ReadSourceStamp {
    const now: Record<string, SourceStamp | null> = { ...asBuilt, ...changed };
    return (file) => now[file] ?? null;
  }

  it('stands while every file is as it was read', () => {
    expect(roomSourcesStand(builtFrom, disk())).toBe(true);
  });

  it('stands whatever else was saved', () => {
    const other = `${REPO}/packages/ui/src/workbench/App.tsx`;
    expect(roomSourcesStand(builtFrom, disk({ [other]: { modifiedAt: 9_000, size: 1 } }))).toBe(true);
  });

  it.each([
    ['saved later', { modifiedAt: 3_500, size: 2_600 }],
    ['put back as an older copy', { modifiedAt: 2_500, size: 2_600 }],
    ['of another length under the same time', { modifiedAt: 3_000, size: 2_601 }],
    ['gone', null],
  ])('does not stand once a file is %s', (_how, stamp) => {
    expect(roomSourcesStand(builtFrom, disk({ [ENGINE]: stamp }))).toBe(false);
  });

  it('a room built from nothing was never built', () => {
    expect(roomSourcesStand(new Map(), disk())).toBe(false);
  });
});
