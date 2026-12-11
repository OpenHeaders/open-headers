/**
 * Send message — the fixed functions that find the page's own open socket
 * and pass one message on it. They run where the socket was made: the page,
 * a frame inside it, or a dedicated worker of it. So they name their world
 * as `self`, which each of them has.
 *
 * A debugger runs them in turn. The first names the prototype the world's
 * sockets have; the debugger lists what has it, and the next two are called
 * on that list — how many stand open at an address, then the one that does.
 * The last is called on that one socket, and checks its address and its
 * state again before it acts: a socket once found may have closed since.
 *
 * The address and the message are data. The functions are fixed, take no
 * code, and leave nothing behind in the page. Each is whole in itself: it is
 * handed over as its own text.
 */

export interface SocketActConfig {
  url: string;
  /** `server`: the socket sends the text. `page`: the page is handed it, as a message of the socket. */
  to: 'server' | 'page';
  text: string;
}

/** What the acting function hands back. It ran in the page's world: read it as untrusted. */
export type SocketActOutcome = { done: boolean };

type Listed = ArrayLike<{ url?: unknown; readyState?: unknown } | null | undefined>;

function socketPrototypeFunc(): unknown {
  const made = (self as { WebSocket?: { prototype?: unknown } }).WebSocket;
  return made ? made.prototype : undefined;
}

function openSocketCountFunc(this: Listed, url: string): number {
  let open = 0;
  for (let at = 0; at < this.length; at++) {
    try {
      const one = this[at];
      if (one && one.url === url && one.readyState === 1) open++;
    } catch {
      // The page may have put anything on what it made: one that cannot be read is not counted.
    }
  }
  return open;
}

function openSocketFunc(this: Listed, url: string): unknown {
  for (let at = 0; at < this.length; at++) {
    try {
      const one = this[at];
      if (one && one.url === url && one.readyState === 1) return one;
    } catch {
      // As above: one that cannot be read is not the one.
    }
  }
  return undefined;
}

function socketActFunc(this: WebSocket, cfg: SocketActConfig): SocketActOutcome {
  // Where the page hid its real socket this is the page's stand-in: whatever it does, the answer is one of the two.
  try {
    if (this.url !== cfg.url || this.readyState !== 1) return { done: false };
    if (cfg.to === 'server') this.send(cfg.text);
    else this.dispatchEvent(new MessageEvent('message', { data: cfg.text, origin: new URL(this.url).origin }));
    return { done: true };
  } catch {
    return { done: false };
  }
}

/** The four functions, each as the text a debugger is handed. */
export const SOCKET_SEND_FUNCTIONS = {
  /** Called on a world: the prototype its sockets have, or nothing. */
  prototype: String(socketPrototypeFunc),
  /** Called on the list of what has that prototype, with an address: how many stand open there. */
  openCount: String(openSocketCountFunc),
  /** Called on the same list, with the address: the first that stands open there. */
  openOne: String(openSocketFunc),
  /** Called on one socket, with a {@link SocketActConfig}: hands back a {@link SocketActOutcome}. */
  act: String(socketActFunc),
} as const;
