/**
 * A security scheme of a text that says its type and its one flow the
 * older way, given in the form every newer text writes one in: basic
 * sign-in as the scheme of HTTP sign-in that goes by that name, a
 * scheme of OAuth 2.0 with its one flow under the flow's newer name.
 * What a scheme is one of goes by the form too: its types, where a key
 * is carried, the names of its one flow and what each flow asks.
 */

import { describe, expect, it } from 'vitest';
import {
  OPENAPI_OWN_FLOW,
  openApiFlowWritten,
  openApiKeyPlaces,
  openApiOwnFlowKeywords,
  openApiOwnFlows,
  openApiSchemeForm,
  openApiSchemeTypes,
  openApiSignInRule,
} from '../../src/openapi-sign-in';
import type { SpecVersion } from '../../src/spec-version';

const v = (major: number, minor: number | null): SpecVersion => ({ major, minor, edition: false });

const rule20 = openApiSignInRule(v(2, 0));
const rule31 = openApiSignInRule(v(3, 1));

const AUTHORIZE = 'https://auth.openheaders.io/authorize';
const TOKEN = 'https://auth.openheaders.io/token';

describe('a scheme in the form every newer text writes one in', () => {
  it('has basic sign-in be the scheme of HTTP sign-in of that name', () => {
    expect(openApiSchemeForm(rule20, { type: 'basic', description: 'A name and a password' })).toEqual({
      type: 'http',
      scheme: 'basic',
      description: 'A name and a password',
    });
  });

  it('leaves a scheme of an API key as it is written', () => {
    const scheme = { type: 'apiKey', name: 'X-Api-Key', in: 'header' };
    expect(openApiSchemeForm(rule20, scheme)).toEqual(scheme);
  });

  it('has a scheme of OAuth 2.0 say its one flow under the flow’s newer name', () => {
    expect(
      openApiSchemeForm(rule20, {
        type: 'oauth2',
        description: 'Sign in',
        flow: 'accessCode',
        authorizationUrl: AUTHORIZE,
        tokenUrl: TOKEN,
        scopes: { read: 'Read notes' },
      }),
    ).toEqual({
      type: 'oauth2',
      description: 'Sign in',
      flows: { authorizationCode: { authorizationUrl: AUTHORIZE, tokenUrl: TOKEN, scopes: { read: 'Read notes' } } },
    });
    expect(openApiSchemeForm(rule20, { type: 'oauth2', flow: 'application', tokenUrl: TOKEN, scopes: {} })).toEqual({
      type: 'oauth2',
      flows: { clientCredentials: { tokenUrl: TOKEN, scopes: {} } },
    });
    expect(openApiSchemeForm(rule20, { type: 'oauth2', flow: 'password', tokenUrl: TOKEN })).toEqual({
      type: 'oauth2',
      flows: { password: { tokenUrl: TOKEN } },
    });
    expect(openApiSchemeForm(rule20, { type: 'oauth2', flow: 'implicit', authorizationUrl: AUTHORIZE })).toEqual({
      type: 'oauth2',
      flows: { implicit: { authorizationUrl: AUTHORIZE } },
    });
  });

  it('has a scheme of OAuth 2.0 that names no flow the format knows offer none', () => {
    expect(openApiSchemeForm(rule20, { type: 'oauth2', tokenUrl: TOKEN })).toEqual({ type: 'oauth2', flows: {} });
    expect(openApiSchemeForm(rule20, { type: 'oauth2', flow: 'toString', tokenUrl: TOKEN })).toEqual({
      type: 'oauth2',
      flows: {},
    });
  });

  it('gives a scheme of a newer text, and what is no scheme, as it is written', () => {
    const basic = { type: 'basic' };
    expect(openApiSchemeForm(rule31, basic)).toBe(basic);
    for (const written of [null, undefined, 'basic', ['basic']]) {
      expect(openApiSchemeForm(rule20, written)).toBe(written);
    }
  });
});

describe('the name a text writes a flow under', () => {
  it('is the older name in a text whose schemes say their one flow of themselves', () => {
    expect(openApiFlowWritten(rule20, 'authorizationCode')).toBe('accessCode');
    expect(openApiFlowWritten(rule20, 'clientCredentials')).toBe('application');
    expect(openApiFlowWritten(rule20, 'password')).toBe('password');
    expect(openApiFlowWritten(rule20, 'implicit')).toBe('implicit');
  });

  it('is the name as given in a newer text, and for a flow the older form has no name for', () => {
    expect(openApiFlowWritten(rule31, 'authorizationCode')).toBe('authorizationCode');
    expect(openApiFlowWritten(rule20, 'deviceAuthorization')).toBe('deviceAuthorization');
  });
});

describe('what a scheme is one of, by the form its text writes one in', () => {
  it('is three types in the older form, and five in the newer', () => {
    expect(openApiSchemeTypes(rule20)).toEqual(['basic', 'apiKey', 'oauth2']);
    expect(openApiSchemeTypes(rule31)).toEqual(['apiKey', 'http', 'mutualTLS', 'oauth2', 'openIdConnect']);
  });

  it('carries a key in the query or in a header, and in a cookie too in the newer form', () => {
    expect(openApiKeyPlaces(rule20)).toEqual(['query', 'header']);
    expect(openApiKeyPlaces(rule31)).toEqual(['query', 'header', 'cookie']);
  });

  it('names its one flow by one of four names, under its own keyword, in the older form alone', () => {
    expect(OPENAPI_OWN_FLOW).toBe('flow');
    expect(openApiOwnFlows(rule20)).toEqual(['implicit', 'password', 'application', 'accessCode']);
    expect(openApiOwnFlows(rule31)).toEqual([]);
  });

  it('says of its flow what the flow asks: where a person signs in, where a token is asked, or both, and its scopes', () => {
    expect(openApiOwnFlowKeywords('implicit')).toEqual(['authorizationUrl', 'scopes']);
    expect(openApiOwnFlowKeywords('password')).toEqual(['tokenUrl', 'scopes']);
    expect(openApiOwnFlowKeywords('application')).toEqual(['tokenUrl', 'scopes']);
    expect(openApiOwnFlowKeywords('accessCode')).toEqual(['authorizationUrl', 'tokenUrl', 'scopes']);
  });

  it('says nothing of a flow it does not name, or names by no name of the form', () => {
    expect(openApiOwnFlowKeywords(undefined)).toEqual([]);
    expect(openApiOwnFlowKeywords('authorizationCode')).toEqual([]);
    expect(openApiOwnFlowKeywords('toString')).toEqual([]);
  });
});
