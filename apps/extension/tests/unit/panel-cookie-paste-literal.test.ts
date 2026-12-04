import {
  type Literal,
  readArguments,
  readLiteral,
  readString,
  readWholeValue,
  skipBlank,
  skipQuoted,
} from '@openheaders/ui/panel/data/cookies/cookie-paste-literal';
import { describe, expect, it } from 'vitest';

function literal(text: string): Literal | undefined {
  return readLiteral(text, 0)?.value;
}

const text = (value: string): Literal => ({ kind: 'string', value });
const EXPRESSION: Literal = { kind: 'expression' };
// biome-ignore lint/suspicious/noTemplateCurlyInString: pasted code that interpolates, read as text
const INTERPOLATING = '`sid=${token}; path=/`';

describe('readString', () => {
  it('reads a string in any quote a console takes or prints', () => {
    expect(readString('"a=1; b=2"', 0)).toEqual({ value: 'a=1; b=2', end: 10 });
    expect(readString("'a=1'", 0)?.value).toBe('a=1');
    expect(readString('`a=1`', 0)?.value).toBe('a=1');
  });

  it('reads the curly quotes a chat or a document turns straight ones into', () => {
    expect(readString('“a=1; path=/”', 0)?.value).toBe('a=1; path=/');
    expect(readString('‘a=1’', 0)?.value).toBe('a=1');
    expect(readString('”a=1”', 0)).toBeNull();
  });

  it('undoes the escapes of the string and no other', () => {
    expect(readString('"prefs={\\"t\\":1}"', 0)?.value).toBe('prefs={"t":1}');
    expect(readString("'it\\'s'", 0)?.value).toBe("it's");
    expect(readString('"a\\u003d1\\x3b b"', 0)?.value).toBe('a=1; b');
    expect(readString('"\\u{1F36A}"', 0)?.value).toBe('🍪');
    expect(readString('"tab\\there\\\\"', 0)?.value).toBe('tab\there\\');
    expect(readString('"a%3D1"', 0)?.value).toBe('a%3D1');
  });

  it('reads a string that keeps the other quotes inside it', () => {
    expect(readString(`"it's"`, 0)?.value).toBe("it's");
    expect(readString(`'say "hi"'`, 0)?.value).toBe('say "hi"');
  });

  it('carries a line a backslash continues, and a template across lines', () => {
    expect(readString('"a=1;\\\n path=/"', 0)?.value).toBe('a=1; path=/');
    expect(readString('`a=1;\n path=/`', 0)?.value).toBe('a=1;\n path=/');
  });

  it('is null where no string opens, it never closes, or a template interpolates', () => {
    expect(readString('a=1', 0)).toBeNull();
    expect(readString('"a=1', 0)).toBeNull();
    expect(readString('"a=1\n"', 0)).toBeNull();
    expect(readString(INTERPOLATING, 0)).toBeNull();
    expect(readString('"a\\', 0)).toBeNull();
  });

  it('reads from the index it is given and says where the string ends', () => {
    expect(readString('x = "a=1";', 4)).toEqual({ value: 'a=1', end: 9 });
  });
});

describe('skipQuoted and skipBlank', () => {
  it('passes over a quoted text whatever it holds', () => {
    expect(skipQuoted(`${INTERPOLATING} + x`, 0)).toBe(INTERPOLATING.length);
    expect(skipQuoted('"a\\"b" c', 0)).toBe(6);
    expect(skipQuoted('"never closed', 0)).toBeNull();
    expect(skipQuoted("'stops at the line\n'", 0)).toBeNull();
  });

  it('passes over whitespace and both kinds of comment', () => {
    expect(skipBlank('  \n\t x', 0)).toBe(5);
    expect(skipBlank('// note\nx', 0)).toBe(8);
    expect(skipBlank('/* a\n b */ x', 0)).toBe(11);
    expect(skipBlank('/* never closed', 0)).toBe(15);
    expect(skipBlank('x', 0)).toBe(0);
  });
});

describe('readLiteral — values written out', () => {
  it('reads numbers, booleans and null', () => {
    expect(literal('1924992000000')).toEqual({ kind: 'number', value: 1924992000000 });
    expect(literal('-1')).toEqual({ kind: 'number', value: -1 });
    expect(literal('864e5')).toEqual({ kind: 'number', value: 86400000 });
    expect(literal('0.5')).toEqual({ kind: 'number', value: 0.5 });
    expect(literal('true')).toEqual({ kind: 'boolean', value: true });
    expect(literal('false')).toEqual({ kind: 'boolean', value: false });
    expect(literal('null')).toEqual({ kind: 'null' });
    expect(literal('undefined')).toEqual({ kind: 'null' });
  });

  it('reads an object with quoted or bare keys, a trailing comma and comments', () => {
    expect(literal(`{ name: 'sid', "value": "abc", 3: true, /* note */ secure: true, }`)).toEqual({
      kind: 'object',
      entries: [
        { key: 'name', value: text('sid'), source: "name: 'sid'" },
        { key: 'value', value: text('abc'), source: '"value": "abc"' },
        { key: '3', value: { kind: 'boolean', value: true }, source: '3: true' },
        { key: 'secure', value: { kind: 'boolean', value: true }, source: 'secure: true' },
      ],
    });
  });

  it('reads an array, nested values and JSON spread over lines', () => {
    expect(literal('["a=1", "b=2",]')).toEqual({ kind: 'array', items: [text('a=1'), text('b=2')] });
    expect(literal('[\n  {\n    "name": "sid"\n  }\n]')).toEqual({
      kind: 'array',
      items: [{ kind: 'object', entries: [{ key: 'name', value: text('sid'), source: '"name": "sid"' }] }],
    });
    expect(literal('[]')).toEqual({ kind: 'array', items: [] });
    expect(literal('{}')).toEqual({ kind: 'object', entries: [] });
  });

  it('joins string literals a + joins, across lines too', () => {
    expect(literal('"a=1" + "; path=/"')).toEqual(text('a=1; path=/'));
    expect(literal('"a=1" +\n  "; path=/" +\n  "; secure"')).toEqual(text('a=1; path=/; secure'));
    expect(literal('"a=1"\n  + "; path=/"')).toEqual(text('a=1; path=/'));
  });

  it('says where the value ends', () => {
    expect(readLiteral('"a=1"; next()', 0)?.end).toBe(5);
    expect(readLiteral('x = [1, 2] // done', 4)?.end).toBe(10);
  });
});

describe('readLiteral — what is not written out is an expression, never looked into', () => {
  it('takes a variable, a call, arithmetic and a template that interpolates as an expression', () => {
    expect(literal('token')).toEqual(EXPRESSION);
    expect(literal('Date.now() + 864e5')).toEqual(EXPRESSION);
    expect(literal('60 * 60 * 24')).toEqual(EXPRESSION);
    expect(literal(INTERPOLATING)).toEqual(EXPRESSION);
    expect(literal('new Date("2031-12-18")')).toEqual(EXPRESSION);
    expect(literal('"a=1".trim()')).toEqual(EXPRESSION);
    expect(literal('1n')).toEqual(EXPRESSION);
  });

  it('takes a string joined to anything but a string as an expression', () => {
    expect(literal('"a=" + encodeURIComponent(token) + "; path=/"')).toEqual(EXPRESSION);
    expect(literal('"a=" + 1')).toEqual(EXPRESSION);
    expect(literal('1 + 2')).toEqual(EXPRESSION);
  });

  it('keeps the values around an expression', () => {
    expect(literal("{ name: 'sid', expires: Date.now() + 864e5, path: '/' }")).toEqual({
      kind: 'object',
      entries: [
        { key: 'name', value: text('sid'), source: "name: 'sid'" },
        { key: 'expires', value: EXPRESSION, source: 'expires: Date.now() + 864e5' },
        { key: 'path', value: text('/'), source: "path: '/'" },
      ],
    });
    expect(literal('[fn(a, [b, c]), "x"]')).toEqual({ kind: 'array', items: [EXPRESSION, text('x')] });
  });

  it('takes an object with a shorthand, a spread or a cut-short preview as an expression', () => {
    expect(literal('{ name, value }')).toEqual(EXPRESSION);
    expect(literal('{ ...base, name: "sid" }')).toEqual(EXPRESSION);
    expect(literal("{domain: null, name: 'sid', …}")).toEqual(EXPRESSION);
    expect(literal('[{…}, {…}]')).toEqual({ kind: 'array', items: [EXPRESSION, EXPRESSION] });
  });

  it('ends an expression at the line it ends on, so the next statement is not swallowed', () => {
    const code = 'token\ndocument.cookie = "b=2"';
    expect(readLiteral(code, 0)).toEqual({ value: EXPRESSION, end: 5 });
    const carried = 'base +\n  suffix\nnext()';
    expect(readLiteral(carried, 0)).toEqual({ value: EXPRESSION, end: 15 });
    const chained = 'jar\n  .get("a")\nnext()';
    expect(readLiteral(chained, 0)).toEqual({ value: EXPRESSION, end: 15 });
  });

  it('is null where nothing is written, or a bracket or a quote never closes', () => {
    expect(readLiteral('', 0)).toBeNull();
    expect(readLiteral('   ', 0)).toBeNull();
    expect(readLiteral(';', 0)).toBeNull();
    expect(readLiteral('[1, 2', 0)).toBeNull();
    expect(readLiteral('{ name: "sid"', 0)).toBeNull();
    expect(readLiteral('{ name: "sid }', 0)).toBeNull();
    expect(readLiteral('fn(a, b', 0)).toBeNull();
  });

  it('reads a nesting deeper than it follows as an expression, and stops at one that never closes', () => {
    const deep = `${'['.repeat(80)}1${']'.repeat(80)}`;
    expect(readLiteral(deep, 0)?.end).toBe(deep.length);
    expect(JSON.stringify(literal(deep))).toContain('expression');
    expect(readLiteral('['.repeat(200_000), 0)).toBeNull();
    expect(readLiteral('{a:'.repeat(100_000), 0)).toBeNull();
  });
});

describe('readWholeValue — a text that is one value from its first character to its last', () => {
  it('reads an array or an object that is the whole text, a closing semicolon and blank space aside', () => {
    expect(readWholeValue('["a=1"]')).toEqual({ kind: 'array', items: [text('a=1')] });
    expect(readWholeValue('  {"name": "sid"};\n')?.kind).toBe('object');
    expect(readWholeValue('/* saved */ [1, 2] // end')?.kind).toBe('array');
    expect(readWholeValue('(2) ["a", "b"]', 4)?.kind).toBe('array');
  });

  it('is null for a value that is not all of the text, or not all written out', () => {
    expect(readWholeValue('')).toBeNull();
    expect(readWholeValue('"a=1"')).toBeNull();
    expect(readWholeValue('42')).toBeNull();
    expect(readWholeValue('(2) ["a", "b"]')).toBeNull();
    expect(readWholeValue('const state = {"a": 1}')).toBeNull();
    expect(readWholeValue('{"a": 1} and more')).toBeNull();
    expect(readWholeValue('{"a": 1}, {"b": 2}')).toBeNull();
    expect(readWholeValue('{"a": 1')).toBeNull();
    expect(readWholeValue('{ name, value }')).toBeNull();
    expect(readWholeValue('[1, 2].length')).toBeNull();
  });

  it('keeps a value that is written out around a part that is not', () => {
    expect(readWholeValue('[names, "a=1"]')).toEqual({ kind: 'array', items: [EXPRESSION, text('a=1')] });
  });
});

describe('readArguments', () => {
  it('reads the arguments of a call from just past its bracket', () => {
    const call = 'set("sid", "abc123") // done';
    expect(readArguments(call, 4)).toEqual({ value: [text('sid'), text('abc123')], end: 20 });
    expect(readArguments('set()', 4)).toEqual({ value: [], end: 5 });
  });

  it('keeps an argument that is not written out as an expression', () => {
    expect(readArguments('set(name, "abc", () => {})', 4)?.value).toEqual([EXPRESSION, text('abc'), EXPRESSION]);
  });

  it('is null for a call that never closes or has an empty argument', () => {
    expect(readArguments('set("sid", "abc"', 4)).toBeNull();
    expect(readArguments('set(, "abc")', 4)).toBeNull();
  });
});
