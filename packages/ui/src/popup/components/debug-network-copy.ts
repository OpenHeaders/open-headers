import type { MessageKey } from '@openheaders/i18n';
import { isMac } from '@openheaders/ui/shared/platform';

export interface DevtoolsShortcut {
  keys: string[];
  platform: string;
}

/**
 * Which inspector the browser ships. Safari's is Web Inspector: its own
 * name, its own menu path (Develop → Show Web Inspector), no internal-page
 * scheme to warn about, and an extension tab that sits among the built-in
 * ones with no marker or overflow.
 */
export type InspectorKind = 'devtools' | 'web-inspector';

/**
 * Whose developer tools they are. Each family has its own menu path to
 * them, its own tabs beside an extension's, and its own way of naming an
 * extension's tab: only Chromium's carries the mark the panel's title adds.
 */
export type BrowserFamily = 'chromium' | 'firefox' | 'safari';

export interface BrowserCopy {
  name: string;
  shortcut: DevtoolsShortcut;
  alternative: string;
  inspector: InspectorKind;
  family: BrowserFamily;
  /** What the addresses of the browser's own pages begin with; none where the guide says it another way. */
  internalPages?: string;
  menuHintKey?: MessageKey;
}

export function detectBrowser(): BrowserCopy {
  const ua = navigator.userAgent;
  const isFirefox = /Firefox/.test(ua);
  const isEdge = /Edg\//.test(ua);
  const isSafari = !isFirefox && /Safari/.test(ua) && !/Chrome|Chromium/.test(ua);

  const macShortcut: DevtoolsShortcut = { keys: ['⌘', '⌥', 'I'], platform: 'macOS' };
  const pcShortcut: DevtoolsShortcut = { keys: ['Ctrl', 'Shift', 'I'], platform: 'Windows / Linux' };
  const shortcut = isMac ? macShortcut : pcShortcut;

  if (isFirefox) {
    return {
      name: 'Firefox',
      shortcut,
      alternative: 'F12',
      inspector: 'devtools',
      family: 'firefox',
      internalPages: 'about:',
    };
  }
  if (isSafari) {
    return {
      name: 'Safari',
      shortcut: macShortcut,
      alternative: 'F12',
      inspector: 'web-inspector',
      family: 'safari',
      menuHintKey: 'popup.debug.menuHintSafari',
    };
  }
  if (isEdge) {
    return {
      name: 'Edge',
      shortcut,
      alternative: 'F12',
      inspector: 'devtools',
      family: 'chromium',
      internalPages: 'edge://',
    };
  }
  return {
    name: 'Chrome',
    shortcut,
    alternative: 'F12',
    inspector: 'devtools',
    family: 'chromium',
    internalPages: 'chrome://',
  };
}
