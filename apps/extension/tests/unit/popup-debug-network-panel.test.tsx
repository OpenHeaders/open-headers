/**
 * Debug Network guide — Safari reads in its own terms (Web Inspector, the
 * Develop menu, no internal-page scheme, request headers only); the other
 * browsers keep the DevTools wording, each with its own pages' address,
 * and Firefox with its own menu path, its own tabs and no mark on ours.
 */

import DebugNetworkPanel from '@openheaders/ui/popup/components/DebugNetworkPanel';
import { detectBrowser } from '@openheaders/ui/popup/components/debug-network-copy';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const SAFARI_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Safari/605.1.15';
const CHROME_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36';
const EDGE_UA = `${CHROME_UA} Edg/150.0.0.0`;
const FIREFOX_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:150.0) Gecko/20100101 Firefox/150.0';

function asBrowser(userAgent: string): void {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('detectBrowser — inspector kind', () => {
  it('Safari ships Web Inspector', () => {
    asBrowser(SAFARI_UA);
    expect(detectBrowser()).toMatchObject({ name: 'Safari', inspector: 'web-inspector' });
  });

  it.each([
    ['Chrome', CHROME_UA],
    ['Edge', EDGE_UA],
    ['Firefox', FIREFOX_UA],
  ])('%s ships DevTools', (name, userAgent) => {
    asBrowser(userAgent);
    expect(detectBrowser()).toMatchObject({ name, inspector: 'devtools' });
  });
});

describe('DebugNetworkPanel', () => {
  it('on Safari: Web Inspector wording, the Develop menu, request headers only', () => {
    asBrowser(SAFARI_UA);
    render(<DebugNetworkPanel open onClose={() => {}} />);
    expect(screen.getByText('Open Web Inspector')).toBeTruthy();
    expect(screen.getByText('Not the Start Page or an empty tab (extensions: blocked there).')).toBeTruthy();
    expect(screen.getByText('Show Web Inspector')).toBeTruthy();
    expect(screen.getByText('Modify request headers')).toBeTruthy();
    expect(screen.queryByText('Open browser DevTools')).toBeNull();
    expect(screen.queryByText('chrome://')).toBeNull();
    expect(screen.queryByText('Lighthouse')).toBeNull();
    expect(screen.queryByText('🟦')).toBeNull();
    expect(screen.queryByText('»')).toBeNull();
  });

  it('on Chrome: the DevTools wording is unchanged', () => {
    asBrowser(CHROME_UA);
    render(<DebugNetworkPanel open onClose={() => {}} />);
    expect(screen.getByText('Open browser DevTools')).toBeTruthy();
    expect(screen.getByText('chrome://')).toBeTruthy();
    expect(screen.getByText('Developer Tools')).toBeTruthy();
    expect(screen.getByText('Lighthouse')).toBeTruthy();
    expect(screen.getByText('Modify headers, requests & responses')).toBeTruthy();
    expect(screen.getByText('🟦')).toBeTruthy();
    expect(screen.getByText('»')).toBeTruthy();
    expect(screen.queryByText('Open Web Inspector')).toBeNull();
  });
});

describe('detectBrowser — whose developer tools, and its own pages', () => {
  it.each([
    ['Chrome', CHROME_UA, 'chromium', 'chrome://'],
    ['Edge', EDGE_UA, 'chromium', 'edge://'],
    ['Firefox', FIREFOX_UA, 'firefox', 'about:'],
  ])('%s', (name, userAgent, family, internalPages) => {
    asBrowser(userAgent);
    expect(detectBrowser()).toMatchObject({ name, family, internalPages });
  });

  it('Safari, whose guide names no address', () => {
    asBrowser(SAFARI_UA);
    const safari = detectBrowser();
    expect(safari.family).toBe('safari');
    expect(safari.internalPages).toBeUndefined();
  });
});

describe('DebugNetworkPanel, in the person’s own browser', () => {
  const glyphs = (): (string | null)[] =>
    [...document.querySelectorAll('svg[role="img"][aria-label]')].map((glyph) => glyph.getAttribute('aria-label'));

  it('on Firefox: its own pages, its Tools menu, its tabs, and our tab with no mark', () => {
    asBrowser(FIREFOX_UA);
    render(<DebugNetworkPanel open onClose={() => {}} />);
    expect(screen.getByText('Open browser DevTools')).toBeTruthy();
    expect(screen.getByText('about:')).toBeTruthy();
    expect(screen.queryByText('chrome://')).toBeNull();
    // The menu bar's Tools, then the two rows Firefox names.
    expect(screen.getByText('Tools')).toBeTruthy();
    expect(screen.getByText('Browser Tools')).toBeTruthy();
    expect(screen.getByText('Web Developer Tools')).toBeTruthy();
    expect(screen.queryByText('View')).toBeNull();
    expect(screen.queryByText('Developer Tools')).toBeNull();
    expect(glyphs()[0]).toBe('Open Tools menu → Browser Tools → Web Developer Tools');
    // Its tools have no Lighthouse; an extension's tab carries no mark, and may hide in the overflow menu.
    expect(screen.getByText('Storage')).toBeTruthy();
    expect(screen.queryByText('Lighthouse')).toBeNull();
    expect(screen.queryByText('🟦')).toBeNull();
    expect(screen.getByText('»')).toBeTruthy();
    expect(screen.queryByText('Open Web Inspector')).toBeNull();
  });

  it('on Edge: Chrome’s guide, with Edge’s own pages', () => {
    asBrowser(EDGE_UA);
    render(<DebugNetworkPanel open onClose={() => {}} />);
    expect(screen.getByText('edge://')).toBeTruthy();
    expect(screen.queryByText('chrome://')).toBeNull();
    expect(screen.getByText('Developer Tools')).toBeTruthy();
    expect(screen.getByText('Lighthouse')).toBeTruthy();
    expect(screen.getByText('🟦')).toBeTruthy();
    expect(glyphs()[0]).toBe('Open View menu → Developer → Developer Tools');
  });

  it('on Chrome and on Safari: each drawing as it was', () => {
    asBrowser(CHROME_UA);
    render(<DebugNetworkPanel open onClose={() => {}} />);
    expect(glyphs().slice(0, 2)).toEqual([
      'Open View menu → Developer → Developer Tools',
      'DevTools docked with Open Headers tab selected — sidebars, network list and multi-tab split panes',
    ]);
    expect(screen.queryByText('Tools')).toBeNull();
    expect(screen.queryByText('Storage')).toBeNull();
    cleanup();
    asBrowser(SAFARI_UA);
    render(<DebugNetworkPanel open onClose={() => {}} />);
    expect(glyphs().slice(0, 2)).toEqual([
      'Open the Develop menu → Show Web Inspector',
      'Web Inspector docked with Open Headers tab selected — sidebars, network list and multi-tab split panes',
    ]);
    expect(screen.getByText('Console')).toBeTruthy();
    expect(screen.queryByText('Storage')).toBeNull();
  });
});
