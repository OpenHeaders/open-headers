import { isOtherSiteCookieDomain, isSiblingHost, readPageSite } from '@openheaders/ui/panel/data/page-site';
import { describe, expect, it } from 'vitest';

describe('a cookie of another site', () => {
  const site = readPageSite('https://app.openheaders.io');

  it('the page’s own host, a sibling host and the whole domain are the page’s site', () => {
    expect(isOtherSiteCookieDomain('app.openheaders.io', site)).toBe(false);
    expect(isOtherSiteCookieDomain('auth.openheaders.io', site)).toBe(false);
    expect(isOtherSiteCookieDomain('.openheaders.io', site)).toBe(false);
    expect(isOtherSiteCookieDomain('openheaders.io', site)).toBe(false);
    expect(isOtherSiteCookieDomain('deep.auth.openheaders.io', site)).toBe(false);
  });

  it('another registrable domain is another site, whatever its ending shares', () => {
    expect(isOtherSiteCookieDomain('openheaders.dev', site)).toBe(true);
    expect(isOtherSiteCookieDomain('.cdn.openheaders.dev', site)).toBe(true);
    expect(isOtherSiteCookieDomain('notopenheaders.io', site)).toBe(true);
    expect(isOtherSiteCookieDomain('127.0.0.1', site)).toBe(true);
  });

  it('reads a domain in any case, with or without its leading dot', () => {
    expect(isOtherSiteCookieDomain('.Auth.OpenHeaders.io', site)).toBe(false);
  });

  it('a page reached by address is its own site alone', () => {
    const byAddress = readPageSite('http://127.0.0.1:3000');
    expect(isOtherSiteCookieDomain('127.0.0.1', byAddress)).toBe(false);
    expect(isOtherSiteCookieDomain('app.openheaders.io', byAddress)).toBe(true);
  });

  it('says nothing of a cookie with no domain, or of a page with no host', () => {
    expect(isOtherSiteCookieDomain('', site)).toBe(false);
    expect(isOtherSiteCookieDomain('openheaders.dev', readPageSite('about:blank'))).toBe(false);
  });

  it('a sibling host is never another site’s', () => {
    expect(isSiblingHost('auth.openheaders.io', site)).toBe(true);
    expect(isOtherSiteCookieDomain('auth.openheaders.io', site)).toBe(false);
  });
});
