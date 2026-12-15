/**
 * Where a document that lists no servers says it is served: a 2.0 text
 * says a host, a base path and its schemes, and is served at one
 * address for each scheme a request is sent over. What it leaves out is
 * said beside the address written without it.
 */

import { describe, expect, it } from 'vitest';
import { OPENAPI_NEWEST_SERVER_RULE, openApiAddresses, openApiServerRule } from '../../src/openapi-servers';
import type { SpecVersion } from '../../src/spec-version';

const v = (major: number, minor: number | null): SpecVersion => ({ major, minor, edition: false });

describe('how a document says where it is served, by version', () => {
  it('is in parts, with no list of servers, before 3.0 alone', () => {
    expect(openApiServerRule(v(2, 0))).toEqual({ names: false, inParts: true });
    for (const version of [v(3, 0), v(3, 1), v(3, null)]) {
      expect(openApiServerRule(version)).toEqual({ names: false, inParts: false });
    }
    expect(openApiServerRule(v(3, 2))).toEqual({ names: true, inParts: false });
    expect(openApiServerRule(null)).toBe(OPENAPI_NEWEST_SERVER_RULE);
  });
});

describe('the addresses a document is served at', () => {
  it('is one for each scheme a request is sent over, in the order they are listed', () => {
    expect(openApiAddresses({ host: 'api.openheaders.io', basePath: '/v1', schemes: ['https', 'http'] })).toEqual({
      urls: ['https://api.openheaders.io/v1', 'http://api.openheaders.io/v1'],
      hostSaid: true,
      schemeSaid: true,
      otherSchemes: [],
      schemesAt: [0, 1],
    });
    expect(openApiAddresses({ host: 'api.openheaders.io', schemes: ['http', 'https'] }).urls).toEqual([
      'http://api.openheaders.io',
      'https://api.openheaders.io',
    ]);
  });

  it('keeps a port the host says, and ends on no slash', () => {
    expect(openApiAddresses({ host: 'localhost:8137', basePath: '/', schemes: ['http'] }).urls).toEqual([
      'http://localhost:8137',
    ]);
    expect(openApiAddresses({ host: 'api.openheaders.io', basePath: '/v1/', schemes: ['https'] }).urls).toEqual([
      'https://api.openheaders.io/v1',
    ]);
    expect(openApiAddresses({ host: 'api.openheaders.io', basePath: 'v1', schemes: ['https'] }).urls).toEqual([
      'https://api.openheaders.io/v1',
    ]);
  });

  it('lists a scheme of a socket apart, as the address of no request', () => {
    const addresses = openApiAddresses({ host: 'api.openheaders.io', schemes: ['wss', 'https', 'ws'] });
    expect(addresses.urls).toEqual(['https://api.openheaders.io']);
    expect(addresses.otherSchemes).toEqual(['wss', 'ws']);
    expect(addresses.schemeSaid).toBe(true);
  });

  it('is written with https where no scheme a request is sent over is listed, and says so', () => {
    for (const schemes of [undefined, [], ['wss'], 'https']) {
      const addresses = openApiAddresses({ host: 'api.openheaders.io', basePath: '/v1', schemes });
      expect(addresses.urls).toEqual(['https://api.openheaders.io/v1']);
      expect(addresses.schemeSaid).toBe(false);
    }
  });

  it('is the base path alone where the document says no host, and says so', () => {
    expect(openApiAddresses({ basePath: '/v1', schemes: ['https'] })).toMatchObject({ urls: ['/v1'], hostSaid: false });
    expect(openApiAddresses({ schemes: ['https'] })).toMatchObject({ urls: [''], hostSaid: false });
    expect(openApiAddresses({ host: '  ' })).toMatchObject({ urls: [''], hostSaid: false });
  });

  it('takes the schemes an operation lists of its own for the document’s, an empty list too', () => {
    const root = { host: 'api.openheaders.io', schemes: ['http'] };
    expect(openApiAddresses(root, ['https']).urls).toEqual(['https://api.openheaders.io']);
    expect(openApiAddresses(root, []).schemeSaid).toBe(false);
    expect(openApiAddresses(root, undefined).urls).toEqual(['http://api.openheaders.io']);
    expect(openApiAddresses(root, 'https').urls).toEqual(['http://api.openheaders.io']);
  });

  it('says where the scheme of each address stands in the list, a scheme no request is sent over passed by', () => {
    const root = { host: 'api.openheaders.io', schemes: ['ws', 'HTTP', 7, 'https'] };
    expect(openApiAddresses(root)).toMatchObject({
      urls: ['http://api.openheaders.io', 'https://api.openheaders.io'],
      schemesAt: [1, 3],
      otherSchemes: ['ws'],
    });
    expect(openApiAddresses(root, ['https']).schemesAt).toEqual([0]);
  });

  it('says no place for an address written with a scheme no list says, and for one with no host', () => {
    expect(openApiAddresses({ host: 'api.openheaders.io' }).schemesAt).toEqual([]);
    expect(openApiAddresses({ host: 'api.openheaders.io', schemes: ['wss'] }).schemesAt).toEqual([]);
    expect(openApiAddresses({ basePath: '/v1', schemes: ['https'] }).schemesAt).toEqual([]);
  });

  it('reads what is no document as one that says nothing', () => {
    for (const root of [null, undefined, 'text', 7]) {
      expect(openApiAddresses(root)).toEqual({
        urls: [''],
        hostSaid: false,
        schemeSaid: false,
        otherSchemes: [],
        schemesAt: [],
      });
    }
  });
});
