/**
 * Test fixture — a ResizeObserver that never reports. antd's menus and
 * a split's panes ask for one; jsdom has none, and lays nothing out.
 * Import it for its effect.
 */

if (!('ResizeObserver' in globalThis)) {
  Object.defineProperty(globalThis, 'ResizeObserver', {
    configurable: true,
    value: class ResizeObserverStandIn implements ResizeObserver {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    },
  });
}
