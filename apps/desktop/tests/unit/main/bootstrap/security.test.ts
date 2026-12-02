/**
 * A window's guards, over a stand-in window: every `window.open` is
 * denied, and a navigation or a redirect the window's stated rule does
 * not allow is stopped before it starts — the same rule for both.
 */

import { EventEmitter } from 'node:events';
import type { BrowserWindow } from 'electron';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/main/bootstrap/logger', () => ({
  createLogger: () => ({ error() {}, warn() {}, info() {}, debug() {} }),
}));

import { NOWHERE, ownPageOnly, type WindowNavigationRule } from '@/main/bootstrap/navigation-rule';
import { attachWindowSecurity } from '@/main/bootstrap/security';

const OWN_PAGE = 'file:///Applications/OpenHeaders.app/Contents/Resources/app.asar/out/renderer/index.html';

type OpenHandler = (details: { url: string }) => { action: string };

class FakeWebContents extends EventEmitter {
  openHandler: OpenHandler | null = null;
  setWindowOpenHandler(handler: OpenHandler): void {
    this.openHandler = handler;
  }
}

function guarded(rule: WindowNavigationRule) {
  const webContents = new FakeWebContents();
  // The guards read `webContents` alone; the stand-in is that and nothing else.
  attachWindowSecurity({ webContents } as unknown as BrowserWindow, rule);
  /** Whether the window was stopped from going to `url` by `event`. */
  const stopped = (event: 'will-navigate' | 'will-redirect', url: string): boolean => {
    const preventDefault = vi.fn();
    webContents.emit(event, { preventDefault }, url);
    return preventDefault.mock.calls.length === 1;
  };
  return { webContents, stopped };
}

describe('attachWindowSecurity', () => {
  it('denies every window.open, its own page included', () => {
    const { webContents } = guarded(ownPageOnly(OWN_PAGE));
    expect(webContents.openHandler?.({ url: 'https://openheaders.io/' })).toEqual({ action: 'deny' });
    expect(webContents.openHandler?.({ url: OWN_PAGE })).toEqual({ action: 'deny' });
  });

  it.each(['will-navigate', 'will-redirect'] as const)(
    'on %s lets a workbench window load its own page again and stops it anywhere else',
    (event) => {
      const { stopped } = guarded(ownPageOnly(OWN_PAGE));
      expect(stopped(event, OWN_PAGE)).toBe(false);
      expect(stopped(event, `${OWN_PAGE}#/requests`)).toBe(false);
      expect(stopped(event, 'file:///etc/hosts')).toBe(true);
      expect(stopped(event, 'http://localhost:8137/')).toBe(true);
      expect(stopped(event, 'http://localhost:x@127.0.0.1:8137/')).toBe(true);
      expect(stopped(event, 'https://openheaders.io/')).toBe(true);
    },
  );

  it.each(['will-navigate', 'will-redirect'] as const)(
    "on %s stops the script room's window everywhere, its own page included",
    (event) => {
      const { stopped } = guarded(NOWHERE);
      expect(stopped(event, OWN_PAGE.replace('index.html', 'sandbox.html'))).toBe(true);
      expect(stopped(event, 'file:///etc/hosts')).toBe(true);
      expect(stopped(event, 'http://localhost:8137/')).toBe(true);
    },
  );
});
