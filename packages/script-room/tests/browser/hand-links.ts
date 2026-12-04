/**
 * The two ends of a link a case holds by hand: one end the code under
 * test speaks through, with all it said noted and the case saying what
 * the other end would; and both ends joined, so that what one says the
 * other hears as a browser delivers it — copied where it is said, heard
 * in a later step.
 */

import type { FrameLink, FromFrame, PageLink, ToFrame } from '../../src/browser/frame-link';

/** One end of a link: `say` and `hear` as the code under test holds them. */
interface End<Said, Heard> {
  say(message: Said): void;
  hear(listener: (message: Heard) => void): void;
}

export interface HandEnd<Said, Heard> {
  link: End<Said, Heard>;
  /** Everything said through the link, in order. */
  said: Said[];
  /** The case says what the other end would. */
  says(message: Heard): void;
}

export function handEnd<Said, Heard>(): HandEnd<Said, Heard> {
  const said: Said[] = [];
  let listener = (_message: Heard): void => {};
  return {
    said,
    says: (message) => listener(message),
    link: {
      say(message) {
        said.push(message);
      },
      hear(heard) {
        listener = heard;
      },
    },
  };
}

/** The frame as a case's page holds it: the case is the frame. */
export function handFrame(): HandEnd<ToFrame, FromFrame> {
  return handEnd();
}

/** The page as a case's frame holds it: the case is the page. */
export function handPage(): HandEnd<FromFrame, ToFrame> {
  return handEnd();
}

/** What is said is copied where it is said, as a browser does, and heard in a later step. */
export function delivered<Message>(message: Message, listener: (message: Message) => void): void {
  const copy = structuredClone(message);
  queueMicrotask(() => listener(copy));
}

export interface JoinedLinks {
  frame: FrameLink;
  page: PageLink;
}

/** A page and its frame, joined. */
export function joinedLinks(): JoinedLinks {
  let frameHears = (_message: ToFrame): void => {};
  let pageHears = (_message: FromFrame): void => {};
  return {
    frame: {
      say: (message) => delivered(message, (copy) => frameHears(copy)),
      hear(listener) {
        pageHears = listener;
      },
    },
    page: {
      say: (message) => delivered(message, (copy) => pageHears(copy)),
      hear(listener) {
        frameHears = listener;
      },
    },
  };
}
