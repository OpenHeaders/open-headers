/**
 * Send message — the fixed functions that find the page's own open socket
 * and pass one message on it, or its own open event stream and hand the page
 * one event of it. They run where the socket or the stream was made: the
 * page, a frame inside it, or a dedicated worker of it. So they name their
 * world as `self`, which each of them has.
 *
 * A debugger runs them in turn. The first names the prototype the world's
 * sockets have, or its event streams; the debugger lists what has it, and
 * the next two are called on that list — how many stand open at an address,
 * then the one that does. The last is called on that one object, and checks
 * its address and its state again before it acts: one once found may have
 * closed since.
 *
 * The address and the message are data. The functions are fixed, take no
 * code, and leave nothing behind in the page. Each is whole in itself: it is
 * handed over as its own text.
 */

export interface SocketActConfig {
  url: string;
  /** `server`: the socket sends it. `page`: the page is handed it, as a message of the socket or the stream. */
  to: 'server' | 'page';
  text: string;
  /** `base64`: the message is the bytes `text` spells, handed to the page as the socket's `binaryType` has them. */
  encoding?: 'base64';
  /** Present where the object is an event stream: the event's type, `message` where empty, and its id. */
  event?: { type: string; id: string };
}

/** What the acting function hands back. It ran in the page's world: read it as untrusted. */
export type SocketActOutcome = { done: boolean };

type Listed = ArrayLike<{ url?: unknown; readyState?: unknown } | null | undefined>;

function streamPrototypeFunc(eventStreams: boolean): unknown {
  const world = self as { WebSocket?: { prototype?: unknown }; EventSource?: { prototype?: unknown } };
  const made = eventStreams ? world.EventSource : world.WebSocket;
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
    let bytes: Uint8Array<ArrayBuffer> | undefined;
    if (cfg.encoding === 'base64') {
      const spelled = atob(cfg.text);
      bytes = new Uint8Array(spelled.length);
      for (let at = 0; at < spelled.length; at++) bytes[at] = spelled.charCodeAt(at);
    }
    if (cfg.to === 'server') this.send(bytes === undefined ? cfg.text : bytes);
    else {
      const event = cfg.event;
      this.dispatchEvent(
        new MessageEvent(event === undefined || event.type === '' ? 'message' : event.type, {
          data: bytes === undefined ? cfg.text : this.binaryType === 'arraybuffer' ? bytes.buffer : new Blob([bytes]),
          origin: new URL(this.url).origin,
          lastEventId: event === undefined ? '' : event.id,
        }),
      );
    }
    return { done: true };
  } catch {
    return { done: false };
  }
}

/** The four functions, each as the text a debugger is handed. */
export const SOCKET_SEND_FUNCTIONS = {
  /** Called on a world, with whether its event streams are meant: the prototype its sockets have, or those, or nothing. */
  prototype: String(streamPrototypeFunc),
  /** Called on the list of what has that prototype, with an address: how many stand open there. */
  openCount: String(openSocketCountFunc),
  /** Called on the same list, with the address: the first that stands open there. */
  openOne: String(openSocketFunc),
  /** Called on one socket or stream, with a {@link SocketActConfig}: hands back a {@link SocketActOutcome}. */
  act: String(socketActFunc),
} as const;
