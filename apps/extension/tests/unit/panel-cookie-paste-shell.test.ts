import { readShellWords } from '@openheaders/ui/panel/data/cookies/cookie-paste-shell';
import { describe, expect, it } from 'vitest';

describe('readShellWords — a POSIX shell', () => {
  it('parts bare words at whitespace', () => {
    expect(readShellWords('curl  https://openheaders.io/\t-b sid=abc123\n')).toEqual([
      'curl',
      'https://openheaders.io/',
      '-b',
      'sid=abc123',
    ]);
    expect(readShellWords('')).toEqual([]);
    expect(readShellWords('   ')).toEqual([]);
  });

  it('keeps a single-quoted run whole and as written', () => {
    expect(readShellWords('-H \'cookie: sid=abc123; note="hi" \\n $x\'')).toEqual([
      '-H',
      'cookie: sid=abc123; note="hi" \\n $x',
    ]);
  });

  it('undoes in a double-quoted run only what a backslash escapes there', () => {
    expect(readShellWords('-H "cookie: note=\\"hi\\"; cost=\\$5; path=c:\\dir\\\\"')).toEqual([
      '-H',
      'cookie: note="hi"; cost=$5; path=c:\\dir\\',
    ]);
  });

  it('undoes the escapes of a $-quoted run', () => {
    expect(readShellWords("-H $'cookie: sid=abc\\u0021; theme=it\\'s'")).toEqual([
      '-H',
      "cookie: sid=abc!; theme=it's",
    ]);
  });

  it('joins quoted and bare runs that touch into one word', () => {
    expect(readShellWords(`-H'cookie: a=1'`)).toEqual(['-Hcookie: a=1']);
    expect(readShellWords(`'it'\\''s' "a"b'c'`)).toEqual(["it's", 'abc']);
    expect(readShellWords(`-b ''`)).toEqual(['-b', '']);
  });

  it('carries a line a backslash continues, and takes a backslash before anything else as that thing', () => {
    expect(readShellWords("curl 'https://openheaders.io/' \\\n  -b 'sid=abc123' \\\r\n  --compressed")).toEqual([
      'curl',
      'https://openheaders.io/',
      '-b',
      'sid=abc123',
      '--compressed',
    ]);
    expect(readShellWords('two\\ words')).toEqual(['two words']);
  });

  it('takes a quote that never closes to the end of the text', () => {
    expect(readShellWords("-b 'sid=abc123; theme")).toEqual(['-b', 'sid=abc123; theme']);
    expect(readShellWords('-b "sid=abc123')).toEqual(['-b', 'sid=abc123']);
  });
});

describe('readShellWords — the Windows prompt, told by its careted quotes', () => {
  it('drops each caret, keeps what it escaped and carries a careted line', () => {
    expect(
      readShellWords(
        'curl ^"https://openheaders.io/?a=1^&b=2^" ^\r\n  -H ^"accept: */*^" ^\r\n  -b ^"sid=abc123; theme=dark^" ^\n  -H ^"user-agent: Mozilla/5.0 ^(Windows NT 10.0; Win64; x64^)^"',
      ),
    ).toEqual([
      'curl',
      'https://openheaders.io/?a=1&b=2',
      '-H',
      'accept: */*',
      '-b',
      'sid=abc123; theme=dark',
      '-H',
      'user-agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    ]);
  });

  it('reads a quote escaped inside a quoted run', () => {
    expect(readShellWords('-b ^"note=^\\^"hi^\\^"; pct=50^%^"')).toEqual(['-b', 'note="hi"; pct=50%']);
  });

  it('takes a single quote as a character, not a quote', () => {
    expect(readShellWords(`-b ^"note=it's^" 'a b'`)).toEqual(['-b', "note=it's", "'a", "b'"]);
  });
});
