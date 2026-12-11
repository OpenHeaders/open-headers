/**
 * A value of data given as JSON, as the lines a YAML text writes it in
 * under a key.
 *
 * Pins the contract: the lines are the entry as it reads, its key
 * first, at a 2-space relative indent — a collection a block under the
 * key, an empty one and a plain value on the key's line, a string with
 * the quotes it needs and no other, one that holds lines a block. A
 * long integer keeps every digit. A text that is no JSON is refused in
 * the JSON reader's own sentence, and one the YAML reader refuses — a
 * name said twice — in its sentence. What is written reads back as the
 * value given.
 */

import { yamlDataLines } from '@openheaders/ui/workbench/components/specs/yaml-data';
import { parseYamlRoot } from '@openheaders/ui/workbench/components/specs/yaml-insert';
import { describe, expect, it } from 'vitest';

const lines = (json: string, key = 'value'): string[] => {
  const read = yamlDataLines(key, json);
  if ('fault' in read) throw new Error(`refused: ${read.fault}`);
  return read.lines;
};

const fault = (json: string): string | null => {
  const read = yamlDataLines('value', json);
  return 'fault' in read ? read.fault : null;
};

describe('a value given as JSON, as the lines of a YAML entry', () => {
  it('opens a collection into a block under its key', () => {
    expect(lines('{"items":[{"id":"note_1","done":true}],"nextCursor":null}')).toEqual([
      'value:',
      '  items:',
      '    - id: note_1',
      '      done: true',
      '  nextCursor: null',
    ]);
    expect(lines('[1, 2]')).toEqual(['value:', '  - 1', '  - 2']);
  });

  it('writes an empty collection and a plain value on the key’s line', () => {
    expect(lines('{}')).toEqual(['value: {}']);
    expect(lines('[]')).toEqual(['value: []']);
    expect(lines('null')).toEqual(['value: null']);
    expect(lines('12')).toEqual(['value: 12']);
    expect(lines('false')).toEqual(['value: false']);
    expect(lines('"release"')).toEqual(['value: release']);
    expect(lines('{"a":{},"b":[]}')).toEqual(['value:', '  a: {}', '  b: []']);
  });

  it('quotes a string only where the text would read it otherwise', () => {
    expect(lines('{"a b":"x: y","#c":"- d","n":"12","t":"true","e":""}')).toEqual([
      'value:',
      "  a b: 'x: y'",
      "  '#c': '- d'",
      "  n: '12'",
      "  t: 'true'",
      "  e: ''",
    ]);
  });

  it('writes a string that holds lines as a block', () => {
    expect(lines('"id,title\\nnote_1,Release\\n"', 'example')).toEqual([
      'example: |',
      '  id,title',
      '  note_1,Release',
    ]);
    expect(lines('"two\\nlines"')).toEqual(['value: |-', '  two', '  lines']);
  });

  it('keeps every digit of a long integer', () => {
    expect(lines('{"id":12345678901234567890,"rate":0.5,"less":-3}')).toEqual([
      'value:',
      '  id: 12345678901234567890',
      '  rate: 0.5',
      '  less: -3',
    ]);
  });

  it('reads back as the value given', () => {
    const json = '{"items":[{"id":"note_1","tags":["a","b"],"body":"one\\ntwo","at":null}],"n":3,"ok":true}';
    expect(parseYamlRoot(lines(json).join('\n'))?.toJSON()).toEqual({ value: JSON.parse(json) });
  });
});

describe('a text that is no value a YAML text can say', () => {
  it('is refused in the JSON reader’s own sentence where it is no JSON', () => {
    const sentence = (text: string): string => {
      try {
        JSON.parse(text);
      } catch (err) {
        return err instanceof Error ? err.message : String(err);
      }
      throw new Error('the text is JSON');
    };
    for (const text of ['{s}', '', '{"a":1,}', 'yes', "{'a': 1}", '{"a": 1} {"b": 2}']) {
      expect(fault(text), JSON.stringify(text)).toBe(sentence(text));
    }
  });

  it('is refused in the YAML reader’s sentence where one mapping says a name twice', () => {
    expect(fault('{"a":1,"a":2}')).toMatch(/^Map keys must be unique/);
    expect(fault('{"a":1,"a":2}')).not.toMatch(/[\n:]$/);
  });

  it('is none of those for JSON a YAML text can say', () => {
    for (const text of ['{}', '[]', 'null', '"a"', ' { "a" : [ 1 ] } ']) expect(fault(text), text).toBeNull();
  });
});
