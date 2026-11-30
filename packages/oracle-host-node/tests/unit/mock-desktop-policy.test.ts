/**
 * Who may call a mock on the desktop app: a Host no page's DNS can
 * point here; a page served from this computer and our extension
 * allowed without being named.
 */

import { CHROMIUM_EXTENSION_IDS } from '@openheaders/core/protocol';
import { describe, expect, it } from 'vitest';
import { desktopMockPolicy } from '../../src/mock';

describe('the Host', () => {
  it('is the place’s own as an IP literal, localhost or an mDNS name, with any port', () => {
    for (const host of [
      'localhost:8141',
      'localhost',
      '127.0.0.1:8141',
      '[::1]:8141',
      '192.168.1.20:8141',
      'desk.local',
    ]) {
      expect(desktopMockPolicy.ownsHost(host)).toBe(true);
    }
  });

  it('is not a name a DNS can hold, and not a missing one', () => {
    for (const host of ['notes.openheaders.io', 'localhost.openheaders.io:8141', '127.openheaders.io', '']) {
      expect(desktopMockPolicy.ownsHost(host)).toBe(false);
    }
    expect(desktopMockPolicy.ownsHost(undefined)).toBe(false);
  });
});

describe('an origin nobody named', () => {
  it('is allowed for a page served from this computer', () => {
    for (const origin of [
      'http://localhost:5173',
      'https://localhost',
      'http://127.0.0.1:3000',
      'http://127.1.2.3',
      'http://[::1]:3000',
    ]) {
      expect(desktopMockPolicy.allowsOrigin(origin)).toBe(true);
    }
  });

  it('is allowed for our extension: its pinned id on Chromium, its scheme elsewhere', () => {
    expect(desktopMockPolicy.allowsOrigin(`chrome-extension://${CHROMIUM_EXTENSION_IDS[0]}`)).toBe(true);
    expect(desktopMockPolicy.allowsOrigin('moz-extension://0d1f9c1e-7b4d-4c1a-9e55-0a6d2f8b1c47')).toBe(true);
    expect(desktopMockPolicy.allowsOrigin('safari-web-extension://0D1F9C1E-7B4D-4C1A-9E55-0A6D2F8B1C47')).toBe(true);
  });

  it('is refused for any other page', () => {
    for (const origin of [
      'https://openheaders.io',
      'http://localhost.openheaders.io',
      'http://127.openheaders.io',
      'http://192.168.1.20:3000',
      'chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      'null',
      '',
    ]) {
      expect(desktopMockPolicy.allowsOrigin(origin)).toBe(false);
    }
  });
});
