import { readCookiePaste } from '@openheaders/ui/panel/data/cookies/cookie-paste-read';
import { describe, expect, it } from 'vitest';

const NOW = Date.UTC(2026, 10, 20, 17, 0, 0);

/** What the form is handed: each cookie as `name=value`, and the count
 *  of what was not read. */
function read(text: string): { cookies: string[]; unread: number } {
  const { cookies, unread } = readCookiePaste(text, NOW);
  return { cookies: cookies.map((cookie) => `${cookie.name}=${cookie.value}`), unread };
}

const NOTHING = { cookies: [], unread: 0 };

describe('readCookiePaste — one door for every kind of text', () => {
  it('reads header text as before', () => {
    expect(read('sid=abc123; theme=dark')).toEqual({ cookies: ['sid=abc123', 'theme=dark'], unread: 0 });
    expect(read('Set-Cookie: a=1; Path=/\nSet-Cookie: b=2; Secure')).toEqual({ cookies: ['a=1', 'b=2'], unread: 0 });
    expect(read('session=abc123')).toEqual({ cookies: ['session=abc123'], unread: 0 });
    expect(readCookiePaste('session=abc123', NOW).cookies[0].stated).toBeUndefined();
  });

  it('reads code that writes a cookie', () => {
    expect(read('document.cookie = "a=1; path=/"')).toEqual({ cookies: ['a=1'], unread: 0 });
    expect(read('await cookieStore.set("sid", "abc123")')).toEqual({ cookies: ['sid=abc123'], unread: 0 });
    expect(read('chrome.cookies.set({ url: "https://openheaders.io", name: "sid", value: "x" })')).toEqual({
      cookies: ['sid=x'],
      unread: 0,
    });
  });

  it('reads what a console prints', () => {
    expect(read("'sid=abc123; theme=dark'")).toEqual({ cookies: ['sid=abc123', 'theme=dark'], unread: 0 });
    expect(read("(2) ['sid=abc123', 'theme=dark']")).toEqual({ cookies: ['sid=abc123', 'theme=dark'], unread: 0 });
    expect(read("{sid: 'abc123', theme: 'dark'}")).toEqual({ cookies: ['sid=abc123', 'theme=dark'], unread: 0 });
    expect(read('[{"name":"sid","value":"abc"}]')).toEqual({ cookies: ['sid=abc'], unread: 0 });
  });

  it('reads a request copied as a command', () => {
    expect(read("curl 'https://openheaders.io/' -H 'accept: */*' -b 'sid=abc123; theme=dark' --compressed")).toEqual({
      cookies: ['sid=abc123', 'theme=dark'],
      unread: 0,
    });
    expect(read('New-Object System.Net.Cookie("sid", "abc123", "/", ".openheaders.io")')).toEqual({
      cookies: ['sid=abc123'],
      unread: 0,
    });
  });

  it('reads a cookie header carried in code', () => {
    expect(read('xhr.setRequestHeader("Cookie", "sid=abc123; theme=dark")')).toEqual({
      cookies: ['sid=abc123', 'theme=dark'],
      unread: 0,
    });
    expect(read('{"name": "cookie", "value": "sid=abc123; theme=dark"}')).toEqual({
      cookies: ['sid=abc123', 'theme=dark'],
      unread: 0,
    });
  });

  it('reads the cookie lines of a block of headers, and none of the others', () => {
    expect(
      read(
        'GET / HTTP/1.1\nCache-Control: max-age=0\nAuthorization: Basic dXNlcjpwYXNz==\nCookie: sid=abc123; theme=dark',
      ),
    ).toEqual({ cookies: ['sid=abc123', 'theme=dark'], unread: 0 });
    expect(read('cookie:\nsid=abc123')).toEqual({ cookies: ['sid=abc123'], unread: 0 });
  });

  it('takes the most telling kind first — a statement over a header, a header in code over a printed value', () => {
    expect(read('document.cookie = "a=1";\nfetch(url, { headers: { "cookie": "b=2" } })')).toEqual({
      cookies: ['a=1'],
      unread: 0,
    });
    expect(read('{"cookie": "sid=abc123; theme=dark"}')).toEqual({ cookies: ['sid=abc123', 'theme=dark'], unread: 0 });
    expect(read('{"cookie": "plain"}')).toEqual({ cookies: ['cookie=plain'], unread: 0 });
    expect(read('[{"name":"cookie","value":"x"}]')).toEqual({ cookies: ['cookie=x'], unread: 0 });
  });

  it('reads a text that writes a cookie as its statements alone', () => {
    expect(read('document.cookie = "a=1; path=/"\n\'a=1; path=/\'')).toEqual({ cookies: ['a=1'], unread: 0 });
    expect(read('const note = "x=1";\ndocument.cookie = "a=1"')).toEqual({ cookies: ['a=1'], unread: 0 });
  });

  it('reads the statements it can and counts the ones it cannot', () => {
    expect(read('document.cookie = token\ndocument.cookie = "b=2"')).toEqual({ cookies: ['b=2'], unread: 1 });
  });

  it('reads a cookie file', () => {
    expect(read('# Netscape HTTP Cookie File\n.openheaders.io\tTRUE\t/\tTRUE\t1924992000\tsid\tabc123')).toEqual({
      cookies: ['sid=abc123'],
      unread: 0,
    });
  });

  it('reads the cookies a saved document lists, over the headers beside them', () => {
    const entry = {
      request: {
        headers: [{ name: 'cookie', value: 'sid=abc123; theme=dark' }],
        cookies: [{ name: 'sid', value: 'abc123', path: '/account', httpOnly: true }],
      },
    };
    const listed = readCookiePaste(JSON.stringify(entry), NOW);
    expect(listed.cookies.map((cookie) => cookie.name)).toEqual(['sid']);
    expect(listed.cookies[0].stated).toMatchObject({ path: '/account', httpOnly: true });

    const emptied = JSON.stringify({ request: { ...entry.request, cookies: [] } });
    expect(read(emptied)).toEqual({ cookies: ['sid=abc123', 'theme=dark'], unread: 0 });
  });

  it('never takes a document that only mentions a command for the command', () => {
    const har = JSON.stringify({
      log: {
        entries: [{ response: { cookies: [], content: { text: 'run\n; curl -b "x=1" https://openheaders.io/' } } }],
      },
    });
    expect(read(har)).toEqual({ cookies: [], unread: 1 });
  });

  it('holds nothing for empty or wordy text', () => {
    expect(read('')).toEqual(NOTHING);
    expect(read('just some words')).toEqual(NOTHING);
    expect(read('console.log(document.cookie)')).toEqual(NOTHING);
  });
});

describe('readCookiePaste — a name that is no name refuses its whole line', () => {
  it('keeps the quotes of a quoted value, and refuses a quoted name', () => {
    expect(read('sid="abc"')).toEqual({ cookies: ['sid="abc"'], unread: 0 });
    expect(read('"a"=1; b="2"')).toEqual({ cookies: [], unread: 1 });
  });

  it('refuses a name that holds whitespace, a quote or a bracket', () => {
    for (const line of ['two words=1', "o'brien=1", 'a`b=1', 'call(x)=1', 'list[0]=1', '{a=1', 'a”b=1']) {
      expect(read(line), line).toEqual({ cookies: [], unread: 1 });
    }
  });

  it('takes a name of the characters cookies really carry', () => {
    for (const name of [
      '__Host-token',
      '_ga_ABC123',
      'ajs%3Atest',
      'connect.sid',
      'a:b',
      'wp-settings-1',
      'AMCV_x%40y',
    ]) {
      expect(read(`${name}=1`), name).toEqual({ cookies: [`${name}=1`], unread: 0 });
    }
  });

  it('refuses every cookie of the line the name came from — its other values are no more to be trusted', () => {
    expect(read("wget --header='Cookie: sid=abc123; theme=dark' https://openheaders.io/")).toEqual({
      cookies: [],
      unread: 1,
    });
    expect(read("curl 'https://openheaders.io/' -b 'two words=1; sid=abc123'")).toEqual({ cookies: [], unread: 1 });
    expect(read('h.set("Cookie", "o(x)=1; sid=abc123")')).toEqual({ cookies: [], unread: 1 });
  });

  it('reads the lines beside a refused one, and counts it', () => {
    expect(read('two words=1; a=2\nsid=abc123; theme=dark')).toEqual({
      cookies: ['sid=abc123', 'theme=dark'],
      unread: 1,
    });
    expect(read('Cache-Control: max-age=0\nsid=abc123')).toEqual({ cookies: ['sid=abc123'], unread: 1 });
  });

  it('refuses code it does not read instead of filling the form with it', () => {
    expect(read('if (document.cookie == "a=1") {}')).toEqual({ cookies: [], unread: 1 });
    expect(read('const jar = { sid: "abc" }')).toEqual({ cookies: [], unread: 1 });
    expect(read('Cookies.set("sid", "abc")')).toEqual(NOTHING);
    expect(read("{domain: null, expires: null, name: 'sid', value: 'abc==', …}")).toEqual({ cookies: [], unread: 1 });
    expect(read('domain: null\nname: "sid"\nvalue: "abc=="')).toEqual({ cookies: [], unread: 1 });
  });

  it('refuses a name a printed object or a statement gives, one cookie at a time', () => {
    expect(read("{sid: 'abc', 'two words': 'x'}")).toEqual({ cookies: ['sid=abc'], unread: 1 });
    expect(read('cookieStore.set("two words", "x")\ncookieStore.set("sid", "abc")')).toEqual({
      cookies: ['sid=abc'],
      unread: 1,
    });
  });
});

describe('readCookiePaste — the same cookie stated twice is one cookie', () => {
  it('drops a cookie that repeats in everything it states, and keeps one that differs in anything', () => {
    const { cookies } = readCookiePaste(
      'Set-Cookie: a=1; Path=/\nSet-Cookie: a=1; Path=/\nSet-Cookie: a=1; Path=/account',
      NOW,
    );
    expect(cookies.map((cookie) => cookie.stated?.path)).toEqual(['/', '/account']);
    expect(read('a=1\na=1\na=2')).toEqual({ cookies: ['a=1', 'a=2'], unread: 0 });
  });

  it('keeps a bare pair beside a whole cookie of the same name and value', () => {
    const { cookies } = readCookiePaste('["a=1", "a=1; Path=/", "a=1"]', NOW);
    expect(cookies.map((cookie) => cookie.stated?.path)).toEqual([undefined, '/']);
  });

  it('gives each cookie of a document that records many requests once', () => {
    const request = {
      cookies: [
        { name: 'sid', value: 'abc123', path: '/' },
        { name: 'theme', value: 'dark' },
      ],
    };
    const har = JSON.stringify({
      log: {
        entries: [{ request }, { request }, { request: { cookies: [{ name: 'sid', value: 'rotated', path: '/' }] } }],
      },
    });
    expect(read(har)).toEqual({ cookies: ['sid=abc123', 'theme=dark', 'sid=rotated'], unread: 0 });
  });
});

describe('readCookiePaste — a large or a hostile paste costs its length', () => {
  const within = (text: string, budget: number): void => {
    const started = performance.now();
    readCookiePaste(text, NOW);
    expect(performance.now() - started).toBeLessThan(budget);
  };

  it('passes once over brackets, braces and quotes that never close', () => {
    within('['.repeat(3_000_000), 2500);
    within('{a:'.repeat(1_000_000), 2500);
    within('\'"`'.repeat(1_000_000), 2500);
    within(`document.cookie = ${'a + '.repeat(250_000)}b`, 2500);
  });

  it('reads twenty thousand cookies of a list', () => {
    const list = JSON.stringify(Array.from({ length: 20_000 }, (_, i) => ({ name: `c${i}`, value: 'x', path: '/' })));
    const started = performance.now();
    expect(readCookiePaste(list, NOW).cookies).toHaveLength(20_000);
    expect(performance.now() - started).toBeLessThan(2000);
  });
});
