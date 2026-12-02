/**
 * Whose message it is on the script room's up channel: the room's own
 * window, its top frame, showing the room's page — and nobody else.
 */

import { describe, expect, it } from 'vitest';
import { isFromRoom, type RoomMessageEvent, type RoomWindow } from '@/main/script-sandbox/room-sender';

const ROOM_PAGE = 'file:///Applications/OpenHeaders.app/Contents/Resources/app.asar/out/renderer/sandbox.html';

function room(destroyed = false): RoomWindow {
  return { isDestroyed: () => destroyed, webContents: { id: 7 } };
}

function fromTopFrame(win: RoomWindow, url = ROOM_PAGE): RoomMessageEvent {
  return { sender: win.webContents, senderFrame: { parent: null, url } };
}

describe('isFromRoom', () => {
  it("takes a message from the room's top frame showing the room's page", () => {
    const win = room();
    expect(isFromRoom(fromTopFrame(win), win, ROOM_PAGE, 'darwin')).toBe(true);
  });

  it('drops a message from another window, whatever page it shows', () => {
    const win = room();
    const other = room();
    expect(isFromRoom(fromTopFrame(other), win, ROOM_PAGE, 'darwin')).toBe(false);
  });

  it("drops a message from a frame inside the room's window", () => {
    const win = room();
    const inner: RoomMessageEvent = { sender: win.webContents, senderFrame: { parent: {}, url: ROOM_PAGE } };
    expect(isFromRoom(inner, win, ROOM_PAGE, 'darwin')).toBe(false);
  });

  it('drops a message whose frame was gone before it was read', () => {
    const win = room();
    expect(isFromRoom({ sender: win.webContents, senderFrame: null }, win, ROOM_PAGE, 'darwin')).toBe(false);
  });

  it('drops a message from a window that is gone', () => {
    const win = room(true);
    expect(isFromRoom(fromTopFrame(win), win, ROOM_PAGE, 'darwin')).toBe(false);
  });

  it.each([
    ['a local file', 'file:///etc/hosts'],
    ['a local port', 'http://localhost:8137/'],
    ['a host written after a name and an @', 'http://localhost:x@127.0.0.1:8137/'],
    ['an outside host', 'https://openheaders.io/'],
    ['the workbench page of the same bundle', ROOM_PAGE.replace('sandbox.html', 'index.html')],
    ['a blank page', 'about:blank'],
  ])("drops a message from the room's own window once it shows %s", (_what, url) => {
    const win = room();
    expect(isFromRoom(fromTopFrame(win, url), win, ROOM_PAGE, 'darwin')).toBe(false);
  });

  it("knows the room's page on Windows by the file it names", () => {
    const page = 'file:///C:/Program%20Files/OpenHeaders/resources/app.asar/out/renderer/sandbox.html';
    const win = room();
    expect(isFromRoom(fromTopFrame(win, page.replace('file:///C:/', 'file:///c:/')), win, page, 'win32')).toBe(true);
    expect(isFromRoom(fromTopFrame(win, page.replace('sandbox.html', 'index.html')), win, page, 'win32')).toBe(false);
  });
});
