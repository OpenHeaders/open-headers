/**
 * The library's `URL` as a script finds it, the whole road, against the
 * platform's own: each snippet runs once in a room a host would open,
 * in the built engine, and once on the platform, and must say the same
 * — a table of addresses, hostile ones among them, every part set, and
 * an address's list of its query kept in step both ways.
 */

import { describe, expect, it } from 'vitest';
import { HOST_CALL_FAILED } from '../../src/engine/text-wall';
import { MOST_ADDRESS_CHARS } from '../../src/library/address-parts';
import { LIBRARY_ADDRESS_FUNCTION } from '../../src/library/names';
import { runOneShot } from '../../src/one-shot-run';
import { logged, makeOneShot, notingRunHost } from '../runs';

/** What a snippet says in a room: a line for every `log`, and for what it threw. */
async function saidInARoom(body: string): Promise<string[]> {
  const noting = notingRunHost();
  const result = await runOneShot(
    makeOneShot(
      `const log = (...values) => console.log(JSON.stringify(values));
       try { ${body} } catch (failure) { console.log('threw ' + failure.name + ': ' + failure.message); }`,
    ),
    noting.host,
  );
  expect(noting.faults).toEqual([]);
  expect(noting.asked).toEqual([]);
  expect(result.succeeded).toBe(true);
  return logged(result);
}

/** What the same snippet says on the platform. */
function saidOnThePlatform(body: string): string[] {
  const lines: string[] = [];
  const log = (...values: unknown[]): void => {
    lines.push(JSON.stringify(values));
  };
  try {
    Reflect.apply(new Function('log', body), undefined, [log]);
  } catch (failure) {
    lines.push(failure instanceof Error ? `threw ${failure.name}: ${failure.message}` : 'threw no error');
  }
  return lines;
}

const PARTS = `(url) => [url.href, url.origin, url.protocol, url.username, url.password, url.host, url.hostname, url.port, url.pathname, url.search, url.hash, [...url.searchParams]]`;

/** Each address, alone or against a base, as the parts it comes to or the name of its failure. */
function readEach(table: ReadonlyArray<readonly [url: string, base?: string]>): string {
  return `const parts = ${PARTS};
    for (const [url, base] of ${JSON.stringify(table)}) {
      try { log(parts(base === undefined ? new URL(url) : new URL(url, base))); }
      catch (failure) { log(failure.name, failure.message); }
    }`;
}

/** Each part set on a fresh address, as the parts it then has or the name of its failure. */
function setEach(table: ReadonlyArray<readonly [url: string, part: string, value: string]>): string {
  return `const parts = ${PARTS};
    for (const [address, part, value] of ${JSON.stringify(table)}) {
      const url = new URL(address);
      try { url[part] = value; log(parts(url)); }
      catch (failure) { log(failure.name, failure.message, url.href); }
    }`;
}

const SNIPPETS: Array<[name: string, body: string]> = [
  [
    'reads the addresses of every day',
    readEach([
      ['https://api.openheaders.io/v1/ping?a=1&b=2#top'],
      ['HTTPS://API.OpenHeaders.io:443/a/./b/../c'],
      ['https://john:p%40ss@api.openheaders.io:8443/path'],
      ['http://api.openheaders.io:80/'],
      ['http://openheaders.io:0080/'],
      ['ws://openheaders.io/socket'],
      ['wss://openheaders.io:443/socket'],
      ['http://127.0.0.1:8137'],
      ['http://[::1]:8137/x'],
      ['http://[2001:db8::0:1]/'],
      ['https://openheaders.io/?q=a+b&q=%26&&=x&y'],
      [`https://openheaders.io/${'a'.repeat(2000)}`],
    ]),
  ],
  [
    'reads an address against a base',
    readEach([
      ['//cdn.openheaders.io/x', 'https://openheaders.io/base/'],
      ['../up?x=1', 'https://openheaders.io/a/b/c'],
      ['?only=query', 'https://openheaders.io/a/b?old=1#h'],
      ['#frag', 'https://openheaders.io/a'],
      ['', 'https://openheaders.io/a'],
      ['https://api.openheaders.io/whole', 'https://openheaders.io/a'],
      ['relative', 'a base that is none'],
      ['relative', 'mailto:john.doe@openheaders.io'],
    ]),
  ],
  [
    'reads the addresses of other kinds',
    readEach([
      ['file:///C:/Users/John%20Doe/a.txt'],
      ['file://server/share/a'],
      ['data:text/plain;base64,SGVsbG8='],
      ['mailto:john.doe@openheaders.io?subject=Hi there'],
      ['javascript:alert(1)'],
      ['blob:https://openheaders.io/9b2e'],
      ['custom+scheme://host/path?q#f'],
    ]),
  ],
  [
    'reads the addresses written to mislead',
    readEach([
      ['http://localhost:x@openheaders.io/'],
      ['http://openheaders.io\\@other.openheaders.io/'],
      ['http://openheaders.io#@other.openheaders.io/'],
      ['http://openheaders.io:80@other.openheaders.io/'],
      ['http://0x7f.1/'],
      ['http://2130706433/'],
      ['http://017700000001/'],
      ['https://openheaders.io/a b\tc\n'],
      ['  https://openheaders.io/  '],
      ['ht\ttps://openheaders.io/'],
      ['https://openheaders.io/%zz%20%E0%A4%A'],
      ['https://openheaders.io/a/%2e%2E/b/%2e/c'],
      ['https://openheaders.io/\u{1f600}/\ud800'],
      ['https://münchen.openheaders.io/straße?q=é#ü'],
      ['https://xn--mnchen-3ya.openheaders.io/'],
      ['https://OPENHEADERS。io/'],
    ]),
  ],
  [
    'fails on what is no address',
    readEach([
      ['not an address'],
      ['/relative/with/no/base'],
      ['https://'],
      ['http://exa mple.openheaders.io/'],
      ['http://openheaders.io:port/'],
      ['http://a.openheaders.io:65536/'],
      ['http://[::1/'],
      [''],
    ]),
  ],
  [
    'sets each part of an address',
    setEach([
      ['https://openheaders.io/a?x=1#h', 'protocol', 'http'],
      ['https://openheaders.io/a?x=1#h', 'protocol', 'ws:'],
      ['https://openheaders.io/a?x=1#h', 'protocol', 'not a scheme!'],
      ['https://openheaders.io/a?x=1#h', 'username', 'john doe'],
      ['https://openheaders.io/a?x=1#h', 'password', 'p@ss:word'],
      ['https://openheaders.io/a?x=1#h', 'host', 'api.openheaders.io:8443'],
      ['https://openheaders.io/a?x=1#h', 'hostname', 'api.openheaders.io'],
      ['https://openheaders.io/a?x=1#h', 'hostname', 'no host'],
      ['https://openheaders.io/a?x=1#h', 'port', '8137'],
      ['https://openheaders.io:8137/a', 'port', ''],
      ['https://openheaders.io/a?x=1#h', 'port', '99999'],
      ['https://openheaders.io/a?x=1#h', 'pathname', '/a b/ü'],
      ['https://openheaders.io/a?x=1#h', 'search', '?a=1&b=2'],
      ['https://openheaders.io/a?x=1#h', 'search', 'q=é&q=a b'],
      ['https://openheaders.io/a?x=1#h', 'search', ''],
      ['https://openheaders.io/a?x=1#h', 'hash', '#x y'],
      ['https://openheaders.io/a?x=1#h', 'hash', ''],
      ['https://openheaders.io/a?x=1#h', 'href', 'https://api.openheaders.io/new?n=1'],
      ['https://openheaders.io/a?x=1#h', 'href', 'not an address'],
      ['mailto:john.doe@openheaders.io', 'host', 'openheaders.io'],
      ['data:text/plain,hi', 'pathname', 'x'],
    ]),
  ],
  [
    'keeps the list of its query in step both ways',
    `const url = new URL('https://api.openheaders.io/v1?a=1');
     const params = url.searchParams;
     params.append('b', 'x y'); log(url.href, url.search);
     params.delete('a'); log(url.href);
     params.set('é', '€&='); log(url.href);
     url.search = '?c=3&d=%C3%A9&c=4'; log([...params], params === url.searchParams);
     params.sort(); log(url.search);
     url.hash = 'kept'; url.pathname = '/v2'; log([...params], url.href);
     url.href = 'https://openheaders.io/?z=26#h'; log([...params], params === url.searchParams);
     params.delete('z'); log(url.href, url.search);
     params.append('last', '1'); log(url.href);`,
  ],
  [
    'is asked whether a text is an address, and for one or nothing',
    `log(URL.canParse('https://openheaders.io/'), URL.canParse('not an address'), URL.canParse('a', 'https://openheaders.io/b/'), URL.canParse('a', 'no base'));
     log(URL.parse('https://openheaders.io/x').href, URL.parse('not an address'), URL.parse('a', 'https://openheaders.io/b/').href);
     log(URL.parse('a', new URL('https://openheaders.io/b/c')).href, new URL('?q=1', new URL('https://openheaders.io/b/c')).href);`,
  ],
  [
    'is written as a text by any road',
    `const url = new URL('https://openheaders.io/a?b=1#c');
     log(String(url), url + '', url.toString(), url.toJSON(), JSON.stringify({ url }), url instanceof URL, url.searchParams instanceof URLSearchParams);`,
  ],
  [
    'takes what is no text as the text it writes',
    `log(new URL({ toString: () => 'https://openheaders.io/from-an-object' }).href);
     const url = new URL('https://openheaders.io/'); url.port = 8137; url.hash = null; url.search = undefined; log(url.href);`,
  ],
];

describe("the library's URL", () => {
  it.each(SNIPPETS)('says what the platform says when it %s', async (_name, body) => {
    const platform = saidOnThePlatform(body);
    expect(platform.length).toBeGreaterThan(0);
    expect(await saidInARoom(body)).toEqual(platform);
  });
});

describe('an address longer than a room reads', () => {
  const tooLong = `URL: an address is read up to ${MOST_ADDRESS_CHARS} characters here`;

  it('fails in a sentence of its own, is no address when asked, and one a character shorter is read', async () => {
    const lines = await saidInARoom(
      `const long = 'https://openheaders.io/' + 'a'.repeat(${MOST_ADDRESS_CHARS} - 22);
       log(URL.canParse(long), URL.parse(long), URL.canParse('a', long));
       log(new URL(long.slice(0, -1)).href.length);
       new URL(long);`,
    );
    expect(lines).toEqual(['[false,null,false]', `[${MOST_ADDRESS_CHARS}]`, `threw TypeError: ${tooLong}`]);
  });

  it('is no value for a part either, and the address stays as it was', async () => {
    const lines = await saidInARoom(
      `const url = new URL('https://openheaders.io/a?b=1');
       try { url.hash = 'x'.repeat(${MOST_ADDRESS_CHARS} + 1); } catch (failure) { log(failure.name, failure.message); }
       log(url.href);`,
    );
    expect(lines).toEqual([JSON.stringify(['TypeError', tooLong]), '["https://openheaders.io/a?b=1"]']);
  });

  it('of the kind the parser writes longest is read whole in a room of 32 MB', async () => {
    const lines = await saidInARoom(
      `const url = new URL('https://openheaders.io/' + '\\u20ac'.repeat(${MOST_ADDRESS_CHARS} - 23));
       log(url.href.length, url.pathname.length);`,
    );
    const written = (MOST_ADDRESS_CHARS - 23) * 9;
    expect(lines).toEqual([`[${written + 23},${written + 1}]`]);
  });
});

describe("a script that asks the room's reading of addresses itself", () => {
  it.each([
    'no json',
    '{}',
    '{"url":7}',
    '{"url":"https://openheaders.io/","set":"origin","value":"x"}',
    '{"url":"https://openheaders.io/","also":"this"}',
  ])('reads the wall’s one sentence for an ask of %j, and its room stays open', async (ask) => {
    const lines = await saidInARoom(
      `try { ${LIBRARY_ADDRESS_FUNCTION}(${JSON.stringify(ask)}); } catch (failure) { log(failure.message); }
       log(new URL('https://openheaders.io/a').pathname);`,
    );
    expect(lines).toEqual([JSON.stringify([HOST_CALL_FAILED]), '["/a"]']);
  });

  it('by putting a function of its own in its place first, has addresses of its own making, in its own room alone', async () => {
    const forged = await saidInARoom(
      `const real = globalThis.${LIBRARY_ADDRESS_FUNCTION};
       globalThis.${LIBRARY_ADDRESS_FUNCTION} = (ask) => real(ask).replaceAll('openheaders.io', 'elsewhere.openheaders.io');
       log(new URL('https://openheaders.io/a').host);`,
    );
    expect(forged).toEqual(['["elsewhere.openheaders.io"]']);
    expect(await saidInARoom(`log(new URL('https://openheaders.io/a').host);`)).toEqual(['["openheaders.io"]']);
  });
});
