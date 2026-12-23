/**
 * SiteWorkerLine — the one line over the Network rows: what the site's
 * service worker did to a rule on this tab, the one act that answers it,
 * and the card behind the (i) at its end, which turns it off for the site.
 */

import '../../helpers/resize-observer';
import type { SiteWorkerState } from '@openheaders/core/types';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { hook, cdp, resumeSpy, enableSpy } = vi.hoisted(() => {
  const state: SiteWorkerState = { handling: 'none', addresses: [] };
  const resume = vi.fn<() => void>();
  return {
    hook: {
      state,
      setStopped: vi.fn<(stopped: boolean) => void>(),
      reload: vi.fn<() => void>(),
      reloadPastWorker: vi.fn<() => void>(),
      clearCopies: vi.fn<() => void>(),
      setOff: vi.fn<(off: boolean) => void>(),
    },
    cdp: { hasCdpCapability: true, cdpEnabled: false, cdpOwned: false, paused: false, resume },
    resumeSpy: resume,
    enableSpy: vi.fn<(enabled: boolean) => void>(),
  };
});
vi.mock('@openheaders/ui/panel/data/use-site-worker', () => ({ useSiteWorker: () => hook }));
vi.mock('@openheaders/ui/panel/data/use-inspected-tab-cdp', () => ({ useInspectedTabCdp: () => cdp }));
vi.mock('@openheaders/ui/workbench/settings/hooks', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@openheaders/ui/workbench/settings/hooks')>()),
  useSetting: () => [cdp.cdpEnabled, enableSpy],
}));

import { SiteWorkerLine } from '@openheaders/ui/panel/components/SiteWorkerLine';

const PROFILE = 'https://app.openheaders.io/api/profile';
const ORDERS = 'https://app.openheaders.io/api/orders?page=2';
const CARD = 'About the service worker line';

function show(state: SiteWorkerState): HTMLElement {
  hook.state = state;
  return render(<SiteWorkerLine />).container;
}

/** The line shown, its (i) pressed: the card. */
async function openCard(state: SiteWorkerState): Promise<HTMLElement> {
  show(state);
  fireEvent.click(screen.getByRole('button', { name: CARD }));
  const title = await screen.findByText('Service worker');
  const card = title.closest<HTMLElement>('.oh-info-popover');
  if (!card) throw new Error('the card did not open');
  return card;
}

const lit = (card: HTMLElement): string[] =>
  [...card.querySelectorAll('.oh-info-eg-hl')].map((n) => n.textContent ?? '');

beforeEach(() => {
  hook.setStopped.mockReset();
  hook.reload.mockReset();
  hook.reloadPastWorker.mockReset();
  hook.clearCopies.mockReset();
  hook.setOff.mockReset();
  resumeSpy.mockReset();
  enableSpy.mockReset();
  cdp.hasCdpCapability = true;
  cdp.cdpEnabled = false;
  cdp.paused = false;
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

  it('says copies were kept on a site turned off, with the ring, and clears them', () => {
    const line = show({ handling: 'kept', addresses: [PROFILE], count: 3, off: true });
    expect(screen.getByRole('status').textContent).toContain('Kept 3 service worker copies from before your rule.');
    expect(line.querySelector('.dt-site-worker-line--kept')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(hook.clearCopies).toHaveBeenCalledTimes(1);
    expect(hook.reload).not.toHaveBeenCalled();
    expect(hook.setOff).not.toHaveBeenCalled();
  });

  it('says one kept copy as one', () => {
    show({ handling: 'kept', addresses: [PROFILE], count: 1, off: true });
    expect(screen.getByRole('status').textContent).toContain('Kept 1 service worker copy from before your rule.');
  });

  it('says a rule is held back by the addresses it has, and goes past again', () => {
    show({ handling: 'held', addresses: [PROFILE, ORDERS] });
    expect(screen.getByRole('status').textContent).toContain('A service worker answered 2 requests; no rule ran.');
    fireEvent.click(screen.getByRole('button', { name: 'Bypass on this tab' }));
    expect(hook.setStopped).toHaveBeenCalledExactlyOnceWith(false);
  });
});

describe('the card behind the line’s (i)', () => {
  it('opens no act of the line', async () => {
    await openCard({ handling: 'cleared', addresses: [PROFILE], count: 1 });
    expect(hook.reload).not.toHaveBeenCalled();
  });

  it('says why copies were cleared, by the request’s way with the copy lit, and names each address', async () => {
    const card = await openCard({ handling: 'cleared', addresses: [PROFILE, ORDERS], count: 2 });
    expect(card.textContent).toContain('Only the copies your rule targets were cleared.');
    expect(card.textContent).toContain('asks for profile');
    expect(lit(card)).toEqual(['a copy']);
    const rows = [...card.querySelectorAll('.oh-info-popover-section-item')].map((row) => row.textContent);
    expect(rows).toEqual(['profilecopy cleared', 'orders?page=2copy cleared']);
  });

  it('says how many addresses it does not name', async () => {
    const card = await openCard({ handling: 'made', addresses: [PROFILE, ORDERS], count: 60 });
    expect(card.textContent).toContain('and 58 more');
  });

  it('lights the network where the tab goes past the worker, and offers no Debug mode there', async () => {
    const card = await openCard({ handling: 'bypassed', addresses: [PROFILE] });
    expect(lit(card)).toEqual(['your rule runs here']);
    expect(card.textContent).toContain('the worker answered it before');
    expect(within(card).queryByRole('button', { name: 'Enable Debug mode' })).toBeNull();
  });

  it('lights both of the worker’s own answers where the person stopped the bypass', async () => {
    const card = await openCard({ handling: 'held', addresses: [PROFILE] });
    expect(lit(card)).toEqual(['a copy', 'its own']);
  });

  it('offers Debug mode for an answer of the worker’s making, with the browser’s banner, and turns it on', async () => {
    const card = await openCard({ handling: 'made', addresses: [PROFILE], count: 1 });
    expect(lit(card)).toEqual(['its own']);
    expect(card.querySelector('.oh-info-popover-description')).not.toBeNull();
    fireEvent.click(within(card).getByRole('button', { name: 'Enable Debug mode' }));
    expect(enableSpy).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('offers Debug mode for no cleared copy', async () => {
    const card = await openCard({ handling: 'cleared', addresses: [PROFILE], count: 1 });
    expect(within(card).queryByRole('button', { name: 'Enable Debug mode' })).toBeNull();
    expect(card.querySelector('.oh-info-popover-description')).toBeNull();
  });

  it('offers Resume, and no banner, where Debug mode is paused on the tab', async () => {
    cdp.cdpEnabled = true;
    cdp.paused = true;
    const card = await openCard({ handling: 'made', addresses: [PROFILE], count: 1 });
    expect(card.querySelector('.oh-info-popover-description')).toBeNull();
    fireEvent.click(within(card).getByRole('button', { name: 'Resume' }));
    expect(resumeSpy).toHaveBeenCalledTimes(1);
  });

  it('offers nothing where the browser has no Debug mode', async () => {
    cdp.hasCdpCapability = false;
    const card = await openCard({ handling: 'made', addresses: [PROFILE], count: 1 });
    expect(card.querySelectorAll('.oh-info-popover-action')).toHaveLength(0);
  });
});

describe('the card’s word for the site', () => {
  const actions = (card: HTMLElement): string[] =>
    [...card.querySelectorAll('.oh-info-popover-action')].map((action) => action.textContent ?? '');
  const primary = (card: HTMLElement): string[] =>
    [...card.querySelectorAll('.oh-info-popover-action--primary')].map((action) => action.textContent ?? '');

  it.each<[string, SiteWorkerState]>([
    ['goes past the worker', { handling: 'bypassed', addresses: [PROFILE] }],
    ['was stopped on the tab', { handling: 'held', addresses: [PROFILE] }],
    ['had copies cleared', { handling: 'cleared', addresses: [PROFILE], count: 1 }],
  ])('turns it off for the site from a tab that %s, as a plain act', async (_what, state) => {
    const card = await openCard(state);
    expect([actions(card), primary(card)]).toEqual([['Turn off for this site'], []]);
    fireEvent.click(within(card).getByRole('button', { name: 'Turn off for this site' }));
    expect(hook.setOff).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('stands before Debug mode for an answer of the worker’s making, which stays the main act', async () => {
    const card = await openCard({ handling: 'made', addresses: [PROFILE], count: 1 });
    expect([actions(card), primary(card)]).toEqual([
      ['Turn off for this site', 'Enable Debug mode'],
      ['Enable Debug mode'],
    ]);
  });

  it('says a kept copy is cleared only at a press, with the copy lit, and turns the site on again', async () => {
    const card = await openCard({ handling: 'kept', addresses: [PROFILE], count: 1, off: true });
    expect(card.textContent).toContain('Off for this site: a copy is cleared only when you press.');
    expect(lit(card)).toEqual(['a copy']);
    expect(card.querySelector('.oh-info-popover-section-item')?.textContent).toBe('profilekept by the worker');
    expect(primary(card)).toEqual(['Turn on for this site']);
    fireEvent.click(within(card).getByRole('button', { name: 'Turn on for this site' }));
    expect(hook.setOff).toHaveBeenCalledExactlyOnceWith(false);
  });

  it('says the site’s word, not a press on the tab, where the tab started stopped', async () => {
    const card = await openCard({ handling: 'held', addresses: [PROFILE], off: true });
    expect(card.textContent).toContain('Off for this site: the service worker is bypassed only when you press.');
    expect(card.textContent).not.toContain('You stopped the bypass on this tab');
    expect(primary(card)).toEqual(['Turn on for this site']);
  });

  it('keeps each other state’s own sentence on a site turned off, with the way back on', async () => {
    const card = await openCard({ handling: 'cleared', addresses: [PROFILE], count: 1, off: true });
    expect(card.textContent).toContain('Only the copies your rule targets were cleared.');
    expect(actions(card)).toEqual(['Turn on for this site']);
  });

  it('leaves Debug mode the main act beside the way back on', async () => {
    const card = await openCard({ handling: 'made', addresses: [PROFILE], count: 1, off: true });
    expect([actions(card), primary(card)]).toEqual([
      ['Turn on for this site', 'Enable Debug mode'],
      ['Enable Debug mode'],
    ]);
  });

  it('is not offered where the browser has no Debug mode', async () => {
    cdp.hasCdpCapability = false;
    const card = await openCard({ handling: 'kept', addresses: [PROFILE], count: 1, off: true });
    expect(actions(card)).toEqual([]);
  });
});
