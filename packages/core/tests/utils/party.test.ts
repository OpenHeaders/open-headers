import { describe, expect, it } from 'vitest';
import { partyFrom } from '../../src/utils/party';

describe('partyFrom', () => {
  it.each([
    ['https://app.openheaders.io', 'https://api.openheaders.io/x', 'firstParty'],
    ['https://app.openheaders.io', 'http://openheaders.io:8080/x', 'firstParty'],
    ['https://app.openheaders.io', 'wss://stream.openheaders.io/x', 'firstParty'],
    ['https://app.openheaders.io', 'https://openheaders.dev/x', 'thirdParty'],
    ['https://app.openheaders.io', 'https://notopenheaders.io/x', 'thirdParty'],
    ['https://app.openheaders.io', 'https://elsewhere.dev/?u=https://api.openheaders.io/', 'thirdParty'],
    ['https://other.co.uk', 'https://shop.co.uk/x', 'thirdParty'],
    ['http://localhost:3000', 'http://localhost:8080/x', 'firstParty'],
    ['http://127.0.0.1:3000', 'http://127.0.0.1/x', 'firstParty'],
    ['http://[::1]:3000', 'http://[::1]/x', 'firstParty'],
    ['https://app.openheaders.io', 'no address', 'thirdParty'],
    ['null', 'https://openheaders.io/x', 'thirdParty'],
  ])('a page of %s asking for %s: %s', (page, url, party) => {
    expect(partyFrom(page)(url)).toBe(party);
  });
});
