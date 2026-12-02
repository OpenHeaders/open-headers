/**
 * A page with frames, faked — the package runs no jsdom. `document`
 * makes iframes that record what was set on them and what was posted
 * into them; `window` keeps the page's message listeners, and
 * `dispatch` delivers a message as coming from a given window.
 */

export interface FakeIframe {
  src: string;
  srcdoc: string;
  hidden: boolean;
  attributes: Record<string, string>;
  contentWindow: { postMessage: (message: unknown, target: string) => void; posted: unknown[] };
  removed: boolean;
  setAttribute(name: string, value: string): void;
  addEventListener(type: string, listener: () => void): void;
  remove(): void;
  /** The frame settled on a document — the browser's `load`. */
  load(): void;
}

type MessageListener = (event: { source: unknown; data: unknown }) => void;

export interface FakeFrameDom {
  /** Every iframe the page made, in order. */
  created: FakeIframe[];
  /** Every iframe put into the page's body, in order. */
  appended: FakeIframe[];
  listenerCount(): number;
  dispatch(source: unknown, data: unknown): void;
  uninstall(): void;
}

function makeIframe(): FakeIframe {
  const posted: unknown[] = [];
  const loadListeners: Array<() => void> = [];
  return {
    src: '',
    srcdoc: '',
    hidden: false,
    attributes: {},
    contentWindow: { posted, postMessage: (message) => posted.push(message) },
    removed: false,
    setAttribute(name, value) {
      this.attributes[name] = value;
    },
    addEventListener(type, listener) {
      if (type === 'load') loadListeners.push(listener);
    },
    remove() {
      this.removed = true;
    },
    load() {
      for (const listener of loadListeners) listener();
    },
  };
}

export function installFakeFrameDom(): FakeFrameDom {
  const created: FakeIframe[] = [];
  const appended: FakeIframe[] = [];
  const listeners = new Set<MessageListener>();
  Object.assign(globalThis, {
    document: {
      createElement: (tag: string) => {
        if (tag !== 'iframe') throw new Error(`unexpected element ${tag}`);
        const element = makeIframe();
        created.push(element);
        return element;
      },
      body: { appendChild: (element: FakeIframe) => appended.push(element) },
    },
    window: {
      addEventListener: (type: string, listener: MessageListener) => {
        if (type === 'message') listeners.add(listener);
      },
      removeEventListener: (type: string, listener: MessageListener) => {
        if (type === 'message') listeners.delete(listener);
      },
    },
  });
  return {
    created,
    appended,
    listenerCount: () => listeners.size,
    dispatch(source, data) {
      for (const listener of [...listeners]) listener({ source, data });
    },
    uninstall() {
      Reflect.deleteProperty(globalThis, 'document');
      Reflect.deleteProperty(globalThis, 'window');
    },
  };
}
