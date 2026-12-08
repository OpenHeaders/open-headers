/**
 * The Inspect window's page beyond its strip: the window's title names the
 * tab it is on, the Network list waits for a tab while the window holds
 * none, and the page tells its host when it holds an unsaved edit.
 */

import {
  type HeldInspectorWindowApi,
  type HeldInspectorWindowView,
  registerCapability,
  unregisterCapability,
} from '@openheaders/core/capabilities';
import { HeldWindowWaiting } from '@openheaders/ui/panel/components/HeldWindowWaiting';
import { useHeldWindow, useHeldWindowTitle, useHeldWindowUnsaved } from '@openheaders/ui/panel/data/held-window';
import { act, cleanup, render, screen } from '@testing-library/react';
import type React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const OWN_TITLE = 'Open Headers — Inspector';
const onTab = (title: string, host: string) => ({ id: 7, title, host, iconUrl: null });
const ON_DASHBOARD: HeldInspectorWindowView = {
  tab: onTab('Dashboard', 'app.openheaders.io'),
  follow: false,
  stays: null,
  focusedWindowId: null,
};

/** A host that holds the page as an Inspect window, with the view it says now. */
function holdPage(initial: HeldInspectorWindowView | null) {
  let view = initial;
  const listeners = new Set<() => void>();
  const setUnsaved = vi.fn<HeldInspectorWindowApi['setUnsaved']>(async () => ({ ok: true }));
  const api: HeldInspectorWindowApi = {
    get: () => view,
    subscribe(onChange) {
      listeners.add(onChange);
      return () => {
        listeners.delete(onChange);
      };
    },
    setFollow: async () => ({ ok: true }),
    setUnsaved,
  };
  registerCapability('heldInspectorWindow', () => api);
  return {
    setUnsaved,
    /** The host's record changed. */
    say(next: HeldInspectorWindowView | null): void {
      view = next;
      act(() => {
        for (const listener of [...listeners]) listener();
      });
    },
  };
}

/** A page that titles its window as the panel's root does. */
const Page: React.FC = () => {
  useHeldWindowTitle(useHeldWindow()?.view ?? null);
  return null;
};

beforeEach(() => {
  document.title = OWN_TITLE;
});

afterEach(() => {
  cleanup();
  unregisterCapability('heldInspectorWindow');
});

describe('the Inspect window’s title', () => {
  it('names the tab the window is on', () => {
    holdPage(ON_DASHBOARD);
    render(<Page />);

    expect(document.title).toBe('Dashboard — Open Headers');
  });

  it('names the tab the window moves to', () => {
    const host = holdPage(ON_DASHBOARD);
    render(<Page />);

    host.say({ ...ON_DASHBOARD, tab: onTab('Docs', 'docs.openheaders.io') });
    expect(document.title).toBe('Docs — Open Headers');
  });

  it('names a page with no name by its host', () => {
    holdPage({ ...ON_DASHBOARD, tab: onTab('', 'app.openheaders.io') });
    render(<Page />);

    expect(document.title).toBe('app.openheaders.io — Open Headers');
  });

  it('says the window has no tab while it holds none', () => {
    holdPage({ tab: null, follow: true, stays: null, focusedWindowId: null });
    render(<Page />);

    expect(document.title).toBe('No tab to inspect — Open Headers');
  });

  it('is the page’s own for a tab the browser says nothing of', () => {
    holdPage({ ...ON_DASHBOARD, tab: onTab('', '') });
    render(<Page />);

    expect(document.title).toBe(OWN_TITLE);
  });

  it('is the page’s own on a page the host does not hold, and again once its hold ends', () => {
    const host = holdPage(null);
    render(<Page />);
    expect(document.title).toBe(OWN_TITLE);

    host.say(ON_DASHBOARD);
    expect(document.title).toBe('Dashboard — Open Headers');

    host.say(null);
    expect(document.title).toBe(OWN_TITLE);
  });

  it('is the page’s own on a host with no such window', () => {
    render(<Page />);

    expect(document.title).toBe(OWN_TITLE);
  });
});

describe('the Network list’s words while the window holds no tab', () => {
  it('say it waits for a tab, with nothing to press', () => {
    render(<HeldWindowWaiting />);

    const waiting = screen.getByTestId('held-window-waiting');
    expect(waiting.textContent).toBe('Waiting for a tabSwitch to a web page to inspect it.');
    expect(waiting.querySelector('button')).toBeNull();
  });
});

describe('the page’s word that it holds an unsaved edit', () => {
  /** The part of the page that is bound to its tab, as the panel's root says the word. */
  const TabBound: React.FC<{ unsaved: boolean }> = ({ unsaved }) => {
    useHeldWindowUnsaved(unsaved);
    return null;
  };

  it('is said to the host at the page’s mount, and whenever it changes', () => {
    const host = holdPage(ON_DASHBOARD);
    const { rerender } = render(<TabBound unsaved={false} />);
    expect(host.setUnsaved.mock.calls).toEqual([[false]]);

    rerender(<TabBound unsaved />);
    rerender(<TabBound unsaved />);
    expect(host.setUnsaved.mock.calls).toEqual([[false], [true]]);

    rerender(<TabBound unsaved={false} />);
    expect(host.setUnsaved.mock.calls).toEqual([[false], [true], [false]]);
  });

  it('is said anew by the part that mounts again on another tab', () => {
    const host = holdPage(ON_DASHBOARD);
    const { unmount } = render(<TabBound unsaved />);
    unmount();

    render(<TabBound unsaved={false} />);
    expect(host.setUnsaved.mock.calls).toEqual([[true], [false]]);
  });

  it('is not stopped by a host that does not answer', async () => {
    const host = holdPage(ON_DASHBOARD);
    host.setUnsaved.mockRejectedValueOnce(new Error('no background'));

    render(<TabBound unsaved />);
    await act(async () => {});
    expect(host.setUnsaved).toHaveBeenCalledWith(true);
  });

  it('is said to no one on a host with no such window', () => {
    expect(() => render(<TabBound unsaved />)).not.toThrow();
  });
});
