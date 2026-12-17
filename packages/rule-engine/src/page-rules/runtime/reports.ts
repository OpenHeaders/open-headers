/**
 * What the page's rules tell the background: that one acted, and the side of
 * what it did the network never saw. The fire bridge (an isolated-world content
 * script) hands on what is posted; on a tab in the debugger a fire goes by the
 * debugger's binding instead, where the page cannot see it.
 */

import { OH_BINDING } from '../types';
import { absoluteUrl } from './gates';

export interface HeaderPair {
  name: string;
  value: string;
}

/** One side of a reply: what the server sent, or what the page was handed. */
export interface ReplySide {
  statusCode: number;
  statusText: string;
  headers: HeaderPair[];
  body: { content: string; encoding: '' };
}

export interface RequestSide {
  method: string;
  body: { content: string; encoding: '' };
}

interface Capture {
  ruleUid: string;
  /** As the page wrote it; made absolute on its way out. */
  url: string;
}

export interface ReplyCapture extends Capture {
  method: string;
  /** When the request started: what joins the capture to its row. */
  startedAt: number;
  served: ReplySide;
  original?: ReplySide;
}

export interface RequestCapture extends Capture {
  method: string;
  startedAt: number;
  sent: RequestSide;
  original: RequestSide;
}

/** One message of a socket or a stream a rule acted on. */
export interface MessageCapture extends Capture {
  t: number;
  direction: 'send' | 'receive';
  op: 'replaced' | 'dropped' | 'injected';
  eventName?: string;
  original?: string;
  delivered?: string;
}

export interface Reports {
  fire(ruleUid: string, url: string, kind: string): void;
  captureReply(capture: ReplyCapture): void;
  captureRequest(capture: RequestCapture): void;
  captureMessage(capture: MessageCapture): void;
  /** Whether the tab is in the debugger now. */
  setDebugged(debugged: boolean): void;
}

type Binding = (payload: string) => void;

export function createReports(): Reports {
  // Held here once taken: a page that puts its own function under the name
  // later is not handed the fires.
  let binding: Binding | undefined;

  /** A report never stands in the page's way. */
  const post = (message: object): void => {
    try {
      window.postMessage(message, '*');
    } catch {
      /* not cloneable, or the page is going away */
    }
  };

  return {
    fire(ruleUid, url, kind) {
      const fire = { ruleUid, url: absoluteUrl(url), kind, t: Date.now() };
      if (!binding) {
        post({ __ohFire: true, ...fire });
        return;
      }
      try {
        binding(JSON.stringify(fire));
      } catch {
        /* the debugger left */
      }
    },
    captureReply: (capture) => post({ __ohResponseCapture: true, ...capture, url: absoluteUrl(capture.url) }),
    captureRequest: (capture) => post({ __ohRequestCapture: true, ...capture, url: absoluteUrl(capture.url) }),
    captureMessage: (capture) => post({ __ohMessageCapture: true, ...capture }),
    setDebugged(debugged) {
      if (!debugged) {
        binding = undefined;
        return;
      }
      const global = (window as unknown as Record<string, unknown>)[OH_BINDING];
      if (!binding && typeof global === 'function') binding = global as Binding;
    },
  };
}
