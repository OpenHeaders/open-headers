/**
 * What a security scheme of an OpenAPI document says of itself, by the
 * version its text declares: nothing more before 3.2; from 3.2 on the
 * device flow, the address its authorization server's metadata is read
 * at, and that it is no longer to be used.
 */

import { describe, expect, it } from 'vitest';
import {
  OPENAPI_NEWEST_SIGN_IN_RULE,
  openApiOAuthMetadataUrl,
  openApiSchemeDeprecated,
  openApiSignInRule,
} from '../../src/openapi-sign-in';
import type { SpecVersion } from '../../src/spec-version';

const v = (major: number, minor: number | null): SpecVersion => ({ major, minor, edition: false });

const rule32 = openApiSignInRule(v(3, 2));
const rule31 = openApiSignInRule(v(3, 1));

const METADATA = 'https://auth.openheaders.io/.well-known/oauth-authorization-server';

describe('what a security scheme says of itself, by version', () => {
  it('is nothing more before 3.2', () => {
    for (const version of [v(3, 0), v(3, 1), v(3, null), v(2, 0)]) {
      expect(openApiSignInRule(version)).toMatchObject({ deviceFlow: false, serverMetadata: false, deprecates: false });
    }
  });

  it('is the device flow, the metadata address and that it is deprecated from 3.2 on', () => {
    for (const version of [v(3, 2), v(3, 3), v(4, 0)]) {
      expect(openApiSignInRule(version)).toMatchObject({ deviceFlow: true, serverMetadata: true, deprecates: true });
    }
  });

  it('says its type and its one flow the older way before 3.0 alone', () => {
    expect(openApiSignInRule(v(2, 0)).oneFlow).toBe(true);
    for (const version of [v(3, 0), v(3, 1), v(3, null), v(3, 2), v(4, 0)]) {
      expect(openApiSignInRule(version).oneFlow).toBe(false);
    }
    expect(OPENAPI_NEWEST_SIGN_IN_RULE.oneFlow).toBe(false);
  });

  it('is read by the newest rule in a text that declares no version', () => {
    expect(openApiSignInRule(null)).toBe(OPENAPI_NEWEST_SIGN_IN_RULE);
  });
});

describe('a scheme that is no longer to be used', () => {
  it('is one that says so by reading true, in a text whose schemes say it', () => {
    expect(openApiSchemeDeprecated(rule32, { type: 'http', scheme: 'basic', deprecated: true })).toBe(true);
    expect(openApiSchemeDeprecated(rule32, { type: 'http', scheme: 'basic', deprecated: false })).toBe(false);
    expect(openApiSchemeDeprecated(rule32, { type: 'http', scheme: 'basic', deprecated: 'true' })).toBe(false);
    expect(openApiSchemeDeprecated(rule32, { type: 'http', scheme: 'basic' })).toBe(false);
  });

  it('is none in a text of an older version, whatever it writes there', () => {
    expect(openApiSchemeDeprecated(rule31, { type: 'http', scheme: 'basic', deprecated: true })).toBe(false);
  });

  it('is none for what is no scheme', () => {
    expect(openApiSchemeDeprecated(rule32, undefined)).toBe(false);
    expect(openApiSchemeDeprecated(rule32, 'deprecated')).toBe(false);
    expect(openApiSchemeDeprecated(rule32, null)).toBe(false);
  });
});

describe('where a scheme says its authorization server’s metadata is read', () => {
  it('is the address it writes, in a text whose schemes say one', () => {
    expect(openApiOAuthMetadataUrl(rule32, { type: 'oauth2', oauth2MetadataUrl: METADATA })).toBe(METADATA);
  });

  it('is none for a scheme that writes no address there', () => {
    expect(openApiOAuthMetadataUrl(rule32, { type: 'oauth2' })).toBeUndefined();
    expect(openApiOAuthMetadataUrl(rule32, { type: 'oauth2', oauth2MetadataUrl: '  ' })).toBeUndefined();
    expect(openApiOAuthMetadataUrl(rule32, { type: 'oauth2', oauth2MetadataUrl: 7 })).toBeUndefined();
    expect(openApiOAuthMetadataUrl(rule32, null)).toBeUndefined();
  });

  it('is none in a text of an older version, whatever it writes there', () => {
    expect(openApiOAuthMetadataUrl(rule31, { type: 'oauth2', oauth2MetadataUrl: METADATA })).toBeUndefined();
  });
});
