/**
 * A partitioned cookie's key is two facts — the site it is kept under
 * and whether another site sits in between. The panel carries both
 * through every cookie shape and tells cookies apart by both, so a
 * row's Delete, its editor tab and its React key name ONE cookie.
 */

import {
  type CookieEditFormValues,
  editFormsEqual,
  formToEdit,
  jarCookieToEditForm,
  jarCookieToKey,
  jarKeysSameCookie,
  mergeEditFormWithCanonical,
  predictedJarKey,
  rowToEditForm,
  rowToKey,
} from '@openheaders/ui/panel/data/cookies/cookie-edit';
import { jarCookieRowKey, type SiteJarCookie } from '@openheaders/ui/panel/data/cookies/cookie-jar-cache';
import { jarToRow } from '@openheaders/ui/panel/data/cookies/cookie-model';
import { cookiePartitionIdentity, cookiePartitionOf } from '@openheaders/ui/panel/data/cookies/cookie-partition';
import { planPastedCookies } from '@openheaders/ui/panel/data/cookies/cookie-paste';
import { readCookieHeaders } from '@openheaders/ui/panel/data/cookies/cookie-paste-header';
import { unionSiteJars } from '@openheaders/ui/panel/data/cookies/site-jar-union';
import { cookieTabId } from '@openheaders/ui/panel/data/inspector-tab';
import { describe, expect, it } from 'vitest';

const SITE = 'https://openheaders.io';
const APP = 'https://embed.openheaders.io/';

function cookie(over: Partial<SiteJarCookie> = {}): SiteJarCookie {
  return {
    name: 'sid',
    value: 'abc',
    domain: 'embed.openheaders.io',
    path: '/',
    hostOnly: true,
    httpOnly: false,
    secure: true,
    sameSite: 'no_restriction',
    session: true,
    sendable: true,
    ...over,
  };
}

const PLAIN = cookie();
const SITE_ONLY = cookie({ partitionKey: SITE });
const SAME_SITE = cookie({ partitionKey: SITE, partitionCrossSite: false });
const CROSS_SITE = cookie({ partitionKey: SITE, partitionCrossSite: true });

describe('cookiePartitionIdentity', () => {
  it('is empty for an unpartitioned cookie, the site for a key that says the site alone', () => {
    expect(cookiePartitionIdentity(PLAIN)).toBe('');
    expect(cookiePartitionIdentity(SITE_ONLY)).toBe(SITE);
  });

  it('holds the second fact of a whole key — false is a value', () => {
    const identities = [PLAIN, SITE_ONLY, SAME_SITE, CROSS_SITE].map(cookiePartitionIdentity);
    expect(new Set(identities).size).toBe(4);
    expect(cookiePartitionIdentity(SAME_SITE)).not.toBe(SITE);
  });

  it('reads a second fact with no site as no partition', () => {
    expect(cookiePartitionIdentity({ partitionCrossSite: true })).toBe('');
    expect(cookiePartitionOf({ partitionCrossSite: true })).toEqual({});
  });
});

describe('the second fact, carried through every cookie shape', () => {
  it.each([
    ['false', SAME_SITE, false],
    ['true', CROSS_SITE, true],
  ])('carries %s from the jar to the row, the form, the key and the write', (_label, jar, fact) => {
    const whole = { partitionKey: SITE, partitionCrossSite: fact };
    const row = jarToRow(jar, 'request', 'request-jar');
    expect(row).toMatchObject(whole);
    expect(rowToEditForm(row)).toMatchObject(whole);
    expect(rowToKey(row)).toMatchObject(whole);
    const form = jarCookieToEditForm(jar);
    expect(form).toMatchObject(whole);
    expect(jarCookieToKey(jar)).toMatchObject(whole);
    expect(formToEdit(form)).toMatchObject(whole);
    expect(predictedJarKey(form)).toMatchObject(whole);
  });

  it('adds nothing where the jar said the site alone, or no partition', () => {
    for (const jar of [PLAIN, SITE_ONLY]) {
      const form = jarCookieToEditForm(jar);
      expect('partitionCrossSite' in form).toBe(false);
      expect('partitionCrossSite' in jarCookieToKey(jar)).toBe(false);
      expect('partitionCrossSite' in formToEdit(form)).toBe(false);
      expect('partitionCrossSite' in jarToRow(jar, 'request', 'request-jar')).toBe(false);
    }
    expect('partitionKey' in jarCookieToKey(PLAIN)).toBe(false);
  });

  it('a form is dirty against one that differs in the second fact alone, and catches it up untouched', () => {
    const before: CookieEditFormValues = jarCookieToEditForm(SAME_SITE);
    const after: CookieEditFormValues = jarCookieToEditForm(CROSS_SITE);
    expect(editFormsEqual(before, after)).toBe(false);
    expect(mergeEditFormWithCanonical(before, before, after).partitionCrossSite).toBe(true);
  });
});

describe('one cookie, by its whole key', () => {
  it('two cookies that differ in the second fact alone are two keys, two rows and two tabs', () => {
    expect(jarKeysSameCookie(jarCookieToKey(SAME_SITE), jarCookieToKey(CROSS_SITE))).toBe(false);
    expect(jarCookieRowKey(SAME_SITE)).not.toBe(jarCookieRowKey(CROSS_SITE));
    expect(cookieTabId(jarCookieToKey(SAME_SITE))).not.toBe(cookieTabId(jarCookieToKey(CROSS_SITE)));
    expect(unionSiteJars([{ url: APP, cookies: [PLAIN, SAME_SITE, CROSS_SITE] }])).toHaveLength(3);
  });

  it('a cookie is itself: the key a form predicts is the key the jar holds', () => {
    for (const jar of [PLAIN, SITE_ONLY, SAME_SITE, CROSS_SITE]) {
      expect(jarKeysSameCookie(predictedJarKey(jarCookieToEditForm(jar)), jarCookieToKey(jar))).toBe(true);
    }
  });

  it('leaves the row key and the tab id of an unpartitioned cookie, and of a site-only key, as they were', () => {
    expect(jarCookieRowKey(PLAIN)).toBe('sid\0embed.openheaders.io\0/|');
    expect(jarCookieRowKey(SITE_ONLY)).toBe(`sid\0embed.openheaders.io\0/|${SITE}`);
    expect(cookieTabId(jarCookieToKey(PLAIN))).toBe('cookie:sid:embed.openheaders.io:/:');
    expect(cookieTabId(jarCookieToKey(SITE_ONLY))).toBe(`cookie:sid:embed.openheaders.io:/:${SITE}`);
  });
});

describe('a pasted Cookie header over a name held under two keys', () => {
  it('lands on the cookie whose value it took, and says it replaces that one alone', () => {
    const shared = jarCookieToEditForm(cookie({ name: 'other' }));
    const [row] = planPastedCookies(readCookieHeaders('sid=rotated; user=john.doe'), shared, [CROSS_SITE]);
    expect(row.form).toMatchObject({ partitionKey: SITE, partitionCrossSite: true, value: 'rotated' });
    expect(row.replaced).toBe(CROSS_SITE);
  });

  it('a cookie written under one whole key replaces the one held under that key, never its twin', () => {
    const shared = jarCookieToEditForm({ ...CROSS_SITE, name: 'other' });
    const pasted = readCookieHeaders('Set-Cookie: sid=fresh; Secure; Path=/');
    expect(planPastedCookies(pasted, shared, [PLAIN, SAME_SITE])[0].replaced).toBeNull();
    expect(planPastedCookies(pasted, shared, [PLAIN, SAME_SITE, CROSS_SITE])[0].replaced).toBe(CROSS_SITE);
  });
});
