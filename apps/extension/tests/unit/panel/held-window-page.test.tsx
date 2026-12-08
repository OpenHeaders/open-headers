/**
 * The Inspect window's page beyond its strip: the window's title names the
 * tab it is on, and the Network list waits for a tab while the window holds
 * none.
 */

import {
  type HeldInspectorWindowApi,
  type HeldInspectorWindowView,
  registerCapability,
  unregisterCapability,
} from '@openheaders/core/capabilities';
import { HeldWindowWaiting } from '@openheaders/ui/panel/components/HeldWindowWaiting';
import { useHeldWindow, useHeldWindowTitle } from '@openheaders/ui/panel/data/held-window';
import { act, cleanup, render, screen } from '@testing-library/react';
import type React from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const OWN_TITLE = 'Open Headers — Inspector';
const ON_DASHBOARD: HeldInspectorWindowView = {
  tab: { title: 'Dashboard', host: 'app.openheaders.io' },
  follow: false,
  frontPassedOver: false,
};

/** A host that holds the page as an Inspect window, with the view it says now. */
function holdPage(initial: HeldInspectorWindowView | null) {
  let view = initial;
  const listeners = new Set<() => void>();
  const api: HeldInspectorWindowApi = {
    get: () => view,
    subscribe(onChange) {
      listeners.add(onChange);
      return () => {
        listeners.delete(onChange);
      };
    },
    setFollow: async () => ({ ok: true }),
  };
  registerCapability('heldInspectorWindow', () => api);
  return {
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

    host.say({ ...ON_DASHBOARD, tab: { title: 'Docs', host: 'docs.openheaders.io' } });
    expect(document.title).toBe('Docs — Open Headers');
  });

  it('names a page with no name by its host', () => {
    holdPage({ ...ON_DASHBOARD, tab: { title: '', host: 'app.openheaders.io' } });
    render(<Page />);

    expect(document.title).toBe('app.openheaders.io — Open Headers');
  });

  it('says the window has no tab while it holds none', () => {
    holdPage({ tab: null, follow: true, frontPassedOver: false });
    render(<Page />);

    expect(document.title).toBe('No tab to inspect — Open Headers');
  });

  it('is the page’s own for a tab the browser says nothing of', () => {
    holdPage({ ...ON_DASHBOARD, tab: { title: '', host: '' } });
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
    expect(waiting.textContent).toBe('Waiting for a tabBring a web page in front to inspect it.');
    expect(waiting.querySelector('button')).toBeNull();
  });
});
