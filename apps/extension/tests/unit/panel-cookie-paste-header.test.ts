import {
  readCookieHeaderLines,
  readCookieHeaders,
  readSetCookieText,
} from '@openheaders/ui/panel/data/cookies/cookie-paste-header';
import { describe, expect, it } from 'vitest';

const NOW = Date.UTC(2026, 10, 20, 17, 0, 0);
const NOW_SEC = NOW / 1000;

function readOne(text: string) {
  const cookies = readCookieHeaders(text, NOW);
  expect(cookies).toHaveLength(1);
  return cookies[0];
}

describe('readCookieHeaders — telling the two headers apart', () => {
  it('reads a line whose every later part is a known attribute as one Set-Cookie', () => {
    const pasted = readOne(
      'ui_eligible=true; domain=openheaders.io; path=/; expires=Sat, 20 Nov 2027 17:00:49 GMT; secure; HttpOnly; SameSite=Lax',
    );
    expect(pasted.name).toBe('ui_eligible');
    expect(pasted.value).toBe('true');
    expect(pasted.stated).toMatchObject({
      domain: 'openheaders.io',
      path: '/',
      secure: true,
      httpOnly: true,
      sameSite: 'lax',
      expirationDate: Date.UTC(2027, 10, 20, 17, 0, 49) / 1000,
    });
    expect(pasted.ignored).toEqual([]);
  });

  it('reads a line with any non-attribute part as a Cookie header of several cookies', () => {
    const cookies = readCookieHeaders('_device_id=6e5d2bdc; _octo=GH1.1.437676022; cpu_bucket=xlg; logged_in=yes', NOW);
    expect(cookies.map((c) => c.name)).toEqual(['_device_id', '_octo', 'cpu_bucket', 'logged_in']);
    expect(cookies.every((c) => c.stated === undefined)).toBe(true);
  });

  it('reads a lone pair as a name and a value, stating nothing else', () => {
    const pasted = readOne('session=abc123');
    expect(pasted).toEqual({ name: 'session', value: 'abc123', ignored: [] });
  });

  it('lets a leading header name decide outright, colon- or tab-separated, any casing', () => {
    expect(readOne('Set-Cookie: session=abc123').stated).toBeDefined();
    expect(readOne('set-cookie\tsession=abc123; Path=/api').stated?.path).toBe('/api');
    // `path` is a cookie NAME here — the prefix says this is a Cookie header.
    expect(readCookieHeaders('Cookie: session=abc123; path=/api', NOW).map((c) => c.name)).toEqual(['session', 'path']);
  });

  it('reads a run of Set-Cookie lines as several cookies', () => {
    const cookies = readCookieHeaders('Set-Cookie: a=1; Path=/\r\nSet-Cookie: b=2; Secure\n\n', NOW);
    expect(cookies.map((c) => c.name)).toEqual(['a', 'b']);
    expect(cookies[1].stated?.secure).toBe(true);
  });

  it('returns nothing for text that holds no pair', () => {
    expect(readCookieHeaders('', NOW)).toEqual([]);
    expect(readCookieHeaders('   \n  ', NOW)).toEqual([]);
    expect(readCookieHeaders('just some words', NOW)).toEqual([]);
    expect(readCookieHeaders('=value-without-a-name', NOW)).toEqual([]);
    expect(readCookieHeaders('Set-Cookie: nameless', NOW)).toEqual([]);
  });
});

describe('readCookieHeaders — splitting', () => {
  it('splits a pair on its first = only and keeps the value verbatim', () => {
    const pasted = readOne('_dd_s_v2=id=7d88a208&created=1795193345493&expire=1795194944359&c=0');
    expect(pasted.name).toBe('_dd_s_v2');
    expect(pasted.value).toBe('id=7d88a208&created=1795193345493&expire=1795194944359&c=0');
  });

  it('never percent-decodes or unquotes a value', () => {
    expect(readOne('tz=Europe%2FMadrid; Path=/').value).toBe('Europe%2FMadrid');
    expect(readOne('theme="dark mode"').value).toBe('"dark mode"');
  });

  it('never splits on the comma inside an Expires date', () => {
    const pasted = readOne('session=abc123; Expires=Wed, 21 Oct 2026 07:28:00 GMT; Path=/');
    expect(pasted.stated?.expirationDate).toBe(Date.UTC(2026, 9, 21, 7, 28, 0) / 1000);
    expect(pasted.stated?.path).toBe('/');
  });

  it('tolerates stray whitespace and a trailing semicolon', () => {
    const pasted = readOne('  session = abc123 ;  Secure ; ');
    expect(pasted.name).toBe('session');
    expect(pasted.value).toBe('abc123');
    expect(pasted.stated?.secure).toBe(true);
  });

  it('keeps the first value of a name a Cookie header repeats, and skips valueless parts', () => {
    const cookies = readCookieHeaders('tz=Europe%2FMadrid; user=john.doe; tz=Europe%2FBerlin; stray', NOW);
    expect(cookies).toEqual([
      { name: 'tz', value: 'Europe%2FMadrid', ignored: [] },
      { name: 'user', value: 'john.doe', ignored: [] },
    ]);
  });
});

describe('readCookieHeaders — what a Set-Cookie line leaves unapplied', () => {
  it('lists attributes the form has no control for, as written', () => {
    expect(readOne('session=abc123; Path=/; Partitioned; Priority=High').ignored).toEqual([
      'Partitioned',
      'Priority=High',
    ]);
  });

  it('lists an unknown attribute only when a header name forced the Set-Cookie reading', () => {
    expect(readOne('Set-Cookie: session=abc123; Path=/; Version=1').ignored).toEqual(['Version=1']);
  });

  it('lists an Expires, Max-Age or SameSite it could not read', () => {
    expect(readOne('session=abc123; Expires=not-a-date').ignored).toEqual(['Expires=not-a-date']);
    expect(readOne('session=abc123; Max-Age=soon').ignored).toEqual(['Max-Age=soon']);
    expect(readOne('session=abc123; SameSite=Sometimes').ignored).toEqual(['SameSite=Sometimes']);
  });

  it('does not list an Expires that a readable Max-Age superseded', () => {
    const pasted = readOne('session=abc123; Expires=not-a-date; Max-Age=3600');
    expect(pasted.ignored).toEqual([]);
    expect(pasted.stated?.expirationDate).toBe(NOW_SEC + 3600);
  });
});

describe('readCookieHeaderLines', () => {
  it('keeps the cookies of each line together, and leaves out a line that holds none', () => {
    const lines = readCookieHeaderLines('Cookie: a=1; b=2\nno pair here\n\nSet-Cookie: c=3; Path=/', NOW);
    expect(lines.map((line) => line.map((cookie) => cookie.name))).toEqual([['a', 'b'], ['c']]);
  });
});

describe('readSetCookieText — a text known to state one cookie', () => {
  it('states the whole cookie even when it is a lone pair', () => {
    expect(readSetCookieText('session=abc123', NOW)).toMatchObject({ name: 'session', value: 'abc123', ignored: [] });
    expect(readSetCookieText('session=abc123', NOW)?.stated).toBeDefined();
  });

  it('never reads a part that is no attribute as a second cookie — it is left unapplied', () => {
    const pasted = readSetCookieText('a=1; b=2; Path=/account', NOW);
    expect(pasted).toMatchObject({ name: 'a', value: '1', ignored: ['b=2'] });
    expect(pasted?.stated?.path).toBe('/account');
  });

  it("takes a leading header name for the cookie's own name — the text is the value alone", () => {
    expect(readSetCookieText('Cookie: a=1', NOW)?.name).toBe('Cookie: a');
  });

  it('is null for a text that names no cookie', () => {
    expect(readSetCookieText('', NOW)).toBeNull();
    expect(readSetCookieText('nameless', NOW)).toBeNull();
    expect(readSetCookieText('=value', NOW)).toBeNull();
    expect(readSetCookieText('; Path=/', NOW)).toBeNull();
  });
});
