/**
 * Who a mock lets call it, as the mock says it: a page named as a
 * browser sends it, and the one reference its callers' key is kept by.
 */

import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import {
  callerKeyForSecret,
  callerKeyName,
  callerKeySecret,
  isMockCallerKey,
  MOCK_CALLER_KEY_HEADER,
  mockOriginOf,
} from '../../src/mock';
import { MockOriginSchema } from '../../src/schemas/mock';
import { makeMock } from './fixtures';

const EXTENSION = 'chrome-extension://abcdefghijklmnopabcdefghijklmnop';

const PAGES: Array<[string, string]> = [
  ['https://openheaders.io', 'https://openheaders.io'],
  ['  https://App.OpenHeaders.io/  ', 'https://app.openheaders.io'],
  ['https://openheaders.io/notes?tag=home#top', 'https://openheaders.io'],
  ['https://openheaders.io:443', 'https://openheaders.io'],
  ['http://localhost:5173/', 'http://localhost:5173'],
  ['http://[::1]:5173', 'http://[::1]:5173'],
  ['https://john:doe@openheaders.io', 'https://openheaders.io'],
  [`${EXTENSION}/popup.html`, EXTENSION],
];

describe('mockOriginOf', () => {
  it.each(PAGES)('reads "%s" as %s', (text, origin) => {
    expect(mockOriginOf(text)).toBe(origin);
  });

  it('gives a page as the mock’s schema takes it', () => {
    for (const [text] of PAGES) expect(v.is(MockOriginSchema, mockOriginOf(text))).toBe(true);
  });

  it.each([
    '',
    'null',
    'openheaders.io',
    'localhost:5173',
    'file:///notes.html',
    'https://',
    'about:blank',
    'data:text/html,hi',
  ])('takes no page from "%s"', (text) => {
    expect(mockOriginOf(text)).toBeNull();
  });
});

describe('a caller key', () => {
  it('travels in one header', () => {
    expect(MOCK_CALLER_KEY_HEADER).toBe('x-api-key');
  });

  it('is handed over under its reference’s own text', () => {
    expect(callerKeyName(makeMock())).toBeNull();
    expect(callerKeyName(makeMock({ callerKey: '{{vault.mockKey}}' }))).toBe('vault.mockKey');
    expect(callerKeyName(makeMock({ callerKey: '{{ vault.mockKey }}' }))).toBe('vault.mockKey');
  });

  it('has no name where its reference does not read', () => {
    expect(callerKeyName(makeMock({ callerKey: '{{nowhere.mockKey}}' }))).toBeNull();
    expect(callerKeyName(makeMock({ callerKey: '' }))).toBeNull();
  });

  it('names its vault secret, and is written from one', () => {
    expect(callerKeyForSecret('mockKey')).toBe('{{vault.mockKey}}');
    expect(callerKeySecret(callerKeyForSecret('team key'))).toBe('team key');
    expect(callerKeySecret('{{ vault.mockKey }}')).toBe('mockKey');
    expect(callerKeySecret('{{env.mockKey}}')).toBeNull();
    expect(callerKeySecret('')).toBeNull();
  });

  it('reads as the schema reads it', () => {
    expect(isMockCallerKey('{{vault.mockKey}}')).toBe(true);
    for (const text of ['', 'vault.mockKey', '{{env.mockKey}}', '{{vault.a}} {{vault.b}}', callerKeyForSecret('a}b')]) {
      expect(isMockCallerKey(text)).toBe(false);
    }
  });
});
