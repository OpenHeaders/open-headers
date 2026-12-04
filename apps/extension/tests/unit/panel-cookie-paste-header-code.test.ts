import { readCookieHeaderCode } from '@openheaders/ui/panel/data/cookies/cookie-paste-header-code';
import { describe, expect, it } from 'vitest';

const NOW = Date.UTC(2026, 10, 20, 17, 0, 0);

function read(text: string) {
  const reading = readCookieHeaderCode(text, NOW);
  if (reading === null) throw new Error(`no header found in: ${text}`);
  return reading;
}

/** Each group's cookies as `name=value`, group by group. */
function pairs(text: string): string[][] {
  return read(text).groups.map((group) => group.map((cookie) => `${cookie.name}=${cookie.value}`));
}

const BOTH = [['sid=abc123', 'theme=dark']];
// biome-ignore lint/suspicious/noTemplateCurlyInString: pasted code that interpolates, read as text
const INTERPOLATING = '{ "cookie": `sid=${token}` }';

describe('readCookieHeaderCode — a header named beside its value', () => {
  it('reads an entry of a headers object, quoted as a copied request writes it', () => {
    expect(
      pairs(
        'fetch("https://openheaders.io/", {\n  "headers": {\n    "accept": "*/*",\n    "cookie": "sid=abc123; theme=dark"\n  },\n  "method": "GET"\n});',
      ),
    ).toEqual(BOTH);
    expect(pairs("headers = {'Cookie': 'sid=abc123; theme=dark'}")).toEqual(BOTH);
  });

  it('reads the bare word as an object’s key', () => {
    expect(pairs("axios.get(url, { headers: { Cookie: 'sid=abc123; theme=dark' } })")).toEqual(BOTH);
    expect(pairs('const headers = { cookie : "sid=abc123; theme=dark" }')).toEqual(BOTH);
  });

  it('reads a name assigned its value', () => {
    expect(
      pairs('Invoke-WebRequest -Uri "https://openheaders.io/" -Headers @{ "cookie"="sid=abc123; theme=dark" }'),
    ).toEqual(BOTH);
  });

  it('reads a name and a value given as two arguments', () => {
    expect(pairs('xhr.setRequestHeader("Cookie", "sid=abc123; theme=dark")')).toEqual(BOTH);
    expect(pairs("headers.set('cookie', 'sid=abc123; theme=dark');")).toEqual(BOTH);
  });

  it('reads a record that gives the name and the value under their own keys', () => {
    expect(pairs('{"name": "cookie", "value": "sid=abc123; theme=dark"}')).toEqual(BOTH);
    expect(pairs("{ name: 'Cookie', value: 'sid=abc123; theme=dark' }")).toEqual(BOTH);
  });

  it('reads a Set-Cookie as the whole cookie it states, and a list of them one by one', () => {
    const one = read('headers.append("Set-Cookie", "a=1; Path=/account; Secure")').groups;
    expect(one).toHaveLength(1);
    expect(one[0][0].stated).toMatchObject({ path: '/account', secure: true });

    const several = read("res.setHeader('Set-Cookie', ['a=1; Path=/', 'b=2; HttpOnly'])").groups;
    expect(several.map(([cookie]) => cookie.name)).toEqual(['a', 'b']);
    expect(several[1][0].stated).toMatchObject({ httpOnly: true });
  });

  it('undoes the escapes of the string and keeps the value as the cookie holds it', () => {
    expect(pairs('{"cookie": "prefs={\\"t\\":1}; tz=Europe%2FMadrid"}')).toEqual([
      ['prefs={"t":1}', 'tz=Europe%2FMadrid'],
    ]);
  });

  it('reads every header the code carries', () => {
    expect(pairs('h.set("Cookie", "a=1");\nh.set("Set-Cookie", "b=2; Path=/");')).toEqual([['a=1'], ['b=2']]);
  });

  it('counts a value that is not written out, under a quoted name, as not read', () => {
    expect(read('xhr.setRequestHeader("Cookie", token)')).toEqual({ groups: [], unread: 1 });
    expect(read(INTERPOLATING)).toEqual({ groups: [], unread: 1 });
    expect(read('h.set("Cookie", "a=1"); h.set("Cookie", jar.toString())')).toMatchObject({ unread: 1 });
  });
});

describe('readCookieHeaderCode — a name that is no header', () => {
  it('is null for header text — after the bare word, unquoted text is a header line, not code', () => {
    expect(readCookieHeaderCode('Cookie: sid=abc123; theme=dark', NOW)).toBeNull();
    expect(readCookieHeaderCode('cookie: token', NOW)).toBeNull();
    expect(readCookieHeaderCode('Set-Cookie: sid="abc"; Path=/', NOW)).toBeNull();
    expect(readCookieHeaderCode('Host: openheaders.io\nCookie: sid=abc123', NOW)).toBeNull();
  });

  it('is null where the neighbour of the name holds no cookie', () => {
    expect(readCookieHeaderCode('["accept", "cookie", "user-agent"]', NOW)).toBeNull();
    expect(readCookieHeaderCode('{"cookie": "plain"}', NOW)).toBeNull();
    expect(readCookieHeaderCode('{"cookie": 5}', NOW)).toBeNull();
    expect(readCookieHeaderCode('[{"name":"cookie","value":"x"}]', NOW)).toBeNull();
    expect(readCookieHeaderCode('{"name":"sid","value":"cookie"}', NOW)).toBeNull();
    expect(readCookieHeaderCode('if (name == "cookie") {}', NOW)).toBeNull();
    expect(readCookieHeaderCode('Cookie: "sid"', NOW)).toBeNull();
  });

  it('is null for a word that only holds the name', () => {
    expect(readCookieHeaderCode('cookies: "a=1"', NOW)).toBeNull();
    expect(readCookieHeaderCode('my-cookie: "a=1"', NOW)).toBeNull();
    expect(readCookieHeaderCode('document.cookie: "a=1"', NOW)).toBeNull();
    expect(readCookieHeaderCode('"x-cookie": "a=1"', NOW)).toBeNull();
    expect(readCookieHeaderCode('', NOW)).toBeNull();
    expect(readCookieHeaderCode('sid=abc123; theme=dark', NOW)).toBeNull();
  });
});
