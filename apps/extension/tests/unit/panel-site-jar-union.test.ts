import type { SiteJarCookie } from '@openheaders/ui/panel/data/cookies/cookie-jar-cache';
import { unionSiteJars } from '@openheaders/ui/panel/data/cookies/site-jar-union';
import { describe, expect, it } from 'vitest';

const APP = 'https://app.openheaders.io/';
const API = 'https://api.openheaders.io/';

function cookie(over: Partial<SiteJarCookie> = {}): SiteJarCookie {
  return {
    name: 'sid',
    value: 'abc',
    domain: 'app.openheaders.io',
    path: '/',
    hostOnly: true,
    httpOnly: false,
    secure: true,
    session: true,
    sendable: true,
    ...over,
  };
}

describe('unionSiteJars', () => {
  it('lists each host’s own cookies under the host they were read through', () => {
    const rows = unionSiteJars([
      { url: APP, cookies: [cookie({ name: 'app_only' })] },
      { url: API, cookies: [cookie({ name: 'api_only', domain: 'api.openheaders.io' })] },
    ]);
    expect(rows.map((row) => `${row.name}@${row.scopeUrl}`)).toEqual([`app_only@${APP}`, `api_only@${API}`]);
  });

  it('lists a cookie several hosts share once', () => {
    const shared = cookie({ name: 'site', domain: '.openheaders.io', hostOnly: false });
    const rows = unionSiteJars([
      { url: APP, cookies: [shared] },
      { url: API, cookies: [{ ...shared }] },
    ]);
    expect(rows).toEqual([{ ...shared, scopeUrl: APP }]);
  });

  it('reads a shared cookie through a host it is sent to, whichever jar came first', () => {
    const secureOnly = cookie({ name: 'site_secure', domain: '.openheaders.io', hostOnly: false });
    const rows = unionSiteJars([
      { url: 'http://app.openheaders.io/', cookies: [{ ...secureOnly, sendable: false }] },
      { url: API, cookies: [secureOnly] },
    ]);
    expect(rows).toEqual([{ ...secureOnly, sendable: true, scopeUrl: API }]);
  });

  it('keeps a cookie no listed host receives, marked not sent against the host that listed it', () => {
    const scoped = cookie({ name: 'scoped', path: '/account', sendable: false });
    expect(unionSiteJars([{ url: APP, cookies: [scoped] }])).toEqual([{ ...scoped, scopeUrl: APP }]);
  });

  it('tells apart a partitioned and an unpartitioned cookie of one name', () => {
    const rows = unionSiteJars([{ url: APP, cookies: [cookie(), cookie({ partitionKey: 'https://openheaders.io' })] }]);
    expect(rows).toHaveLength(2);
  });

  it('is empty for no jars', () => {
    expect(unionSiteJars([])).toEqual([]);
  });
});
