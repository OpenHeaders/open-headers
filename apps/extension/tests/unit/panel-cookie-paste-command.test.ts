import { readCookieCommand } from '@openheaders/ui/panel/data/cookies/cookie-paste-command';
import { describe, expect, it } from 'vitest';

const NOW = Date.UTC(2026, 10, 20, 17, 0, 0);

function read(text: string) {
  const reading = readCookieCommand(text, NOW);
  if (reading === null) throw new Error(`not a command: ${text}`);
  return reading;
}

/** Each group's cookies as `name=value`, group by group. */
function pairs(text: string): string[][] {
  return read(text).groups.map((group) => group.map((cookie) => `${cookie.name}=${cookie.value}`));
}

describe('readCookieCommand — curl', () => {
  it('reads the cookie data of a request copied for a POSIX shell, and passes over its other headers', () => {
    const command =
      "curl 'https://openheaders.io/?a=1&b=2' \\\n  -H 'accept: */*' \\\n  -H 'cache-control: max-age=0' \\\n  -b 'sid=abc123; theme=dark' \\\n  -H 'user-agent: Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)'";
    expect(read(command)).toMatchObject({ unread: 0 });
    expect(pairs(command)).toEqual([['sid=abc123', 'theme=dark']]);
    expect(read(command).groups[0].every((cookie) => cookie.stated === undefined)).toBe(true);
  });

  it('reads a cookie header given as a header, whatever its casing', () => {
    expect(
      pairs("curl 'https://openheaders.io/' -H 'User-Agent: Mozilla/5.0' -H 'Cookie: sid=abc123; theme=dark'"),
    ).toEqual([['sid=abc123', 'theme=dark']]);
    expect(pairs('curl "https://openheaders.io/" --header "COOKIE:sid=abc123"')).toEqual([['sid=abc123']]);
  });

  it('reads a request copied for the Windows prompt', () => {
    expect(
      pairs(
        'curl ^"https://openheaders.io/^" ^\r\n  -H ^"accept: */*^" ^\r\n  -b ^"sid=abc123; theme=dark^" ^\r\n  -H ^"user-agent: Mozilla/5.0 ^(Windows NT 10.0; Win64; x64^)^"',
      ),
    ).toEqual([['sid=abc123', 'theme=dark']]);
  });

  it('undoes the quoting of the shell and keeps the value as the cookie holds it', () => {
    expect(pairs('curl "https://openheaders.io/" -H "cookie: sid=abc123; note=\\"hi\\""')).toEqual([
      ['sid=abc123', 'note="hi"'],
    ]);
    expect(pairs("curl 'https://openheaders.io/' -H $'cookie: sid=abc\\u0021; tz=Europe%2FMadrid'")).toEqual([
      ['sid=abc!', 'tz=Europe%2FMadrid'],
    ]);
  });

  it('reads a flag in its long form, with its value against it or unquoted', () => {
    expect(pairs("curl 'https://openheaders.io/' --cookie 'sid=abc123'")).toEqual([['sid=abc123']]);
    expect(pairs('curl https://openheaders.io/ -b sid=abc123')).toEqual([['sid=abc123']]);
    expect(pairs("curl -bsid=abc123 -H'cookie: theme=dark' https://openheaders.io/")).toEqual([
      ['sid=abc123'],
      ['theme=dark'],
    ]);
  });

  it('reads a Set-Cookie given as a header as the cookie it states', () => {
    const [[cookie]] = read("curl 'https://openheaders.io/' -H 'Set-Cookie: a=1; Path=/account; HttpOnly'").groups;
    expect(cookie.stated).toMatchObject({ path: '/account', httpOnly: true });
  });

  it('finds the program by any path, and after other words', () => {
    expect(pairs("/usr/bin/curl 'https://openheaders.io/' -b 'sid=abc'")).toEqual([['sid=abc']]);
    expect(pairs('C:\\tools\\curl.exe ^"https://openheaders.io/^" -b ^"sid=abc^"')).toEqual([['sid=abc']]);
    expect(pairs("$ time curl -s 'https://openheaders.io/' -b 'sid=abc' | jq .")).toEqual([['sid=abc']]);
  });

  it('counts cookie data that names a file as not read', () => {
    expect(read("curl 'https://openheaders.io/' -b cookies.txt")).toEqual({ groups: [], unread: 1 });
  });

  it('holds no cookie for a command that sends none, and never takes its address for one', () => {
    expect(read("curl 'https://openheaders.io/?a=1&b=2' -H 'accept: */*'")).toEqual({ groups: [], unread: 0 });
    expect(read('curl https://openheaders.io/ -H')).toEqual({ groups: [], unread: 0 });
    expect(read("curl 'https://openheaders.io/' -H 'no colon here'")).toEqual({ groups: [], unread: 0 });
  });
});

describe('readCookieCommand — cookies a PowerShell copy builds as objects', () => {
  const copy = [
    '$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession',
    '$session.UserAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"',
    '$session.Cookies.Add((New-Object System.Net.Cookie("sid", "abc123", "/", ".openheaders.io")))',
    '$session.Cookies.Add((New-Object System.Net.Cookie("theme", "da`"rk", "/", ".openheaders.io")))',
    'Invoke-WebRequest -UseBasicParsing -Uri "https://openheaders.io/" -WebSession $session -Headers @{ "accept"="*/*" }',
  ].join('\n');

  it('reads each object as a name and a value, as a Cookie header gives them', () => {
    expect(read(copy)).toMatchObject({ unread: 0 });
    expect(pairs(copy)).toEqual([['sid=abc123'], ['theme=da"rk']]);
    expect(read(copy).groups.every(([cookie]) => cookie.stated === undefined)).toBe(true);
  });

  it('reads a single-quoted string and a doubled quote', () => {
    expect(pairs(`New-Object System.Net.Cookie('sid', 'it''s')`)).toEqual([["sid=it's"]]);
    expect(pairs('[System.Net.Cookie]::new(); system.net.cookie( "a" , "say ""hi""" )')).toEqual([['a=say "hi"']]);
  });

  it('counts an object whose name or value is not written out as not read', () => {
    expect(read('New-Object System.Net.Cookie($name, "abc")')).toEqual({ groups: [], unread: 1 });
    expect(read('New-Object System.Net.Cookie("sid")')).toEqual({ groups: [], unread: 1 });
    expect(read('New-Object System.Net.Cookie("", "abc")')).toEqual({ groups: [], unread: 1 });
    expect(read('New-Object System.Net.Cookie("sid", "abc')).toEqual({ groups: [], unread: 1 });
  });
});

describe('readCookieCommand — text that is no command', () => {
  it('is null for header text, code and a mention of the program inside another word', () => {
    expect(readCookieCommand('', NOW)).toBeNull();
    expect(readCookieCommand('sid=abc123; theme=dark', NOW)).toBeNull();
    expect(readCookieCommand('User-Agent: curl/8.4.0\nCookie: sid=abc', NOW)).toBeNull();
    expect(readCookieCommand('tool=curl; sid=abc', NOW)).toBeNull();
    expect(readCookieCommand('document.cookie = "a=1"', NOW)).toBeNull();
  });

  it('finds the program only where a command starts, never in the middle of a sentence', () => {
    expect(readCookieCommand("please use curl -b 'sid=abc' for this", NOW)).toBeNull();
    expect(pairs("echo start && curl 'https://openheaders.io/' -b 'sid=abc'")).toEqual([['sid=abc']]);
    expect(pairs("cat body.json | curl 'https://openheaders.io/' -b 'sid=abc' -d @-")).toEqual([['sid=abc']]);
    expect(pairs("# fetch it\n  % env TZ=UTC curl 'https://openheaders.io/' -b 'sid=abc'")).toEqual([['sid=abc']]);
    expect(pairs("HTTPS_PROXY=http://127.0.0.1:8137 curl 'https://openheaders.io/' -b 'sid=abc'")).toEqual([
      ['sid=abc'],
    ]);
    expect(pairs("# fetch it\n  % time curl 'https://openheaders.io/' -b 'sid=abc'")).toEqual([['sid=abc']]);
  });
});
