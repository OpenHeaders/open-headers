/**
 * The name each server of an OpenAPI document goes by, by the version
 * its text declares: none before 3.2; from 3.2 on the name a server
 * says. A name a later server says again is its name all the same, and
 * said to be wrong.
 */

import { describe, expect, it } from 'vitest';
import {
  OPENAPI_NEWEST_SERVER_RULE,
  openApiServerNamesWritten,
  openApiServerRule,
  openApiServers,
} from '../../src/openapi-servers';
import type { SpecVersion } from '../../src/spec-version';

const v = (major: number, minor: number | null): SpecVersion => ({ major, minor, edition: false });

const rule32 = openApiServerRule(v(3, 2));
const rule31 = openApiServerRule(v(3, 1));

const SHOP = [
  { url: 'https://api.openheaders.io', name: 'prod', description: 'Production' },
  { url: 'https://staging.openheaders.io', name: 'staging' },
  { url: 'http://localhost:8088' },
];

describe('what a server says of itself, by version', () => {
  it('is no name before 3.2', () => {
    for (const version of [v(3, 0), v(3, 1), v(3, null), v(2, 0)]) {
      expect(openApiServerRule(version).names).toBe(false);
    }
  });

  it('is a name to go by from 3.2 on', () => {
    for (const version of [v(3, 2), v(3, 3), v(4, 0)]) {
      expect(openApiServerRule(version).names).toBe(true);
    }
  });

  it('is read by the newest rule in a text that declares no version', () => {
    expect(openApiServerRule(null)).toBe(OPENAPI_NEWEST_SERVER_RULE);
  });
});

describe('the names a document’s servers write', () => {
  it('are those of its entries that say one, each where its server stands', () => {
    const written = openApiServerNamesWritten([
      { url: 'https://api.openheaders.io', name: 'prod' },
      { url: 'https://staging.openheaders.io' },
      7,
      { url: 'https://eu.openheaders.io', name: '' },
      { url: 'https://two.openheaders.io', name: 2 },
      { url: 'https://odd.openheaders.io', name: { deep: true } },
    ]);
    expect(written).toEqual([
      { at: 0, name: 'prod' },
      { at: 4, name: '2' },
    ]);
  });

  it('are none for a value that is no list', () => {
    expect(openApiServerNamesWritten(undefined)).toEqual([]);
    expect(openApiServerNamesWritten({ name: 'prod' })).toEqual([]);
  });
});

describe('the name each server goes by in a 3.2 text', () => {
  it('is the name it says, and none for a server that says none', () => {
    const servers = openApiServers(rule32, openApiServerNamesWritten(SHOP));
    expect([...servers.names]).toEqual([
      [0, 'prod'],
      [1, 'staging'],
    ]);
    expect(servers.names.has(2)).toBe(false);
    expect(servers.faults).toEqual([]);
  });

  it('is a name an earlier server says too, and the document is said to be wrong at each later one', () => {
    const servers = openApiServers(
      rule32,
      openApiServerNamesWritten([
        { url: 'https://api.openheaders.io', name: 'prod' },
        { url: 'https://staging.openheaders.io', name: 'staging' },
        { url: 'https://eu.openheaders.io', name: 'prod' },
        { url: 'https://us.openheaders.io', name: 'prod' },
      ]),
    );
    expect([...servers.names.values()]).toEqual(['prod', 'staging', 'prod', 'prod']);
    expect(servers.faults).toEqual([
      { kind: 'repeated-name', at: 2, name: 'prod', first: 0 },
      { kind: 'repeated-name', at: 3, name: 'prod', first: 0 },
    ]);
  });
});

describe('the same servers in a text before 3.2', () => {
  it('go by no name, with nothing wrong', () => {
    const servers = openApiServers(rule31, openApiServerNamesWritten([...SHOP, SHOP[0]]));
    expect(servers.names.size).toBe(0);
    expect(servers.faults).toEqual([]);
  });
});
