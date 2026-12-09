/**
 * Laying a body out for reading — `shared/body-format/reading.ts`, the
 * one formatter behind the Network panel's read-only body views. Pins:
 *   - which kind each content type is laid out as;
 *   - JSON is re-spaced by its tokens ALONE: one member per line at every
 *     depth, with every number, escape, key and its order as sent;
 *   - a byte order mark and an XSSI guard stay in front of their body;
 *   - a body of records is laid out record by record, by its type or by
 *     its shape, and a stream cut mid-record keeps its last line;
 *   - everything else is shown as sent (`null`): a cut body, a lone value,
 *     two values side by side, a body past the size bound;
 *   - XML is indented between elements with its text as sent; markup that
 *     opens no tag, text a parser refuses and code past the bound are
 *     shown as sent.
 */

import {
  formatCodeForReading,
  formatForReading,
  formatJsonForReading,
  MAX_TOKENIZE_LENGTH,
  READING_CODE_CAP_CHARS,
} from '@openheaders/ui/shared/body-format';
import { READING_GRAMMAR, readingKindOf } from '@openheaders/ui/shared/mime';
import { describe, expect, it } from 'vitest';

/** A text with every space, tab and line break taken out. */
const unspaced = (text: string): string => text.replace(/[ \t\r\n]/g, '');

describe('readingKindOf', () => {
  it.each([
    ['application/json', 'json'],
    ['application/json; charset=utf-8', 'json'],
    ['text/json', 'json'],
    ['application/problem+json', 'json'],
    ['application/vnd.api+json', 'json'],
    ['application/ld+json', 'json'],
    ['application/x-ndjson', 'ndjson'],
    ['application/jsonl', 'ndjson'],
    ['application/json-seq', 'ndjson'],
    ['application/xml', 'xml'],
    ['text/xml; charset=utf-8', 'xml'],
    ['application/rss+xml', 'xml'],
    ['application/soap+xml', 'xml'],
    ['image/svg+xml', 'xml'],
    ['application/xhtml+xml', 'xml'],
    ['text/html', 'html'],
    ['text/css', 'css'],
    ['application/javascript', 'javascript'],
    ['text/ecmascript', 'javascript'],
  ] as const)('%s is laid out as %s', (mime, kind) => {
    expect(readingKindOf(mime)).toBe(kind);
  });

  it.each(['', 'text/plain', 'application/octet-stream', 'application/x-www-form-urlencoded', 'multipart/form-data'])(
    '"%s" has no layout of its own',
    (mime) => {
      expect(readingKindOf(mime)).toBeNull();
    },
  );

  it('highlights records as JSON and XML with its own grammar', () => {
    expect(READING_GRAMMAR.ndjson).toBe('json');
    expect(READING_GRAMMAR.xml).toBe('xml');
  });
});

describe('formatJsonForReading — JSON', () => {
  it('puts one member on each line at every depth, however short the body', () => {
    expect(formatJsonForReading('{"id":7,"name":"John Doe","teams":["core","docs"]}', 'json')).toBe(
      ['{', '  "id": 7,', '  "name": "John Doe",', '  "teams": [', '    "core",', '    "docs"', '  ]', '}'].join('\n'),
    );
  });

  it('keeps empty containers closed on their line', () => {
    expect(formatJsonForReading('{"a":{},"b":[],"c":[{}]}', 'json')).toBe(
      ['{', '  "a": {},', '  "b": [],', '  "c": [', '    {}', '  ]', '}'].join('\n'),
    );
  });

  it.each([
    ['a number past what a double holds', '{"big":9007199254740993}'],
    ['number forms', '{"n":1.0,"e":1e3,"z":-0}'],
    ['escapes', '{"s":"caf\\u00e9 \\/ x"}'],
    ['a key sent twice', '{"dup":1,"dup":2}'],
    ['keys that read as numbers, in the order sent', '{"10":"ten","2":"two","1":"one"}'],
    ['a body already indented with tabs', '{\n\t"id": 7,\n\t"name": "John  Doe"\n}'],
  ])('changes nothing but the spacing of %s', (_what, body) => {
    const formatted = formatJsonForReading(body, 'json');
    expect(formatted).not.toBeNull();
    expect(unspaced(formatted ?? '')).toBe(unspaced(body));
    expect(formatted).toContain('\n');
  });

  it('leaves the spaces inside a string alone', () => {
    expect(formatJsonForReading('{"name":"John  Doe\\t"}', 'json')).toBe('{\n  "name": "John  Doe\\t"\n}');
  });

  it('keeps a byte order mark in front of the body it lays out', () => {
    expect(formatJsonForReading('﻿{"id":7}', 'json')).toBe('﻿{\n  "id": 7\n}');
  });

  it.each([")]}'\n", ")]}',\n", 'while(1);', 'for(;;);', '{}&&'])(
    'keeps the XSSI guard %j on its own line',
    (guard) => {
      expect(formatJsonForReading(`${guard}{"id":7}`, 'json')).toBe(`${guard.trim()}\n{\n  "id": 7\n}`);
    },
  );

  it.each([
    ['a body cut mid-way', '{"id":7,"teams":["core","do'],
    ['a lone value', '"ok"'],
    ['two values side by side', '[1 2 3]'],
    ['prose', 'not json at all'],
    ['nothing', ''],
    ['a guard with no body behind it', ")]}'\nnot json"],
  ])('shows %s as sent', (_what, body) => {
    expect(formatJsonForReading(body, 'json')).toBeNull();
  });

  it('shows a body past the tokenizer’s bound as sent', () => {
    const body = `["${'x'.repeat(MAX_TOKENIZE_LENGTH)}"]`;
    expect(formatJsonForReading(body, 'json')).toBeNull();
  });
});

describe('formatJsonForReading — records', () => {
  const RECORDS = '{"id":1,"name":"John Doe"}\n{"id":2,"name":"Jane Doe"}\n';
  const LAID_OUT = [
    '{',
    '  "id": 1,',
    '  "name": "John Doe"',
    '}',
    '{',
    '  "id": 2,',
    '  "name": "Jane Doe"',
    '}',
  ].join('\n');

  it('lays a body of records out record by record, by its type', () => {
    expect(formatJsonForReading(RECORDS, 'ndjson')).toBe(LAID_OUT);
  });

  it('does the same for a stream served as plain JSON, by its shape', () => {
    expect(formatJsonForReading(RECORDS, 'json')).toBe(LAID_OUT);
    expect(formatJsonForReading(RECORDS.replaceAll('\n', '\r\n'), 'json')).toBe(LAID_OUT);
  });

  it('drops the blank lines between records and keeps a record’s framing byte', () => {
    expect(formatJsonForReading('{"id":1}\n\n\n{"id":2}', 'ndjson')).toBe('{\n  "id": 1\n}\n{\n  "id": 2\n}');
    expect(formatJsonForReading('\u001E{"id":1}\n\u001E{"id":2}\n', 'ndjson')).toBe(
      '\u001E{\n  "id": 1\n}\n\u001E{\n  "id": 2\n}',
    );
  });

  it('keeps the last line of a stream cut mid-record as it came', () => {
    expect(formatJsonForReading('{"id":1}\n{"id":2,"na', 'ndjson')).toBe('{\n  "id": 1\n}\n{"id":2,"na');
  });

  it('takes a single record by its type, and by shape only two or more', () => {
    expect(formatJsonForReading('{"id":1}\n', 'ndjson')).toBe('{\n  "id": 1\n}');
    expect(formatJsonForReading('{"id":1}\nnot a record\n{"id":2}', 'json')).toBeNull();
    expect(formatJsonForReading('not a record\n{"id":2}', 'ndjson')).toBeNull();
  });
});

describe('formatCodeForReading', () => {
  it('indents XML between its elements and leaves the text inside one as sent', async () => {
    const feed =
      '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>  John  Doe  </title>' +
      '<link>https://openheaders.io/</link><description><![CDATA[<b>bold</b> & more]]></description></channel></rss>';
    expect(await formatCodeForReading(feed, 'xml')).toBe(
      [
        '<?xml version="1.0" encoding="UTF-8" ?>',
        '<rss version="2.0">',
        '  <channel>',
        '    <title>  John  Doe  </title>',
        '    <link>https://openheaders.io/</link>',
        '    <description><![CDATA[<b>bold</b> & more]]></description>',
        '  </channel>',
        '</rss>',
        '',
      ].join('\n'),
    );
  });

  it('lays out a namespaced envelope with its empty elements', async () => {
    const envelope =
      '<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body>' +
      '<User id="7"><Name>John Doe</Name><Active/></User></soap:Body></soap:Envelope>';
    const formatted = await formatCodeForReading(envelope, 'xml');
    expect(formatted).toContain('\n    <User id="7">\n      <Name>John Doe</Name>\n      <Active />\n    </User>\n');
  });

  it('lays out CSS, JavaScript and HTML through their own parsers', async () => {
    expect(await formatCodeForReading('a{color:red;margin:0}', 'css')).toBe('a {\n  color: red;\n  margin: 0;\n}\n');
    expect(await formatCodeForReading('function f(a){return a+1}', 'javascript')).toBe(
      'function f(a) {\n  return a + 1;\n}\n',
    );
    expect(await formatCodeForReading('<ul><li>John Doe</li><li>Jane Doe</li></ul>', 'html')).toBe(
      '<ul>\n  <li>John Doe</li>\n  <li>Jane Doe</li>\n</ul>\n',
    );
  });

  it('keeps a script’s double quotes as written', async () => {
    expect(await formatCodeForReading('const a="John Doe"', 'javascript')).toBe('const a = "John Doe";\n');
  });

  it.each([
    ['XML that is not well formed', '<a><b></a>', 'xml'],
    ['markup that opens no tag', '{"id":7,\n  "name":"John Doe"}', 'html'],
    ['XML that opens no tag', 'plain words', 'xml'],
    ['a script the parser refuses', 'function (', 'javascript'],
    ['nothing', '', 'css'],
  ] as const)('shows %s as sent', async (_what, body, kind) => {
    expect(await formatCodeForReading(body, kind)).toBeNull();
  });

  it('shows code past the size bound as sent, without running a parser', async () => {
    const script = `var a = 1;${' '.repeat(READING_CODE_CAP_CHARS)}`;
    expect(await formatCodeForReading(script, 'javascript')).toBeNull();
  });
});

describe('formatForReading', () => {
  it('answers for either path', async () => {
    expect(await formatForReading('{"id":7}', 'json')).toBe('{\n  "id": 7\n}');
    expect(await formatForReading('a{color:red}', 'css')).toBe('a {\n  color: red;\n}\n');
    expect(await formatForReading('"ok"', 'json')).toBeNull();
  });
});
