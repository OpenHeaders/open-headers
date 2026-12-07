/**
 * `cdp-tab-document` — "this tab holds a new page the debugger may
 * enter": only a main-frame commit at a trackable address is reported.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const { committed } = vi.hoisted(() => {
  const listeners = new Set<(details: chrome.webNavigation.WebNavigationTransitionCallbackDetails) => void>();
  return {
    committed: {
      listeners,
      addListener: (l: (details: chrome.webNavigation.WebNavigationTransitionCallbackDetails) => void): void =>
        void listeners.add(l),
      removeListener: (l: (details: chrome.webNavigation.WebNavigationTransitionCallbackDetails) => void): void =>
        void listeners.delete(l),
    },
  };
});

const api = vi.hoisted(() => ({ webNavigation: null as { onCommitted: unknown } | null }));

vi.mock('@utils/browser-api.js', () => api);
vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { startCdpTabDocument } from '@/background/correlator-host/cdp-tab-document';

function commit(tabId: number, frameId: number, url: string): void {
  const details = { tabId, frameId, url } as chrome.webNavigation.WebNavigationTransitionCallbackDetails;
  for (const listener of [...committed.listeners]) listener(details);
}

describe('startCdpTabDocument', () => {
  let onDocument: ReturnType<typeof vi.fn<(tabId: number) => void>>;

  beforeEach(() => {
    committed.listeners.clear();
    api.webNavigation = { onCommitted: committed };
    onDocument = vi.fn<(tabId: number) => void>();
  });

  it('a main-frame commit at a web address is reported', () => {
    startCdpTabDocument({ onDocument });
    commit(5, 0, 'https://openheaders.io/docs');
    expect(onDocument).toHaveBeenCalledTimes(1);
    expect(onDocument).toHaveBeenCalledWith(5);
  });

  it('a reload commits again and is reported again', () => {
    startCdpTabDocument({ onDocument });
    commit(5, 0, 'https://openheaders.io/');
    commit(5, 0, 'https://openheaders.io/');
    expect(onDocument).toHaveBeenCalledTimes(2);
  });

  it('a sub-frame commit is not reported', () => {
    startCdpTabDocument({ onDocument });
    commit(5, 7, 'https://app.openheaders.io/frame');
    expect(onDocument).not.toHaveBeenCalled();
  });

  it.each(['chrome://version/', 'chrome-extension://abc/workbench.html', 'about:blank', ''])(
    'a commit at %j is not reported',
    (url) => {
      startCdpTabDocument({ onDocument });
      commit(5, 0, url);
      expect(onDocument).not.toHaveBeenCalled();
    },
  );

  it('dispose stops the reports', () => {
    const observer = startCdpTabDocument({ onDocument });
    observer.dispose();
    commit(5, 0, 'https://openheaders.io/');
    expect(onDocument).not.toHaveBeenCalled();
  });

  it('with no navigation API it is inert', () => {
    api.webNavigation = null;
    const observer = startCdpTabDocument({ onDocument });
    commit(5, 0, 'https://openheaders.io/');
    expect(onDocument).not.toHaveBeenCalled();
    expect(() => observer.dispose()).not.toThrow();
  });
});
