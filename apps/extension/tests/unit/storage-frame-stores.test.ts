import { describe, expect, it } from 'vitest';
import { type FrameFact, frameStores, storeKey } from '@/background/modules/storage-inspector/frame-stores';

const SITE = { topLevelSite: 'https://openheaders.io', crossSite: false };
const EMBEDDED = { topLevelSite: 'https://openheaders.io', crossSite: true };

function fact(frameId: number, url: string, overrides: Partial<FrameFact> = {}): FrameFact {
  return { frameId, url, reportedOrigin: new URL(url).origin, partition: SITE, ...overrides };
}

describe('frameStores', () => {
  it('folds frames of one origin into one store, read through the main frame', () => {
    const scopes = frameStores([
      fact(7, 'https://app.openheaders.io/inner'),
      fact(0, 'https://app.openheaders.io/dashboard'),
    ]);
    expect(scopes).toEqual([
      {
        frameId: 0,
        origin: 'https://app.openheaders.io',
        url: 'https://app.openheaders.io/dashboard',
        isMainFrame: true,
        partition: SITE,
      },
    ]);
  });

  it('keeps a frame embedded by another site apart from its origin’s own store', () => {
    const scopes = frameStores([
      fact(0, 'https://app.openheaders.io/'),
      fact(5, 'https://widgets.openheaders.dev/embed', { partition: EMBEDDED }),
      fact(8, 'https://app.openheaders.io/nested', { partition: EMBEDDED }),
      fact(9, 'https://app.openheaders.io/twin'),
    ]);
    expect(scopes.map((s) => [s.frameId, s.origin, s.partition?.crossSite])).toEqual([
      [0, 'https://app.openheaders.io', false],
      [8, 'https://app.openheaders.io', true],
      [5, 'https://widgets.openheaders.dev', true],
    ]);
  });

  it('lists the page first, then its site’s stores, then the embedded ones, each by origin', () => {
    const scopes = frameStores([
      fact(3, 'https://zeta.openheaders.dev/', { partition: EMBEDDED }),
      fact(4, 'https://cdn.openheaders.io/'),
      fact(0, 'https://openheaders.io/'),
      fact(5, 'https://alpha.openheaders.dev/', { partition: EMBEDDED }),
      fact(6, 'https://auth.openheaders.io/'),
    ]);
    expect(scopes.map((s) => s.origin)).toEqual([
      'https://openheaders.io',
      'https://auth.openheaders.io',
      'https://cdn.openheaders.io',
      'https://alpha.openheaders.dev',
      'https://zeta.openheaders.dev',
    ]);
  });

  it('reads a store with no main frame through its lowest frame', () => {
    const scopes = frameStores([
      fact(0, 'https://openheaders.io/'),
      fact(9, 'https://embed.openheaders.io/b'),
      fact(4, 'https://embed.openheaders.io/a'),
    ]);
    expect(scopes.find((s) => s.origin === 'https://embed.openheaders.io')).toMatchObject({
      frameId: 4,
      url: 'https://embed.openheaders.io/a',
    });
  });

  it('drops a frame with no origin of its own, whatever its address', () => {
    const scopes = frameStores([
      fact(0, 'https://openheaders.io/'),
      fact(6, 'https://box.openheaders.io/', { reportedOrigin: 'null', partition: EMBEDDED }),
    ]);
    expect(scopes.map((s) => s.origin)).toEqual(['https://openheaders.io']);
  });

  it('takes a frame that could not be asked at its address', () => {
    const scopes = frameStores([
      { frameId: 0, url: 'https://openheaders.io/' },
      { frameId: 2, url: 'https://cdn.openheaders.io/embed' },
      { frameId: 3, url: 'about:blank' },
      { frameId: 4, url: 'not a url' },
    ]);
    expect(scopes).toEqual([
      { frameId: 0, origin: 'https://openheaders.io', url: 'https://openheaders.io/', isMainFrame: true },
      { frameId: 2, origin: 'https://cdn.openheaders.io', url: 'https://cdn.openheaders.io/embed', isMainFrame: false },
    ]);
  });

  it('drops frames whose address holds no store, even when they report their creator’s origin', () => {
    const scopes = frameStores([
      fact(0, 'https://openheaders.io/'),
      { frameId: 1, url: 'about:blank', reportedOrigin: 'https://openheaders.io', partition: SITE },
      { frameId: 2, url: 'blob:https://openheaders.io/xyz', reportedOrigin: 'https://openheaders.io', partition: SITE },
      { frameId: 3, url: 'chrome-extension://abc/page.html', reportedOrigin: 'chrome-extension://abc' },
    ]);
    expect(scopes.map((s) => s.frameId)).toEqual([0]);
  });
});

describe('storeKey', () => {
  it('is the origin alone unless the frame is embedded by another site', () => {
    expect(storeKey('https://openheaders.io', undefined)).toBe('https://openheaders.io');
    expect(storeKey('https://openheaders.io', SITE)).toBe('https://openheaders.io');
    expect(storeKey('https://openheaders.io', EMBEDDED)).not.toBe('https://openheaders.io');
  });
});
