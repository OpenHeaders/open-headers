/**
 * The wall of the script rooms, said of a module's path: the engine,
 * the runner evaluated inside it and the library a script is given are
 * on a room's thread alone; what a page holds of the room unit to hand
 * a run over and read its result is not; and the worker's text is known
 * by the name the bundler gives the module it was handed.
 */

import { describe, expect, it } from 'vitest';
import {
  isOnRoomThreadAlone,
  isRoomWorkerText,
  ROOM_WORKER_ENTRY,
  ROOM_WORKER_TEXT,
} from '@/bundling/script-room-walls';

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
    `${REPO}/packages/oracle-host-browser/src/live/room-frame-link.ts`,
    `${REPO}/packages/spec-rules/src/engine/lint.ts`,
    `${REPO}/apps/extension/src/offscreen/sandbox.ts`,
    `${REPO}/node_modules/.pnpm/valibot@1.4.2/node_modules/valibot/dist/index.js`,
    `\0${ROOM_WORKER_TEXT}`,
  ])('%s', (moduleId) => {
    expect(isOnRoomThreadAlone(moduleId)).toBe(false);
  });
});

describe("isRoomWorkerText — the module the worker's text is handed in as", () => {
  it('is the name the sandbox page asks for, as the bundler holds a module of its own', () => {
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

  it("is built from the room unit's own worker entry", () => {
    expect(ROOM_WORKER_ENTRY).toBe('@openheaders/script-room/browser/room-worker-entry');
  });
});
