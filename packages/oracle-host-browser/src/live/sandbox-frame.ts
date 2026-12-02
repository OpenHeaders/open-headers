/**
 * A hidden sandboxed frame of a page — the one lifecycle every room a
 * page mounts stands on: the script sandbox (`iframe-sandbox-transport`)
 * and the rules' room (`../spec-rules/rules-frame-client`).
 *
 * `ensureReady` mounts the frame on the first call, hidden and with
 * `sandbox="allow-scripts"` (a unique opaque origin that is the frame's
 * own, however its document was delivered), and resolves when the room
 * inside says it listens. `post` delivers one message into it, `close`
 * removes the element so the next call mounts afresh. A message is
 * taken from the mounted frame's window alone — another frame's post
 * reaches nobody.
 *
 * Readiness is bounded: a frame has no exit, but it has `load` — the
 * document it went to has settled, the browser's own error page
 * included. A frame that loaded and still says nothing within the grace
 * is not the room (a wrong or unreachable page, a script that never
 * ran); `ensureReady` rejects with the owner's sentence, the frame is
 * removed, and the next call mounts afresh.
 */

/** How long a loaded frame may stay silent before it is not the room —
 *  a room speaks at the end of its own script, so a loaded document that
 *  has not spoken by then never will. */
export const SANDBOX_READY_GRACE_MS = 2_000;

/** What the frame mounts: a page by URL, or a self-contained document inline. */
export type SandboxFrameSource = { src: string } | { srcdoc: string };

export interface SandboxFrameOptions {
  source: SandboxFrameSource;
  /** The mounted element's test id — the e2e gates find the room by it. */
  testId: string;
  /** Whether a message from the frame is its room saying it listens. */
  isReady(data: unknown): boolean;
  /** What `ensureReady` rejects with when a loaded frame stays silent. */
  notReadyMessage: string;
  /** Every other message from the mounted frame's window. */
  onMessage(data: unknown): void;
}

export interface SandboxFrame {
  ensureReady(): Promise<void>;
  post(message: unknown): void;
  close(): void;
}

export function createSandboxFrame(options: SandboxFrameOptions): SandboxFrame {
  let iframe: HTMLIFrameElement | null = null;
  let ready: Promise<void> | null = null;
  let resolveReady: (() => void) | null = null;
  let rejectReady: ((error: Error) => void) | null = null;
  let graceTimer: ReturnType<typeof setTimeout> | null = null;

  const clearGrace = (): void => {
    if (graceTimer !== null) clearTimeout(graceTimer);
    graceTimer = null;
  };

  const listener = (event: MessageEvent): void => {
    if (iframe === null || event.source !== iframe.contentWindow) return;
    if (options.isReady(event.data)) {
      clearGrace();
      resolveReady?.();
      resolveReady = null;
      rejectReady = null;
      return;
    }
    options.onMessage(event.data);
  };

  const unmount = (): void => {
    clearGrace();
    window.removeEventListener('message', listener);
    iframe?.remove();
    iframe = null;
    ready = null;
    resolveReady = null;
    rejectReady = null;
  };

  // The frame settled on a document; a room speaks by the end of its own
  // script, so a still-silent frame after the grace is dead.
  const onLoad = (): void => {
    if (rejectReady === null || graceTimer !== null) return;
    graceTimer = setTimeout(() => {
      const reject = rejectReady;
      unmount();
      reject?.(new Error(options.notReadyMessage));
    }, SANDBOX_READY_GRACE_MS);
  };

  return {
    ensureReady() {
      if (ready !== null) return ready;
      ready = new Promise<void>((resolve, reject) => {
        resolveReady = resolve;
        rejectReady = reject;
        window.addEventListener('message', listener);
        const element = document.createElement('iframe');
        element.setAttribute('sandbox', 'allow-scripts');
        if ('srcdoc' in options.source) {
          element.srcdoc = options.source.srcdoc;
        } else {
          element.src = options.source.src;
        }
        element.hidden = true;
        element.setAttribute('aria-hidden', 'true');
        element.setAttribute('data-testid', options.testId);
        element.addEventListener('load', onLoad);
        document.body.appendChild(element);
        iframe = element;
      });
      return ready;
    },
    post(message) {
      iframe?.contentWindow?.postMessage(message, '*');
    },
    close() {
      unmount();
    },
  };
}
