/**
 * HeldWindowStrip — in the Inspect window, the line under the toolbar that
 * names the tab the window is on and holds its Follow switch; nothing on a
 * page the host does not hold, and nothing on a host with no such window.
 */

import {
  type HeldInspectorWindowApi,
  type HeldInspectorWindowView,
  registerCapability,
  unregisterCapability,
} from '@openheaders/core/capabilities';
import { HeldWindowStrip } from '@openheaders/ui/panel/components/HeldWindowStrip';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const FOLLOW = 'Follow the tab in front';
const ON_DASHBOARD: HeldInspectorWindowView = {
  tab: { title: 'Dashboard', host: 'app.openheaders.io' },
  follow: false,
};

/** A host that holds the page as an Inspect window, with the view it says now. */
function holdPage(initial: HeldInspectorWindowView | null) {
  let view = initial;
  const listeners = new Set<() => void>();
  const setFollow = vi.fn<HeldInspectorWindowApi['setFollow']>(async () => ({ ok: true }));
  const api: HeldInspectorWindowApi = {
    get: () => view,
    subscribe(onChange) {
      listeners.add(onChange);
      return () => {
        listeners.delete(onChange);
      };
    },
    setFollow,
  };
  registerCapability('heldInspectorWindow', () => api);
  return {
    setFollow,
    /** The host's record changed. */
    say(next: HeldInspectorWindowView | null): void {
      view = next;
      act(() => {
        for (const listener of [...listeners]) listener();
      });
    },
  };
}

afterEach(() => {
  cleanup();
  unregisterCapability('heldInspectorWindow');
});

describe('HeldWindowStrip', () => {
  it('names the tab the window is on and its host, with the Follow switch off', () => {
    holdPage(ON_DASHBOARD);
    render(<HeldWindowStrip />);

    const tab = screen.getByTestId('held-window-tab');
    expect(tab.textContent).toBe('Dashboardapp.openheaders.io');
    expect(screen.getByText(FOLLOW)).toBeTruthy();
    expect(screen.getByRole('switch', { name: FOLLOW }).getAttribute('aria-checked')).toBe('false');
  });

  it('shows the switch on while the window follows', () => {
    holdPage({ ...ON_DASHBOARD, follow: true });
    render(<HeldWindowStrip />);

    expect(screen.getByRole('switch', { name: FOLLOW }).getAttribute('aria-checked')).toBe('true');
  });

  it('a press asks the host, and the switch turns when the host says so', () => {
    const host = holdPage(ON_DASHBOARD);
    render(<HeldWindowStrip />);

    fireEvent.click(screen.getByRole('switch', { name: FOLLOW }));
    expect(host.setFollow).toHaveBeenCalledWith(true);
    expect(screen.getByRole('switch', { name: FOLLOW }).getAttribute('aria-checked')).toBe('false');

    host.say({ ...ON_DASHBOARD, follow: true });
    expect(screen.getByRole('switch', { name: FOLLOW }).getAttribute('aria-checked')).toBe('true');

    fireEvent.click(screen.getByRole('switch', { name: FOLLOW }));
    expect(host.setFollow).toHaveBeenLastCalledWith(false);
  });

  it('keeps the switch as it is when the host does not take the ask', async () => {
    const host = holdPage(ON_DASHBOARD);
    host.setFollow.mockRejectedValueOnce(new Error('no background'));
    render(<HeldWindowStrip />);

    fireEvent.click(screen.getByRole('switch', { name: FOLLOW }));
    await act(async () => {});
    expect(screen.getByRole('switch', { name: FOLLOW }).getAttribute('aria-checked')).toBe('false');
  });

  it('names the tab the window moves to', () => {
    const host = holdPage({ ...ON_DASHBOARD, follow: true });
    render(<HeldWindowStrip />);

    host.say({ tab: { title: 'Docs', host: 'docs.openheaders.io' }, follow: true });
    expect(screen.getByTestId('held-window-tab').textContent).toBe('Docsdocs.openheaders.io');
  });

  it('shows the page’s name as text, whatever it holds', () => {
    holdPage({ tab: { title: '<img src=x onerror=alert(1)>', host: 'app.openheaders.io' }, follow: false });
    render(<HeldWindowStrip />);

    const tab = screen.getByTestId('held-window-tab');
    expect(tab.querySelector('img')).toBeNull();
    expect(tab.textContent).toContain('<img src=x onerror=alert(1)>');
  });

  it('shows the host alone for a page with no name', () => {
    holdPage({ tab: { title: '', host: 'app.openheaders.io' }, follow: false });
    render(<HeldWindowStrip />);

    expect(screen.getByTestId('held-window-tab').textContent).toBe('app.openheaders.io');
  });

  it('keeps the switch, and names no tab, while the window holds none', () => {
    holdPage({ tab: null, follow: true });
    render(<HeldWindowStrip />);

    expect(screen.queryByTestId('held-window-tab')).toBeNull();
    expect(screen.getByRole('switch', { name: FOLLOW }).getAttribute('aria-checked')).toBe('true');
  });

  it('draws nothing on a page the host does not hold, and appears when it is held', () => {
    const host = holdPage(null);
    render(<HeldWindowStrip />);
    expect(screen.queryByTestId('held-window-strip')).toBeNull();

    host.say(ON_DASHBOARD);
    expect(screen.getByTestId('held-window-strip')).toBeTruthy();
  });

  it('draws nothing on a host with no such window', () => {
    render(<HeldWindowStrip />);

    expect(screen.queryByTestId('held-window-strip')).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
  });
});
