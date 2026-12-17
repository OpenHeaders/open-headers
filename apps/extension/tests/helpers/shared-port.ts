/**
 * The browser's `MessageChannel` where the test window and its relay are one
 * world: ports that take this window's events, as a page's do. Node's own take
 * no event of jsdom's, and jsdom hands an event target of its own out of an
 * event as another object.
 */

class SharedPort {
  onmessage: ((event: MessageEvent) => void) | null = null;
  other: SharedPort | undefined;
  private readonly listeners: [type: string, listener: (event: Event) => void][] = [];

  addEventListener(type: string, listener: (event: Event) => void): void {
    this.listeners.push([type, listener]);
  }

  dispatchEvent(event: Event): boolean {
    for (const [type, listener] of this.listeners) if (type === event.type) listener(event);
    return true;
  }

  /** Heard a task later, by the other port. */
  postMessage(data: unknown): void {
    setTimeout(() => this.other?.onmessage?.(new MessageEvent('message', { data: structuredClone(data) })), 0);
  }
}

class SharedChannel {
  readonly port1 = new SharedPort();
  readonly port2 = new SharedPort();
  constructor() {
    this.port1.other = this.port2;
    this.port2.other = this.port1;
  }
}

/** Puts them in this window; hands back what takes them out. */
export function putSharedPorts(): () => void {
  const { MessageChannel: before } = window;
  Object.assign(window, { MessageChannel: SharedChannel });
  return () => Object.assign(window, { MessageChannel: before });
}
