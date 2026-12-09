/**
 * DebugControlsCluster — the toolbar's Disable cache, throttle and system
 * overrides, each with its (i) card. On a tab the user paused, every one
 * of the three cards offers Resume, and pressing it resumes the tab.
 */

import '../helpers/resize-observer';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { cdp, resumeSpy, enableSpy } = vi.hoisted(() => {
  const resume = vi.fn();
  return {
    cdp: { hasCdpCapability: true, cdpEnabled: true, cdpOwned: false, paused: true, resume },
    resumeSpy: resume,
    enableSpy: vi.fn(),
  };
});

vi.mock('@openheaders/ui/panel/data/use-inspected-tab-cdp', () => ({
  useInspectedTabCdp: () => cdp,
}));

vi.mock('@openheaders/ui/panel/data/use-network-conditions', () => ({
  useNetworkConditions: () => ({
    conditions: null,
    profileKey: 'none',
    setConditions: vi.fn(),
    cdpOwned: cdp.cdpOwned,
    cdpEnabled: cdp.cdpEnabled,
    hasCdpCapability: cdp.hasCdpCapability,
  }),
}));

vi.mock('@openheaders/ui/panel/data/use-tab-overrides', () => ({
  useTabOverrides: () => ({
    overrides: null,
    setOverrides: vi.fn(),
    cdpOwned: cdp.cdpOwned,
    cdpEnabled: cdp.cdpEnabled,
    hasCdpCapability: cdp.hasCdpCapability,
  }),
}));

vi.mock('@openheaders/ui/workbench/settings/hooks', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@openheaders/ui/workbench/settings/hooks')>()),
  useSetting: () => [cdp.cdpEnabled, enableSpy],
}));

import { DebugControlsCluster } from '@openheaders/ui/panel/components/DebugControlsCluster';

const CARDS = ['About Disable cache', 'About network throttling', 'About system overrides'];

beforeEach(() => {
  cdp.cdpEnabled = true;
  cdp.cdpOwned = false;
  cdp.paused = true;
  resumeSpy.mockClear();
  enableSpy.mockClear();
});

afterEach(cleanup);

describe('DebugControlsCluster on a paused tab', () => {
  it.each(CARDS)('the card behind "%s" offers Resume, and it resumes the tab', async (label) => {
    render(<DebugControlsCluster cacheBypassEnabled={false} onToggleCacheBypass={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: label }));

    fireEvent.click(await screen.findByRole('button', { name: 'Resume' }));
    expect(resumeSpy).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Enable Debug mode' })).toBeNull();
  });

  it.each(CARDS)('the card behind "%s" offers no Resume on a tab that is only out of scope', async (label) => {
    cdp.paused = false;
    render(<DebugControlsCluster cacheBypassEnabled={false} onToggleCacheBypass={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: label }));

    await screen.findByRole('dialog').catch(() => null);
    expect(screen.queryByRole('button', { name: 'Resume' })).toBeNull();
  });

  it.each(CARDS)('the card behind "%s" offers Enable Debug mode while it is off', async (label) => {
    cdp.cdpEnabled = false;
    cdp.paused = false;
    render(<DebugControlsCluster cacheBypassEnabled={false} onToggleCacheBypass={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: label }));

    fireEvent.click(await screen.findByRole('button', { name: 'Enable Debug mode' }));
    expect(enableSpy).toHaveBeenCalledWith(true);
    expect(screen.queryByRole('button', { name: 'Resume' })).toBeNull();
  });
});
