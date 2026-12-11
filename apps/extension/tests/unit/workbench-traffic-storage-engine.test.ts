/**
 * The Workbench reaches a browser's cookie jar through a relay, so it
 * cannot ask the jar what it is. It names the jar's engine from the
 * browser the peer says it is — and a write is held to that engine's own
 * rules alone, to no engine's where the peer's browser is another.
 */

import { emptyEditForm } from '@openheaders/ui/panel/data/cookies/cookie-edit';
import { cookieJarEngine } from '@openheaders/ui/panel/data/cookies/cookie-jar-cache';
import { checkCookieWrite } from '@openheaders/ui/panel/data/cookies/cookie-write-check';
import {
  installTrafficStorageHost,
  setTrafficStorageCookieTarget,
} from '@openheaders/ui/workbench/data/traffic-storage-host';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const t = (key: string): string => key;

beforeAll(() => {
  installTrafficStorageHost();
});

afterAll(() => {
  setTrafficStorageCookieTarget(null);
});

describe('the Workbench names the engine of the jar it writes to', () => {
  it.each([
    ['Chrome', 'chromium'],
    ['Edge', 'chromium'],
    ['Firefox', undefined],
    ['Safari', undefined],
    [null, undefined],
  ])('a peer that says it is %s', (browser, engine) => {
    setTrafficStorageCookieTarget('peer-1', browser);
    expect(cookieJarEngine()).toBe(engine);
  });

  it('follows the peer the rail selects, and says nothing once unbound', () => {
    setTrafficStorageCookieTarget('peer-1', 'Chrome');
    expect(cookieJarEngine()).toBe('chromium');
    setTrafficStorageCookieTarget('peer-2', 'Firefox');
    expect(cookieJarEngine()).toBeUndefined();
    setTrafficStorageCookieTarget('peer-1', 'Edge');
    expect(cookieJarEngine()).toBe('chromium');
    setTrafficStorageCookieTarget(null);
    expect(cookieJarEngine()).toBeUndefined();
  });

  it('holds a write to that engine’s own rules alone', () => {
    // A name prefix only Chromium knows: it wants Secure and HttpOnly there.
    const form = { ...emptyEditForm({ domain: 'openheaders.io', secure: true }), name: '__Http-sid', value: 'abc' };

    setTrafficStorageCookieTarget('peer-1', 'Chrome');
    expect(checkCookieWrite(t, form, { engine: cookieJarEngine() }).blocks.map((block) => block.reason)).toEqual([
      'panel.inspector.cookies.edit.constraint.httpPrefix',
    ]);
    setTrafficStorageCookieTarget('peer-2', 'Firefox');
    expect(checkCookieWrite(t, form, { engine: cookieJarEngine() }).blocks).toEqual([]);
  });
});
