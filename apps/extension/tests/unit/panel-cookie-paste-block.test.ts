import { readCookieHeaderBlock } from '@openheaders/ui/panel/data/cookies/cookie-paste-block';
import { describe, expect, it } from 'vitest';

const NOW = Date.UTC(2026, 10, 20, 17, 0, 0);

/** Each group's cookies as `name=value`, group by group. */
function pairs(text: string): string[][] {
  return readCookieHeaderBlock(text, NOW).map((group) => group.map((cookie) => `${cookie.name}=${cookie.value}`));
}

describe('readCookieHeaderBlock — text that names no cookie header', () => {
  it('is cookie text itself, read line by line as before', () => {
    expect(pairs('sid=abc123; theme=dark')).toEqual([['sid=abc123', 'theme=dark']]);
    expect(pairs('a=1; Path=/\nb=2')).toEqual([['a=1'], ['b=2']]);
    expect(pairs('just some words')).toEqual([]);
    expect(pairs('')).toEqual([]);
  });

  it('still reads a line of another header as cookie text — only a named block sets it aside', () => {
    expect(pairs('Cache-Control: max-age=0')).toEqual([['Cache-Control: max-age=0']]);
  });
});

describe('readCookieHeaderBlock — a block of headers', () => {
  it('reads the cookie header alone out of a whole request', () => {
    expect(
      pairs(
        'GET / HTTP/1.1\nHost: openheaders.io\nCache-Control: max-age=0\nAuthorization: Basic dXNlcjpwYXNz==\nReferer: https://openheaders.io/?q=1\nCookie: sid=abc123; theme=dark',
      ),
    ).toEqual([['sid=abc123', 'theme=dark']]);
  });

  it('reads every Set-Cookie of a whole response, and none of its body', () => {
    const block =
      'HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nSet-Cookie: sid=abc123; Path=/; HttpOnly\r\nset-cookie: theme=dark; Path=/\r\n\r\n<html><a href="/?x=1">x</a></html>';
    expect(pairs(block)).toEqual([['sid=abc123'], ['theme=dark']]);
    expect(readCookieHeaderBlock(block, NOW)[0][0].stated).toMatchObject({ path: '/', httpOnly: true });
  });

  it('reads a header named with a tab, as a grid copies it', () => {
    expect(pairs('accept\t*/*\ncookie\tsid=abc123; theme=dark')).toEqual([['sid=abc123', 'theme=dark']]);
  });

  it('lets the header name decide what its line holds', () => {
    // `path` is a cookie NAME under a Cookie header.
    expect(pairs('Host: openheaders.io\nCookie: session=abc123; path=/api')).toEqual([['session=abc123', 'path=/api']]);
    expect(pairs('Host: openheaders.io\nSet-Cookie: session=abc123')).toEqual([['session=abc123']]);
    expect(readCookieHeaderBlock('Host: openheaders.io\nSet-Cookie: session=abc123', NOW)[0][0].stated).toBeDefined();
  });
});

describe('readCookieHeaderBlock — a name on one line and its value on the next', () => {
  it('gives the name to the next line', () => {
    expect(pairs('cookie:\nsid=abc123; theme=dark')).toEqual([['sid=abc123', 'theme=dark']]);
    expect(pairs('cookie\nsid=abc123')).toEqual([['sid=abc123']]);
    expect(pairs('Cookie:\n\n  sid=abc123')).toEqual([['sid=abc123']]);
  });

  it('reads the value under a Set-Cookie name as the whole cookie, even a lone pair', () => {
    const groups = readCookieHeaderBlock('set-cookie:\nsid=abc123\nset-cookie:\ntheme=dark; Path=/', NOW);
    expect(groups.map(([cookie]) => cookie.name)).toEqual(['sid', 'theme']);
    expect(groups.every(([cookie]) => cookie.stated !== undefined)).toBe(true);
  });

  it('never reads the value under another header’s name as a cookie', () => {
    expect(pairs('cache-control:\nmax-age=0\ncookie:\nsid=abc123')).toEqual([['sid=abc123']]);
    expect(pairs('cookie:\nsid=abc123\nmax-age=0')).toEqual([['sid=abc123']]);
  });

  it('holds nothing for a name with no value under it', () => {
    expect(pairs('cookie:')).toEqual([]);
    expect(pairs('accept: */*\ncookie:\n')).toEqual([]);
  });
});

describe('readCookieHeaderBlock — a trace with a mark before each line', () => {
  it('reads what was sent and what came back, and passes over the rest', () => {
    const trace =
      '* Connected to openheaders.io\n> GET / HTTP/2\n> Host: openheaders.io\n> Cookie: sid=abc123; theme=dark\n>\n< HTTP/2 200\n< set-cookie: a=1; Path=/; HttpOnly\n< set-cookie: b=2; Path=/\n<\n{ [5 bytes data]';
    expect(pairs(trace)).toEqual([['sid=abc123', 'theme=dark'], ['a=1'], ['b=2']]);
  });
});
