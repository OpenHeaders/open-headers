/**
 * SiteWorkerLine — the one line over the Network rows: what the site's
 * service worker did to a rule on this tab, and the one act that answers it.
 */

import type { SiteWorkerState } from '@openheaders/core/types';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { hook } = vi.hoisted(() => {
  const state: SiteWorkerState = { handling: 'none', addresses: [] };
  return {
    hook: {
      state,
      setStopped: vi.fn<(stopped: boolean) => void>(),
      reload: vi.fn<() => void>(),
      reloadPastWorker: vi.fn<() => void>(),
    },
  };
});
vi.mock('@openheaders/ui/panel/data/use-site-worker', () => ({ useSiteWorker: () => hook }));

import { SiteWorkerLine } from '@openheaders/ui/panel/components/SiteWorkerLine';

const PROFILE = 'https://app.openheaders.io/api/profile';
const ORDERS = 'https://app.openheaders.io/api/orders';

function show(state: SiteWorkerState): HTMLElement {
  hook.state = state;
  return render(<SiteWorkerLine />).container;
}

beforeEach(() => {
  hook.setStopped.mockReset();
  hook.reload.mockReset();
  hook.reloadPastWorker.mockReset();
});
afterEach(cleanup);

describe('the line over the Network rows', () => {
  it('is not there while there is nothing to say', () => {
    expect(show({ handling: 'none', addresses: [] }).childElementCount).toBe(0);
  });

  it('says copies were cleared, counted in all, and reloads the tab', () => {
    const line = show({ handling: 'cleared', addresses: [PROFILE], count: 3 });
    expect(screen.getByRole('status').textContent).toContain('Cleared 3 service worker copies from before your rule.');
    expect(line.querySelector('.dt-site-worker-line--cleared')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Reload tab' }));
    expect(hook.reload).toHaveBeenCalledTimes(1);
    expect(hook.setStopped).not.toHaveBeenCalled();
  });

  it('says one copy as one', () => {
    show({ handling: 'cleared', addresses: [PROFILE], count: 1 });
    expect(screen.getByRole('status').textContent).toContain('Cleared 1 service worker copy from before your rule.');
  });

  it('says a tab goes past the worker, and stops it', () => {
    show({ handling: 'bypassed', addresses: [PROFILE] });
    expect(screen.getByRole('status').textContent).toContain('Service worker bypassed, so your rule runs.');
    fireEvent.click(screen.getByRole('button', { name: 'Stop bypassing' }));
    expect(hook.setStopped).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('says the worker made the answer itself, with the ring, and reloads the tab without the worker', () => {
    const line = show({ handling: 'made', addresses: [PROFILE], count: 1 });
    expect(screen.getByRole('status').textContent).toContain('A service worker answered 1 request; no rule ran.');
    expect(line.querySelector('.dt-site-worker-line--made')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Reload without it' }));
    expect(hook.reloadPastWorker).toHaveBeenCalledTimes(1);
    expect(hook.reload).not.toHaveBeenCalled();
    expect(hook.setStopped).not.toHaveBeenCalled();
  });

  it('counts every address the worker made the answer to, past the ones it names', () => {
    show({ handling: 'made', addresses: [PROFILE, ORDERS], count: 60 });
    expect(screen.getByRole('status').textContent).toContain('A service worker answered 60 requests; no rule ran.');
  });

  it('says a rule is held back by the addresses it has, and goes past again', () => {
    show({ handling: 'held', addresses: [PROFILE, ORDERS] });
    expect(screen.getByRole('status').textContent).toContain('A service worker answered 2 requests; no rule ran.');
    fireEvent.click(screen.getByRole('button', { name: 'Bypass on this tab' }));
    expect(hook.setStopped).toHaveBeenCalledExactlyOnceWith(false);
  });
});
