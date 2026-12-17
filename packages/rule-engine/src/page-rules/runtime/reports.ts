/**
 * What the page's rules tell the background: that one acted, and the side of
 * what it did the network never saw. Both go by the script's port to the relay;
 * on a tab in the debugger a fire goes by the debugger's binding instead.
 */

import { OH_BINDING } from '../types';
import { absoluteUrl } from './gates';
import type { Relay } from './relay';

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

export function createReports({ tell }: Pick<Relay, 'tell'>): Reports {
  // Held here once taken: a page that puts its own function under the name
  // later is not handed the fires.
  let binding: Binding | undefined;

  return {
    fire(ruleUid, url, kind) {
      const fire = { ruleUid, url: absoluteUrl(url), t: Date.now() };
      if (!binding) {
        tell({ type: 'tabFire', ...fire });
        return;
      }
      try {
        binding(JSON.stringify({ ...fire, kind }));
      } catch {
        /* the debugger left */
      }
    },
    captureReply: (capture) => tell({ type: 'tabResponseOverride', ...capture, url: absoluteUrl(capture.url) }),
    captureRequest: (capture) => tell({ type: 'tabRequestOverride', ...capture, url: absoluteUrl(capture.url) }),
    captureMessage: (capture) => tell({ type: 'tabMessageCapture', ...capture }),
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
