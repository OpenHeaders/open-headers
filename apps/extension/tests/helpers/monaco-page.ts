/**
 * Test fixture — what Monaco asks of the page while it loads, which
 * jsdom has none of: an answer about the old clipboard commands, an
 * escape for a CSS name, a clipboard, and a media query. Import it for
 * its effect, ahead of anything that brings Monaco with it.
 */

if (typeof document.queryCommandSupported !== 'function') {
  document.queryCommandSupported = () => false;
}

const escapeCssName = (value: string): string => value.replace(/[^a-zA-Z0-9_-]/g, (ch) => `\\${ch}`);

/** Monaco hands it promises it cancels on the next press: each is given a handler, so none is left unhandled. */
class ClipboardItemStandIn {
  constructor(items: Record<string, unknown>) {
    for (const value of Object.values(items)) {
      if (value instanceof Promise) value.catch(() => undefined);
    }
  }
}

for (const scope of [globalThis, window]) {
  if (!('CSS' in scope) || scope.CSS === undefined) {
    Object.defineProperty(scope, 'CSS', { configurable: true, value: { escape: escapeCssName } });
  }
  if (!('ClipboardItem' in scope)) {
    Object.defineProperty(scope, 'ClipboardItem', { configurable: true, value: ClipboardItemStandIn });
  }
}

Object.defineProperty(navigator, 'clipboard', {
  configurable: true,
  value: { write: async () => undefined, writeText: async () => undefined, readText: async () => '' },
});

if (typeof window.matchMedia !== 'function') {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
}
