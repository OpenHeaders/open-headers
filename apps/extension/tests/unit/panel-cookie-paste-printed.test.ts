import { readPrintedCookies } from '@openheaders/ui/panel/data/cookies/cookie-paste-printed';
import { describe, expect, it } from 'vitest';

const NOW = Date.UTC(2026, 10, 20, 17, 0, 0);

function read(text: string) {
  const reading = readPrintedCookies(text, NOW);
  if (reading === null) throw new Error(`not printed text: ${text}`);
  return reading;
}

/** Each group's cookies as `name=value`, group by group. */
function pairs(text: string): string[][] {
  return read(text).groups.map((group) => group.map((cookie) => `${cookie.name}=${cookie.value}`));
}

describe('readPrintedCookies — the document.cookie string', () => {
  it('takes the quotes a console prints a string in off, whichever they are', () => {
    const cookies = [['sid=abc123', 'theme=dark']];
    expect(pairs("'sid=abc123; theme=dark'")).toEqual(cookies);
    expect(pairs('"sid=abc123; theme=dark"')).toEqual(cookies);
    expect(pairs('`sid=abc123; theme=dark`')).toEqual(cookies);
    expect(pairs('“sid=abc123; theme=dark”')).toEqual(cookies);
    expect(pairs('"sid=abc123; theme=dark";')).toEqual(cookies);
  });

  it('passes over the line that asked for it and the marks beside each line', () => {
    const cookies = [['sid=abc123', 'theme=dark']];
    expect(pairs("document.cookie\n'sid=abc123; theme=dark'")).toEqual(cookies);
    expect(pairs('> document.cookie\n< "sid=abc123; theme=dark"')).toEqual(cookies);
    expect(pairs('window.document.cookie;\n\n"sid=abc123; theme=dark"')).toEqual(cookies);
  });

  it('undoes the escapes of the printed string', () => {
    expect(pairs('"prefs={\\"t\\":1}"')).toEqual([['prefs={"t":1}']]);
  });

  it('reads a quoted line beside lines that are not', () => {
    expect(pairs("'a=1'\nb=2")).toEqual([['a=1'], ['b=2']]);
  });

  it('keeps the quotes of a cookie whose value is quoted — the string does not close the line', () => {
    expect(readPrintedCookies('sid="abc"', NOW)).toBeNull();
    expect(readPrintedCookies('"a"=1; b="2"', NOW)).toBeNull();
    expect(readPrintedCookies('"sid=abc" + suffix', NOW)).toBeNull();
  });
});

describe('readPrintedCookies — a list of name=value strings', () => {
  it('reads the list a console prints, its count in front', () => {
    expect(pairs("(2) ['sid=abc123', 'theme=dark']")).toEqual([['sid=abc123'], ['theme=dark']]);
  });

  it('reads the list copied as JSON, on one line or spread over several', () => {
    expect(pairs('["sid=abc123","theme=dark"]')).toEqual([['sid=abc123'], ['theme=dark']]);
    expect(pairs('[\n  "sid=abc123",\n  "theme=dark"\n]')).toEqual([['sid=abc123'], ['theme=dark']]);
  });

  it('reads an item that is a whole Set-Cookie line as the cookie it states', () => {
    const [[cookie]] = read('["sid=abc123; Path=/account; HttpOnly"]').groups;
    expect(cookie.stated).toMatchObject({ path: '/account', httpOnly: true });
  });

  it('counts an item that holds no cookie as not read', () => {
    expect(read("['sid=abc123', 'stray', 7]")).toMatchObject({ unread: 2 });
    expect(pairs("['sid=abc123', 'stray', 7]")).toEqual([['sid=abc123']]);
  });
});

describe('readPrintedCookies — an object of names to values', () => {
  it('reads each key as a cookie of its own', () => {
    expect(pairs("{sid: 'abc123', theme: 'dark'}")).toEqual([['sid=abc123'], ['theme=dark']]);
    expect(pairs('{"sid":"abc123","theme":"dark"}')).toEqual([['sid=abc123'], ['theme=dark']]);
    expect(read("{sid: 'abc123'}").groups[0][0].stated).toBeUndefined();
  });

  it('counts an object that is neither a cookie nor such a map as not read', () => {
    expect(read('{}')).toEqual({ groups: [], unread: 1 });
    expect(read("{sid: 'abc123', count: 3}")).toEqual({ groups: [], unread: 1 });
    expect(read('{"cookies":[{"name":"sid","value":"abc"}],"origins":[]}')).toEqual({ groups: [], unread: 1 });
  });

  it('never reads an object that names a cookie but gives no value as a cookie called "name"', () => {
    expect(read("{name: 'sid', theme: 'dark'}")).toEqual({ groups: [], unread: 1 });
    expect(read('{"Name":"sid"}')).toEqual({ groups: [], unread: 1 });
  });
});

describe('readPrintedCookies — a cookie object, or a list of them', () => {
  it('reads the object a console prints for a cookie', () => {
    const [[cookie]] = read(
      "{domain: null, expires: 1924992000000, name: 'sid', partitioned: false, path: '/', sameSite: 'strict', secure: true, value: 'abc=='}",
    ).groups;
    expect(cookie).toEqual({
      name: 'sid',
      value: 'abc==',
      stated: { path: '/', sameSite: 'strict', secure: true, expirationDate: 1924992000 },
      ignored: [],
    });
  });

  it('reads a list of cookies copied as JSON, each stating its own attributes', () => {
    const { groups, unread } = read(
      '[{"domain":".openheaders.io","expirationDate":1924992000,"hostOnly":false,"httpOnly":true,"name":"sid","path":"/","sameSite":"no_restriction","secure":true,"session":false,"storeId":"0","value":"abc=="},{"domain":"app.openheaders.io","hostOnly":true,"httpOnly":false,"name":"theme","path":"/","sameSite":"unspecified","secure":false,"session":true,"storeId":"0","value":"dark"}]',
    );
    expect(unread).toBe(0);
    expect(groups.map(([cookie]) => cookie.stated)).toEqual([
      {
        domain: '.openheaders.io',
        path: '/',
        httpOnly: true,
        secure: true,
        sameSite: 'no_restriction',
        expirationDate: 1924992000,
      },
      { domain: 'app.openheaders.io', hostOnly: true, path: '/', httpOnly: false, secure: false },
    ]);
  });

  it('counts a cookie whose name or value is missing as not read, and reads the others', () => {
    const reading = read('[{"name":"sid","value":"abc"},{"name":"theme"},{"name":"","value":"x"}]');
    expect(reading.groups.map(([cookie]) => cookie.name)).toEqual(['sid']);
    expect(reading.unread).toBe(2);
  });

  it('counts the collapsed objects of a preview as not read', () => {
    expect(read('(2) [{…}, {…}]')).toEqual({ groups: [], unread: 2 });
  });
});

describe('readPrintedCookies — text that is not printed output', () => {
  it('is null for header text, code and a value that is cut short or never closes', () => {
    expect(readPrintedCookies('', NOW)).toBeNull();
    expect(readPrintedCookies('sid=abc123; theme=dark', NOW)).toBeNull();
    expect(readPrintedCookies('Set-Cookie: a=1; Path=/', NOW)).toBeNull();
    expect(readPrintedCookies('document.cookie', NOW)).toBeNull();
    expect(readPrintedCookies("{domain: null, name: 'sid', …}", NOW)).toBeNull();
    expect(readPrintedCookies('["sid=abc123", "theme=dark"', NOW)).toBeNull();
    expect(readPrintedCookies('["sid=abc123"] and more', NOW)).toBeNull();
    expect(readPrintedCookies('[names]', NOW)).toMatchObject({ groups: [], unread: 1 });
  });
});
