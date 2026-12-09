/**
 * The wall of the script rooms, said of a module's path: the engine,
 * the runner evaluated inside it and the library a script is given are
 * on a room's thread alone; what a page holds of the unit to hand a run
 * over and read its result is not; and the worker's text is known by
 * the name the bundler gives the module it was handed.
 */

import { describe, expect, it } from 'vitest';
import {
  isFrameEntry,
  isOnRoomThreadAlone,
  isRoomWorkerText,
  ROOM_WORKER_ENTRY,
  ROOM_WORKER_TEXT,
} from '../../build/room-walls';
import packageFile from '../../package.json';

const REPO = '/Users/johndoe/open-headers';

describe('isOnRoomThreadAlone — what no page and no service worker may hold', () => {
  it.each([
    `${REPO}/packages/script-room/src/engine/room.ts`,
    `${REPO}/packages/script-room/src/engine/artifact.ts`,
    `${REPO}/packages/script-room/src/engine/built/engine.mjs`,
    `${REPO}/packages/script-room/src/engine/built/engine-bytes.ts`,
    `${REPO}/packages/script-room/src/inside/built/runner-text.ts`,
    `${REPO}/packages/script-room/src/inside/entry.ts`,
    `${REPO}/packages/script-room/src/library/room-functions.ts`,
    `${REPO}/packages/script-room/src/library/built/library-text.ts`,
    'C:\\Users\\johndoe\\open-headers\\packages\\script-room\\src\\engine\\room.ts',
  ])('%s', (moduleId) => {
    expect(isOnRoomThreadAlone(moduleId)).toBe(true);
  });
});

describe('isOnRoomThreadAlone — what a page holds to hand a run over and read its result', () => {
  it.each([
    `${REPO}/packages/script-room/src/threads/threaded-runs.ts`,
    `${REPO}/packages/script-room/src/threads/room-thread.ts`,
    `${REPO}/packages/script-room/src/browser/frame-threads.ts`,
    `${REPO}/packages/script-room/src/browser/frame-link.ts`,
    `${REPO}/packages/script-room/src/browser/sandbox-page.ts`,
    `${REPO}/packages/script-room/src/browser/blob-workers.ts`,
    `${REPO}/packages/script-room/src/run-result.ts`,
    `${REPO}/packages/script-room/src/no-room.ts`,
    `${REPO}/packages/script-room/src/limits.ts`,
    `${REPO}/packages/script-room/build/room-walls.ts`,
    `${REPO}/packages/oracle-host-browser/src/live/room-frame-link.ts`,
    `${REPO}/packages/spec-rules/src/engine/lint.ts`,
    `${REPO}/apps/extension/src/offscreen/sandbox.ts`,
    `${REPO}/apps/web/src/sandbox/sandbox.ts`,
    `${REPO}/apps/desktop/src/renderer/sandbox/room-page.ts`,
    `${REPO}/apps/desktop/src/main/script-sandbox/room-window-link.ts`,
    `${REPO}/apps/desktop/src/preload/sandbox.ts`,
    `${REPO}/node_modules/.pnpm/valibot@1.4.2/node_modules/valibot/dist/index.js`,
    `\0${ROOM_WORKER_TEXT}`,
  ])('%s', (moduleId) => {
    expect(isOnRoomThreadAlone(moduleId)).toBe(false);
  });
});

describe("isRoomWorkerText — the module the worker's text is handed in as", () => {
  it("is the name a frame's script asks for, as the bundler holds a module of its own", () => {
    expect(isRoomWorkerText(`\0${ROOM_WORKER_TEXT}`)).toBe(true);
    expect(isRoomWorkerText(ROOM_WORKER_TEXT)).toBe(true);
  });

  it.each([
    `${REPO}/apps/extension/src/offscreen/sandbox.ts`,
    `${REPO}/packages/script-room/src/browser/room-worker-entry.ts`,
    '\0virtual:whats-new',
    '\0vite/preload-helper.js',
  ])('is not %s', (moduleId) => {
    expect(isRoomWorkerText(moduleId)).toBe(false);
  });
});

describe("isFrameEntry — the one chunk that may carry the worker's text", () => {
  const FRAME = `${REPO}/apps/desktop/src/renderer/sandbox.html`;

  it('is the entry the build named as its frame', () => {
    expect(isFrameEntry(FRAME, FRAME)).toBe(true);
  });

  it('is that entry on Windows, where the build names it with backslashes and the bundler with slashes', () => {
    expect(
      isFrameEntry(
        'D:/a/open-headers/apps/desktop/src/renderer/sandbox.html',
        'D:\\a\\open-headers\\apps\\desktop\\src\\renderer\\sandbox.html',
      ),
    ).toBe(true);
  });

  it.each([`${REPO}/apps/desktop/src/renderer/index.html`, null])('is not %s', (facadeModuleId) => {
    expect(isFrameEntry(facadeModuleId, FRAME)).toBe(false);
  });
});

describe("ROOM_WORKER_ENTRY — what a build bundles into the worker's text", () => {
  it("is the unit's own worker entry, by a door its package has", () => {
    expect(ROOM_WORKER_ENTRY).toBe(`${packageFile.name}/browser/room-worker-entry`);
    expect(Object.keys(packageFile.exports)).toContain('./browser/room-worker-entry');
  });
});
