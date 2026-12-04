// @vitest-environment jsdom

import {
  __resetCookieJarCacheForTests,
  type SiteJarCookie,
  setSiteCookieJarFetcher,
} from '@openheaders/ui/panel/data/cookies/cookie-jar-cache';
import { useCookieScope } from '@openheaders/ui/panel/data/cookies/use-cookie-scope';
import type { StorageScope } from '@openheaders/ui/panel/host-storage-inspector';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const PAGE_URL = 'https://app.openheaders.io/dashboard';
const API_URL = 'https://api.openheaders.io/';
const CDN_URL = 'https://cdn.openheaders.io/';

const FRAMES: readonly StorageScope[] = [
  { frameId: 0, origin: 'https://app.openheaders.io', url: PAGE_URL, isMainFrame: true },
];
const ORIGINS: readonly string[] = ['https://api.openheaders.io', 'https://cdn.openheaders.io'];

function cookie(name: string, domain: string, over: Partial<SiteJarCookie> = {}): SiteJarCookie {
  return {
    name,
    value: 'v',
    domain,
    path: '/',
    hostOnly: !domain.startsWith('.'),
    httpOnly: false,
    secure: true,
    session: true,
    sendable: true,
    ...over,
  };
}

const SITE = cookie('site', '.openheaders.io');
let jars: Record<string, SiteJarCookie[]>;
const fetcher = vi.fn((url: string) => Promise.resolve(jars[url] ?? []));

async function flush(ms = 0): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

const names = (cookies: readonly SiteJarCookie[] | null) => cookies?.map((c) => c.name).sort() ?? null;

beforeEach(() => {
  vi.useFakeTimers();
  __resetCookieJarCacheForTests();
  jars = {
    [PAGE_URL]: [cookie('app_only', 'app.openheaders.io'), SITE],
    [API_URL]: [cookie('api_only', 'api.openheaders.io'), SITE],
    [CDN_URL]: [],
  };
  fetcher.mockClear();
  setSiteCookieJarFetcher(fetcher);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  __resetCookieJarCacheForTests();
});

describe('useCookieScope', () => {
  it('lists every host’s cookies by default — the page’s, and the hosts its requests reached', async () => {
    const { result } = renderHook(() => useCookieScope(FRAMES, ORIGINS, true));
    expect(result.current.cookies).toBeNull();
    await flush();

    expect(result.current.roster.map((entry) => entry.host)).toEqual([
      'app.openheaders.io',
      'api.openheaders.io',
      'cdn.openheaders.io',
    ]);
    expect(result.current.selection.kind).toBe('all');
    // The cookie the hosts share is one row.
    expect(names(result.current.cookies)).toEqual(['api_only', 'app_only', 'site']);
    expect([...result.current.counts]).toEqual([
      ['app.openheaders.io', 2],
      ['api.openheaders.io', 2],
      ['cdn.openheaders.io', 0],
    ]);
    expect(result.current.cookies?.find((c) => c.name === 'api_only')?.scopeUrl).toBe(API_URL);
  });

  it('reads no jar while the section’s data is not wanted', async () => {
    const { result } = renderHook(() => useCookieScope(FRAMES, ORIGINS, false));
    await flush(5000);
    expect(fetcher).not.toHaveBeenCalled();
    expect(result.current.cookies).toBeNull();
    expect(result.current.roster).toHaveLength(3);
  });

  it('unticking "All hosts" leaves the page’s cookies; a host ticked by name joins them', async () => {
    const { result } = renderHook(() => useCookieScope(FRAMES, ORIGINS, true));
    await flush();
    expect(result.current.soleHost).toBeNull();
    expect(result.current.writeUrl).toBe(PAGE_URL);

    act(() => result.current.toggleAll());
    expect(names(result.current.cookies)).toEqual(['app_only', 'site']);
    expect(result.current.soleHost).toBe('app.openheaders.io');
    expect(result.current.selectedUrls).toEqual([PAGE_URL]);

    act(() => result.current.toggleHost('api.openheaders.io'));
    expect(names(result.current.cookies)).toEqual(['api_only', 'app_only', 'site']);
    expect(result.current.selectedUrls).toEqual([PAGE_URL, API_URL]);

    act(() => result.current.toggleHost('app.openheaders.io'));
    expect(names(result.current.cookies)).toEqual(['api_only', 'site']);
    expect(result.current.soleHost).toBe('api.openheaders.io');
    // A new cookie starts on the one listed host.
    expect(result.current.writeUrl).toBe(API_URL);
  });

  it('a jump adds its request’s host to the hosts the user chose — one the request list no longer holds too', async () => {
    jars['https://sso.openheaders.io/'] = [cookie('sso_only', 'sso.openheaders.io')];
    const { result } = renderHook(() => useCookieScope(FRAMES, ORIGINS, true));
    await flush();
    act(() => result.current.toggleAll());

    act(() => result.current.includeOrigin('https://sso.openheaders.io'));
    await flush();

    expect(result.current.roster.map((entry) => entry.host)).toContain('sso.openheaders.io');
    expect(names(result.current.cookies)).toEqual(['app_only', 'site', 'sso_only']);

    // The page's own cookies come back for a search jump.
    act(() => result.current.toggleHost('app.openheaders.io'));
    expect(names(result.current.cookies)).toEqual(['sso_only']);
    act(() => result.current.includePage());
    expect(names(result.current.cookies)).toEqual(['app_only', 'site', 'sso_only']);
  });

  it('re-reads every host’s jar as one set on the poll, keeping the list’s identity until a jar changes', async () => {
    const { result } = renderHook(() => useCookieScope(FRAMES, ORIGINS, true));
    await flush();
    const first = result.current.cookies;
    expect(fetcher).toHaveBeenCalledTimes(3);

    await flush(2000);
    expect(fetcher).toHaveBeenCalledTimes(6);
    expect(result.current.cookies).toBe(first);

    jars[CDN_URL] = [cookie('cdn_only', 'cdn.openheaders.io')];
    await flush(2000);
    expect(names(result.current.cookies)).toEqual(['api_only', 'app_only', 'cdn_only', 'site']);
    expect(result.current.counts.get('cdn.openheaders.io')).toBe(1);
  });

  it('reads a host that appears with a later request', async () => {
    const { result, rerender } = renderHook(
      ({ origins }: { origins: readonly string[] }) => useCookieScope(FRAMES, origins, true),
      {
        initialProps: { origins: ['https://api.openheaders.io'] as readonly string[] },
      },
    );
    await flush();
    expect(names(result.current.cookies)).toEqual(['api_only', 'app_only', 'site']);

    jars[CDN_URL] = [cookie('cdn_only', 'cdn.openheaders.io')];
    rerender({ origins: ORIGINS });
    await flush();
    expect(names(result.current.cookies)).toEqual(['api_only', 'app_only', 'cdn_only', 'site']);
  });

  it('starts over at "all hosts" when the page moves to another host', async () => {
    const { result, rerender } = renderHook(
      ({ frames }: { frames: readonly StorageScope[] }) => useCookieScope(frames, ORIGINS, true),
      { initialProps: { frames: FRAMES } },
    );
    await flush();
    act(() => result.current.toggleAll());
    expect(result.current.selection.kind).toBe('only');

    rerender({
      frames: [
        { frameId: 0, origin: 'https://docs.openheaders.io', url: 'https://docs.openheaders.io/', isMainFrame: true },
      ],
    });
    await flush();
    expect(result.current.selection.kind).toBe('all');
    expect(result.current.roster[0]).toMatchObject({ host: 'docs.openheaders.io', relation: 'page' });
  });
});
