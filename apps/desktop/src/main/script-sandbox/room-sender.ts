/**
 * Whose message it is — the check the script room's window puts every
 * message of its up channel through before the broker hears it.
 *
 * A message is the room's when it comes from the room's own window,
 * from that window's TOP frame, and that frame is showing the room's
 * page. Another window of the app, a frame inside the room's window,
 * a window that is gone and a page the window was somehow taken to are
 * all strangers: what they send is dropped, unanswered.
 *
 * Structural on purpose — the three facts of a message and the two of
 * a window it reads are all it names, so it is checked without a shell.
 */

import { isOwnPage } from '../bootstrap/navigation-rule';

/** A frame as this check reads it. */
export interface SendingFrame {
  /** The frame it sits in; null for a window's top frame. */
  parent: unknown;
  /** The address of the page the frame shows. */
  url: string;
}

/** A message's sender as this check reads it. */
export interface RoomMessageEvent {
  sender: unknown;
  /** Null where the frame was gone before the message was read. */
  senderFrame: SendingFrame | null;
}

/** The room's window as this check reads it. */
export interface RoomWindow {
  isDestroyed(): boolean;
  webContents: unknown;
}

export function isFromRoom(
  event: RoomMessageEvent,
  room: RoomWindow,
  roomPage: string,
  platform: NodeJS.Platform,
): boolean {
  if (room.isDestroyed() || event.sender !== room.webContents) return false;
  const frame = event.senderFrame;
  if (frame === null || frame.parent !== null) return false;
  return isOwnPage(roomPage, frame.url, platform);
}
