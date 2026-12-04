/**
 * The room's reading of an address, outside the engine: an ask read as
 * a stranger's text, answered with every part the platform's parser
 * made, or with the word that no address came of it; and no ask longer
 * than a room reads is worked on.
 */

import { describe, expect, it } from 'vitest';
import { address } from '../../src/library/address';
import { MOST_ADDRESS_CHARS } from '../../src/library/address-parts';

function asked(ask: unknown): unknown {
  const answer = address(JSON.stringify(ask));
  if (typeof answer !== 'string') throw new Error('an address is answered at once');
  return JSON.parse(answer);
}

describe("the room's reading of an address", () => {
  it('answers every part of an address as the platform writes each', () => {
    expect(asked({ url: 'HTTPS://john:p%40ss@API.OpenHeaders.io:8443/a/../b?q=1#top' })).toEqual({
      href: 'https://john:p%40ss@api.openheaders.io:8443/b?q=1#top',
      origin: 'https://api.openheaders.io:8443',
      protocol: 'https:',
      username: 'john',
      password: 'p%40ss',
      host: 'api.openheaders.io:8443',
      hostname: 'api.openheaders.io',
      port: '8443',
      pathname: '/b',
      search: '?q=1',
      hash: '#top',
    });
  });

  it('reads an address against a base when one is given', () => {
    expect(asked({ url: '../c?x=1', base: 'https://openheaders.io/a/b/' })).toMatchObject({
      href: 'https://openheaders.io/a/c?x=1',
    });
  });

  it.each([
    [{ url: 'not an address' }],
    [{ url: '/relative/with/no/base' }],
    [{ url: 'relative', base: 'a base that is none' }],
    [{ url: 'https://openheaders.io:port/' }],
  ])('answers that no address came of %j', (ask) => {
    expect(asked(ask)).toBeNull();
  });

  it('sets one part of a parsed address, and answers every part that came of it', () => {
    expect(asked({ url: 'https://openheaders.io/a?x=1', set: 'hostname', value: 'api.openheaders.io' })).toMatchObject({
      href: 'https://api.openheaders.io/a?x=1',
      host: 'api.openheaders.io',
    });
    expect(asked({ url: 'https://openheaders.io/a?x=1', set: 'search', value: '' })).toMatchObject({
      href: 'https://openheaders.io/a',
      search: '',
    });
  });

  it('leaves a part the platform will not take as it was, and no address for an href that is none', () => {
    expect(asked({ url: 'https://openheaders.io/a', set: 'port', value: 'no port' })).toMatchObject({
      href: 'https://openheaders.io/a',
    });
    expect(asked({ url: 'https://openheaders.io/a', set: 'href', value: 'not an address' })).toBeNull();
    expect(asked({ url: 'not an address', set: 'port', value: '8137' })).toBeNull();
  });
});

describe('an ask the room cannot read', () => {
  const long = 'a'.repeat(MOST_ADDRESS_CHARS);

  it.each([
    ['a text that is no JSON', 'https://openheaders.io/'],
    ['no object', JSON.stringify('https://openheaders.io/')],
    ['no address', JSON.stringify({})],
    ['an address that is no text', JSON.stringify({ url: 7 })],
    ['a key the room does not know', JSON.stringify({ url: 'https://openheaders.io/', also: 'this' })],
    ['a part the room does not set', JSON.stringify({ url: 'https://openheaders.io/', set: 'origin', value: 'x' })],
    ['a part that is no part', JSON.stringify({ url: 'https://openheaders.io/', set: '__proto__', value: 'x' })],
    ['a part with no value', JSON.stringify({ url: 'https://openheaders.io/', set: 'port' })],
    [
      'a base and a part at once',
      JSON.stringify({ url: 'a', base: 'https://openheaders.io/', set: 'port', value: '1' }),
    ],
    ['an address longer than a room reads', JSON.stringify({ url: `https://openheaders.io/${long}` })],
    ['a base longer than a room reads', JSON.stringify({ url: 'a', base: `https://openheaders.io/${long}` })],
    [
      'a value longer than a room reads',
      JSON.stringify({ url: 'https://openheaders.io/', set: 'hash', value: `#${long}` }),
    ],
  ])('fails on %s', (_name, text) => {
    expect(() => address(text)).toThrow();
  });

  it('reads an address exactly as long as a room reads', () => {
    const url = `https://openheaders.io/${'a'.repeat(MOST_ADDRESS_CHARS - 23)}`;
    expect(url).toHaveLength(MOST_ADDRESS_CHARS);
    expect(asked({ url })).toMatchObject({ href: url });
  });
});
