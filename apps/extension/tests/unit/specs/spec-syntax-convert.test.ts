/**
 * A spec's text converted between YAML and JSON: what each way writes,
 * what a number keeps, how many comments a text held, and what is
 * refused with a sentence.
 */

import { convertSpecText, type SpecConversion } from '@openheaders/ui/workbench/components/specs/spec-syntax-convert';
import { describe, expect, it } from 'vitest';

const SPACES = { tabSize: 2, insertSpaces: true };

function converted(result: SpecConversion): string {
  if (!result.ok) throw new Error(`refused: ${result.message}`);
  return result.text;
}

function refusal(result: SpecConversion): string {
  if (result.ok) throw new Error('converted');
  return result.message;
}

const NOTES_YAML = [
  'openapi: 3.1.0',
  'info:',
  '  title: Notes',
  "  version: '1.0'",
  'servers:',
  '  - url: https://api.openheaders.io',
  'paths:',
  '  /notes:',
  '    get:',
  '      summary: List notes',
  '      responses:',
  '        200:',
  '          description: OK',
  'tags: []',
  '',
].join('\n');

const NOTES_JSON = [
  '{',
  '  "openapi": "3.1.0",',
  '  "info": {',
  '    "title": "Notes",',
  '    "version": "1.0"',
  '  },',
  '  "servers": [',
  '    {',
  '      "url": "https://api.openheaders.io"',
  '    }',
  '  ],',
  '  "paths": {',
  '    "/notes": {',
  '      "get": {',
  '        "summary": "List notes",',
  '        "responses": {',
  '          "200": {',
  '            "description": "OK"',
  '          }',
  '        }',
  '      }',
  '    }',
  '  },',
  '  "tags": []',
  '}',
  '',
].join('\n');

describe('YAML to JSON', () => {
  it('writes the document out in JSON, a key that is a number as its text', () => {
    expect(converted(convertSpecText(NOTES_YAML, 'json', SPACES))).toBe(NOTES_JSON);
  });

  it('indents as the editor does', () => {
    const tabs = converted(convertSpecText('a:\n  b: 1\n', 'json', { tabSize: 4, insertSpaces: false }));
    expect(tabs).toBe('{\n\t"a": {\n\t\t"b": 1\n\t}\n}\n');
    const four = converted(convertSpecText('a:\n  b: 1\n', 'json', { tabSize: 4, insertSpaces: true }));
    expect(four).toBe('{\n    "a": {\n        "b": 1\n    }\n}\n');
  });

  it('keeps every digit of a long integer and a number’s own spelling where JSON has it', () => {
    const yaml = 'id: 12345678901234567890123\nversion: 1.0\nratio: 1.10\nmask: 0x1F\nplus: +5\nsmall: 1e-7\n';
    expect(converted(convertSpecText(yaml, 'json', SPACES))).toBe(
      '{\n  "id": 12345678901234567890123,\n  "version": 1.0,\n  "ratio": 1.10,\n  "mask": 31,\n  "plus": 5,\n  "small": 1e-7\n}\n',
    );
  });

  it('writes an alias out where it stands', () => {
    const yaml = 'base: &base\n  type: object\ncopy: *base\n';
    expect(JSON.parse(converted(convertSpecText(yaml, 'json', SPACES)))).toEqual({
      base: { type: 'object' },
      copy: { type: 'object' },
    });
  });

  it('says how many comment lines the text held; a # inside a string is not one', () => {
    const yaml = [
      '# Notes API',
      '# second line',
      '',
      '# after a blank line',
      'openapi: 3.1.0 # trailing',
      'info:',
      '  title: "Notes # not a comment"',
      '  # inside',
      '  version: 1.0.0',
      'paths: {}',
      '# the end',
      '',
    ].join('\n');
    const result = convertSpecText(yaml, 'json', SPACES);
    expect(result).toMatchObject({ ok: true, commentsLost: 6 });
    expect(converted(result)).not.toContain('after a blank line');
    expect(converted(result)).toContain('"Notes # not a comment"');
    expect(convertSpecText(NOTES_YAML, 'json', SPACES)).toMatchObject({ ok: true, commentsLost: 0 });
  });

  it('reads JSON as it reads YAML, so a JSON text is laid out again', () => {
    expect(converted(convertSpecText('{"a":[1,{"b":null}],"c":true}', 'json', SPACES))).toBe(
      '{\n  "a": [\n    1,\n    {\n      "b": null\n    }\n  ],\n  "c": true\n}\n',
    );
  });
});

describe('JSON to YAML', () => {
  it('opens collections into blocks and drops the quotes a string does not need', () => {
    expect(converted(convertSpecText(NOTES_JSON, 'yaml', SPACES))).toBe(
      [
        'openapi: 3.1.0',
        'info:',
        '  title: Notes',
        '  version: "1.0"',
        'servers:',
        '  - url: https://api.openheaders.io',
        'paths:',
        '  /notes:',
        '    get:',
        '      summary: List notes',
        '      responses:',
        '        "200":',
        '          description: OK',
        'tags: []',
        '',
      ].join('\n'),
    );
  });

  it('keeps a long integer whole, a long string on its line and a text of lines as a block', () => {
    const long = 'word '.repeat(40).trim();
    const json = JSON.stringify({ id: 0, long, lines: 'first\nsecond' }).replace(
      '"id":0',
      '"id":12345678901234567890123',
    );
    expect(converted(convertSpecText(json, 'yaml', SPACES))).toBe(
      `id: 12345678901234567890123\nlong: ${long}\nlines: |-\n  first\n  second\n`,
    );
  });

  it('reads a JSON text indented with tabs, and indents as the editor does', () => {
    const json = '{\n\t"a": {\n\t\t"b": ["c"]\n\t}\n}\n';
    expect(converted(convertSpecText(json, 'yaml', { tabSize: 4, insertSpaces: true }))).toBe(
      'a:\n    b:\n        - c\n',
    );
  });

  it('opens a YAML text written in braces too, its comments kept', () => {
    const result = convertSpecText('# flow\npaths: { /notes: { get: { summary: List notes } } }\n', 'yaml', SPACES);
    expect(result).toEqual({
      ok: true,
      text: '# flow\npaths:\n  /notes:\n    get:\n      summary: List notes\n',
      commentsLost: 0,
    });
  });
});

describe('there and back', () => {
  it('the document reads the same after both conversions', () => {
    const json = converted(convertSpecText(NOTES_YAML, 'json', SPACES));
    const yaml = converted(convertSpecText(json, 'yaml', SPACES));
    expect(converted(convertSpecText(yaml, 'json', SPACES))).toBe(json);
    expect(converted(convertSpecText(yaml, 'yaml', SPACES))).toBe(yaml);
  });
});

describe('what is refused', () => {
  it('a text that does not parse, with the parser’s sentence and not its excerpt', () => {
    const message = refusal(convertSpecText('a: [1, 2\nb: 3\n', 'json', SPACES));
    expect(message).toMatch(/at line 2, column 1$/);
    expect(message).not.toContain('\n');
    expect(refusal(convertSpecText('{"a": 1,, "b": 2}', 'yaml', SPACES))).toMatch(/at line 1/);
  });

  it('two documents in one text', () => {
    expect(refusal(convertSpecText('a: 1\n---\nb: 2\n', 'json', SPACES))).toMatch(/multiple documents/);
  });

  it('a number JSON cannot spell, with its line', () => {
    expect(refusal(convertSpecText('a: 1\nmax: .inf\n', 'json', SPACES))).toBe(
      'JSON has no spelling for .inf at line 2',
    );
    expect(convertSpecText('a: 1\nmax: .inf\n', 'yaml', SPACES)).toMatchObject({ ok: true });
  });

  it('a key that is a list', () => {
    expect(refusal(convertSpecText('a: 1\n? [x, y]\n: z\n', 'json', SPACES))).toBe(
      'A key that is a list or a mapping has no spelling in JSON at line 2',
    );
  });
});
