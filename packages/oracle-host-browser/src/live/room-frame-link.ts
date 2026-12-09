/**
 * The frame a page's script rooms live in, as the page holds it — the
 * room unit's link to a frame (`@openheaders/script-room/browser/frame-link`)
 * over the one lifecycle every room a page mounts stands on
 * (`./sandbox-frame`).
 *
 * The frame is mounted at the first thing the page says to it, and what
 * is said meanwhile is delivered in order once the frame says it
 * listens. From the frame's window the page takes what a frame says of
 * a thread and nothing else.
 *
 * A frame that loaded and never said it listens is not the rooms' frame
 * (a page that is not there, a script that never ran): every thread the
 * page asked it to start is told to the page as ended, in the sentence
 * below, so a run reads a fault of the host's side and waits for
 * nothing. The frame is removed, and the next thing said mounts afresh.
 */

import {
  type FrameLink,
  type FromFrame,
  frameListens,
  saidOfThread,
} from '@openheaders/script-room/browser/frame-link';
import { createSandboxFrame, type SandboxFrameSource } from './sandbox-frame';

/** The mounted frame's test id. */
export const ROOM_FRAME_TEST_ID = 'oh-script-rooms-frame';

export const ROOM_FRAME_SILENT = "The script rooms' frame loaded without saying it listens.";

/** A page's link to the frame its rooms' threads live in, mounted from `source` when first spoken to. */
export function roomFrameLink(source: SandboxFrameSource): FrameLink {
  let heard: (message: FromFrame) => void = () => {};

  const frame = createSandboxFrame({
    source,
    testId: ROOM_FRAME_TEST_ID,
    isReady: frameListens,
    notReadyMessage: ROOM_FRAME_SILENT,
    onMessage(data) {
      if (saidOfThread(data)) heard(data);
    },
  });

  return {
    say(message) {
      frame.ensureReady().then(
        () => frame.post(message),
        () => {
          if (message.kind === 'start') heard({ thread: message.thread, kind: 'ended', detail: ROOM_FRAME_SILENT });
        },
      );
    },
    hear(listener) {
      heard = listener;
    },
  };
}
