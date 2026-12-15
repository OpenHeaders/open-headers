/**
 * A body of an OpenAPI document that is a sequence of items, by the
 * version its text declares: from 3.2 on a content type says the schema
 * of each item beside the whole body's, and a body whose items are each
 * a JSON text is the text of them. Before 3.2 a content type says its
 * whole body's schema alone, and no body is a sequence.
 */

import { describe, expect, it } from 'vitest';
import {
  OPENAPI_NEWEST_BODY_RULE,
  openApiBodyRule,
  openApiBodySchemaKeywords,
  openApiBodySchemas,
  openApiJsonSequence,
  openApiJsonSequenceExample,
  openApiJsonSequenceText,
} from '../../src/openapi-bodies';
import type { SpecVersion } from '../../src/spec-version';

const v = (major: number, minor: number | null): SpecVersion => ({ major, minor, edition: false });

const rule32 = openApiBodyRule(v(3, 2));
const rule31 = openApiBodyRule(v(3, 1));

const ORDERS = [
  { id: 'o-1', total: 12.5 },
  { id: 'o-2', total: 40 },
];
const LINES = '{"id":"o-1","total":12.5}\n{"id":"o-2","total":40}\n';

describe('whether a body can be a sequence of items, by version', () => {
  it('is not so before 3.2', () => {
    for (const version of [v(3, 0), v(3, 1), v(3, null), v(2, 0)]) {
      expect(openApiBodyRule(version).sequences).toBe(false);
    }
  });

  it('is so from 3.2 on, and in a text that declares no version', () => {
    for (const version of [v(3, 2), v(3, 3), v(4, 0)]) {
      expect(openApiBodyRule(version).sequences).toBe(true);
    }
    expect(OPENAPI_NEWEST_BODY_RULE.sequences).toBe(true);
  });
});

describe('the schemas a content type says its body by', () => {
  const WHOLE = { type: 'array' };
  const ITEM = { $ref: '#/components/schemas/Order' };

  it('are the whole body’s and each item’s in a 3.2 text, each under its own keyword', () => {
    expect(openApiBodySchemaKeywords(rule32)).toEqual(['schema', 'itemSchema']);
    expect(openApiBodySchemas(rule32, { schema: WHOLE })).toEqual({ whole: WHOLE });
    expect(openApiBodySchemas(rule32, { itemSchema: ITEM })).toEqual({ item: ITEM });
    expect(openApiBodySchemas(rule32, { schema: WHOLE, itemSchema: ITEM })).toEqual({ whole: WHOLE, item: ITEM });
  });

  it('are the whole body’s alone before 3.2: `itemSchema` is no keyword of its', () => {
    expect(openApiBodySchemaKeywords(rule31)).toEqual(['schema']);
    expect(openApiBodySchemas(rule31, { schema: WHOLE, itemSchema: ITEM })).toEqual({ whole: WHOLE });
    expect(openApiBodySchemas(rule31, { itemSchema: ITEM })).toEqual({});
  });

  it('are none for a value that is no content type', () => {
    expect(openApiBodySchemas(rule32, undefined)).toEqual({});
    expect(openApiBodySchemas(rule32, 'application/jsonl')).toEqual({});
  });
});

describe('a body that is a sequence of JSON texts', () => {
  it('is one of the content types the format names so, in a 3.2 text', () => {
    for (const type of ['application/jsonl', 'application/x-ndjson', 'application/json-seq', 'Application/JSONL']) {
      expect(openApiJsonSequence(rule32, type)).toBe(true);
    }
    expect(openApiJsonSequence(rule32, 'application/geo+json-seq')).toBe(true);
  });

  it('is no other content type', () => {
    for (const type of ['application/json', 'text/event-stream', 'multipart/mixed', 'application/octet-stream']) {
      expect(openApiJsonSequence(rule32, type)).toBe(false);
    }
  });

  it('is none before 3.2', () => {
    expect(openApiJsonSequence(rule31, 'application/jsonl')).toBe(false);
  });

  it('is the text of its data: a list one item a line, a text as it is', () => {
    expect(openApiJsonSequenceText('application/jsonl', ORDERS)).toBe(LINES);
    expect(openApiJsonSequenceText('application/x-ndjson', ORDERS)).toBe(LINES);
    expect(openApiJsonSequenceText('application/jsonl', 'as written\n')).toBe('as written\n');
    expect(openApiJsonSequenceText('application/jsonl', [])).toBe('');
  });

  it('leads each record of a sequence of records with a record separator', () => {
    expect(openApiJsonSequenceText('application/json-seq', [{ id: 'o-1' }, 2])).toBe('\u001e{"id":"o-1"}\n\u001e2\n');
  });

  it('has no text for data that is neither, and for a content type that is no such sequence', () => {
    expect(openApiJsonSequenceText('application/jsonl', { id: 'o-1' })).toBeUndefined();
    expect(openApiJsonSequenceText('application/jsonl', undefined)).toBeUndefined();
    expect(openApiJsonSequenceText('application/json', ORDERS)).toBeUndefined();
  });
});

describe('the text an example gives a sequence of JSON texts', () => {
  it('is what it says as sent, before its data', () => {
    expect(openApiJsonSequenceExample('application/jsonl', { sent: 'sent\n' })).toBe('sent\n');
    expect(
      openApiJsonSequenceExample('application/jsonl', {
        data: { keyword: 'dataValue', value: ORDERS },
        sent: 'sent\n',
      }),
    ).toBe('sent\n');
  });

  it('is the text of its data where it says none as sent', () => {
    expect(openApiJsonSequenceExample('application/jsonl', { data: { keyword: 'dataValue', value: ORDERS } })).toBe(
      LINES,
    );
  });

  it('is none where it says neither, and where its data is no list and no text', () => {
    expect(openApiJsonSequenceExample('application/jsonl', {})).toBeUndefined();
    expect(
      openApiJsonSequenceExample('application/jsonl', { data: { keyword: 'value', value: { id: 'o-1' } } }),
    ).toBeUndefined();
  });
});
