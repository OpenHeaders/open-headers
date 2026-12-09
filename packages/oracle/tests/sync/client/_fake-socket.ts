/**
 * A socket the connection manager can open, read from and close, driven
 * by hand — for the suites that run the manager's real router. Leading
 * underscore so vitest's test glob skips it.
 */

export class FakeSocket {
  readyState = 0;
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  onclose: ((e?: { code?: number; reason?: string }) => void) | null = null;

  constructor(readonly url: string) {}

  send(): void {}

  close(): void {
    this.readyState = 3;
    this.onclose?.({ code: 1000 });
  }

  fireOpen(): void {
    this.readyState = 1;
    this.onopen?.();
  }

  deliver(frame: object): void {
    this.onmessage?.({ data: JSON.stringify(frame) });
  }
}

export interface FakeSockets {
  readonly opened: FakeSocket[];
  /** The manager's socket factory. */
  createSocket(url: string): WebSocket;
  /** The socket dialed for `url`; throws when none was. */
  at(url: string): FakeSocket;
}

export function createFakeSockets(): FakeSockets {
  const opened: FakeSocket[] = [];
  return {
    opened,
    createSocket: (url) => {
      const socket = new FakeSocket(url);
      opened.push(socket);
      // The manager reads only the members the fake carries.
      return socket as unknown as WebSocket;
    },
    at: (url) => {
      const socket = opened.find((candidate) => candidate.url === url);
      if (!socket) throw new Error(`no socket was dialed for ${url}`);
      return socket;
    },
  };
}

export async function until(predicate: () => boolean): Promise<void> {
  for (let i = 0; i < 200; i++) {
    if (predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  throw new Error('until: condition never became true');
}
