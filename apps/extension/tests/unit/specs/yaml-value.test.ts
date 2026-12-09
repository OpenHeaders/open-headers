/**
 * A plain value of a YAML text written anew — which values a page can
 * write by itself, and the stretch one is written over.
 *
 * Pins the contract: a value is the string, the number or the true or
 * false the text writes on one line at a place, found by the names and
 * a sequence's indices down to it; its stretch is its own text with its
 * quotes, and neither a comment after it nor an anchor before it.
 * Nothing, a block text, a value over lines, a mapping, an alias and
 * anything in a flow collection are no value. The plan writes the
 * stretch alone and keeps the kind the text writes: a string quoted
 * only where the text needs it, a number and true or false plain, and
 * none for a text of another kind there, no text, a text of two lines
 * and the text the value says. A text says a value of a kind: itself as
 * a string, and as a number or a true or false what the syntax reads
 * all of it as, or nothing.
 */

import { parseSpecDocument } from '@openheaders/ui/workbench/components/specs/spec-doc-path';
import { parseYamlRoot } from '@openheaders/ui/workbench/components/specs/yaml-insert';
import {
  planYamlValue,
  yamlPlain,
  yamlSaid,
  yamlValueAt,
  yamlValueKind,
} from '@openheaders/ui/workbench/components/specs/yaml-value';
import { describe, expect, it } from 'vitest';

function rootOf(content: string) {
  const root = parseYamlRoot(content);
  if (root === null) throw new Error('the text does not parse');
  return root;
}

/** The stretch a value is written in, as the text has it; null where the text writes no value there. */
function stretch(content: string, ...path: string[]): string | null {
  const value = yamlValueAt(rootOf(content), content, path);
  return value === null ? null : content.slice(value.start, value.end);
}

const said = (content: string, ...path: string[]): string | null =>
  yamlValueAt(rootOf(content), content, path)?.text ?? null;

const kind = (content: string, ...path: string[]): string | null =>
  yamlValueAt(rootOf(content), content, path)?.kind ?? null;

function written(content: string, path: string[], text: string): string | null {
  const plan = planYamlValue(rootOf(content), content, path, text);
  return plan === null ? null : content.slice(0, plan.offset) + plan.text + content.slice(plan.end);
}

function parsed(content: string) {
  const doc = parseSpecDocument(content);
  if (doc === null) throw new Error('the text written does not parse');
  return doc;
}

/** What the text says at a place once it is parsed anew. */
const read = (content: string, ...path: string[]): unknown => parsed(content).getIn(path);

describe('a plain value of a YAML text', () => {
  it('is the string a key says on its line, its stretch its own text', () => {
    const text = 'a:\n  b: one two\n  c: 3\n';
    expect(stretch(text, 'a', 'b')).toBe('one two');
    expect(said(text, 'a', 'b')).toBe('one two');
  });

  it('holds its quotes in its stretch, and says what they hold', () => {
    expect(stretch("a: '5.0'\n", 'a')).toBe("'5.0'");
    expect(said("a: '5.0'\n", 'a')).toBe('5.0');
    expect(stretch('a: "say \\"hi\\""\n', 'a')).toBe('"say \\"hi\\""');
    expect(said('a: "say \\"hi\\""\n', 'a')).toBe('say "hi"');
  });

  it('leaves out a comment that ends its line, an anchor and a tag before it, and the line’s end', () => {
    expect(stretch('a: mqtts # TLS\nb: 2\n', 'a')).toBe('mqtts');
    expect(stretch("a: 'x' # c\n", 'a')).toBe("'x'");
    expect(stretch('a: &one value\nb: *one\n', 'a')).toBe('value');
    expect(stretch('a: !!str 5\n', 'a')).toBe('5');
    expect(stretch('a: one\r\nb: 2\r\n', 'a')).toBe('one');
    expect(stretch('a: one', 'a')).toBe('one');
  });

  it('is found under a sequence by its index, and on the line after its key', () => {
    const text = 'tags:\n  - name: notes\n  - name: presence\n';
    expect(stretch(text, 'tags', '1', 'name')).toBe('presence');
    expect(stretch('a:\n  one\nb: 2\n', 'a')).toBe('one');
    expect(stretch('list:\n  - first\n  - second\n', 'list', '1')).toBe('second');
  });

  it('is a number or true or false too, of its own kind, and says each as the text writes it', () => {
    const text = 'a: 60 # kept\nb: 5.0\nc: 0x1F\nd: true\ne: False\nf: &n -3\ng: one\n';
    const read = (name: string) => [kind(text, name), stretch(text, name), said(text, name)];
    expect(read('a')).toEqual(['number', '60', '60']);
    expect(read('b')).toEqual(['number', '5.0', '5.0']);
    expect(read('c')).toEqual(['number', '0x1F', '0x1F']);
    expect(read('d')).toEqual(['boolean', 'true', 'true']);
    expect(read('e')).toEqual(['boolean', 'False', 'False']);
    expect(read('f')).toEqual(['number', '-3', '-3']);
    expect(read('g')).toEqual(['string', 'one', 'one']);
    // Quoted, each is a string.
    expect([kind("a: '60'\n", 'a'), stretch("a: '60'\n", 'a')]).toEqual(['string', "'60'"]);
    expect([kind('a: "true"\n', 'a'), stretch('a: "true"\n', 'a')]).toEqual(['string', '"true"']);
  });

  it('is not nothing: no text typed could be of its kind', () => {
    expect(stretch('a:\nb: 2\n', 'a')).toBeNull();
    expect(stretch('a: ~\n', 'a')).toBeNull();
    expect(stretch('a: null\n', 'a')).toBeNull();
  });

  it('is no block text and no value that runs over lines', () => {
    expect(stretch('a: |\n  one\n  two\nb: 2\n', 'a')).toBeNull();
    expect(stretch('a: >-\n  one\n  two\nb: 2\n', 'a')).toBeNull();
    expect(stretch('a: one\n  two\nb: 2\n', 'a')).toBeNull();
    expect(stretch("a: 'one\n  two'\nb: 2\n", 'a')).toBeNull();
  });

  it('is nothing in a flow collection, however deep the flow starts', () => {
    expect(stretch('p: {a: one, b: 2}\n', 'p', 'a')).toBeNull();
    expect(stretch('p: [one, two]\n', 'p', '0')).toBeNull();
    expect(stretch('p: {q: {a: one}}\n', 'p', 'q', 'a')).toBeNull();
    expect(stretch('{"p": {"a": "one"}}\n', 'p', 'a')).toBeNull();
  });

  it('is no mapping, no list, no alias, and nothing where the names lead nowhere', () => {
    const text = 'a:\n  b: one\nl:\n  - x\nv: &one value\nw: *one\n';
    expect(stretch(text, 'a')).toBeNull();
    expect(stretch(text, 'l')).toBeNull();
    expect(stretch(text, 'w')).toBeNull();
    expect(stretch(text, 'z')).toBeNull();
    expect(stretch(text, 'a', 'z')).toBeNull();
    expect(stretch(text, 'a', 'b', 'c')).toBeNull();
    expect(stretch(text, 'l', '4')).toBeNull();
    expect(stretch(text, 'l', 'x')).toBeNull();
    expect(stretch(text)).toBeNull();
  });
});

describe('a plain value written anew', () => {
  const TEXT = 'a:\n  b: one two # kept\n  c: 3\nd: last\n';

  it('writes the value’s stretch alone: its key, a comment after it and every other line stay', () => {
    expect(written(TEXT, ['a', 'b'], 'three')).toBe('a:\n  b: three # kept\n  c: 3\nd: last\n');
    expect(written(TEXT, ['d'], 'final')).toBe('a:\n  b: one two # kept\n  c: 3\nd: final\n');
    expect(written('a: one', ['a'], 'two')).toBe('a: two');
    expect(written('a: one\r\nb: 2\r\n', ['a'], 'two')).toBe('a: two\r\nb: 2\r\n');
  });

  it('quotes a text only where the text needs it, so it is read back as the string typed', () => {
    const typed = [
      'plain text',
      '5.0',
      '60',
      'true',
      'null',
      '~',
      'a: b',
      'x # y',
      '# x',
      '- item',
      '{x}',
      '[x]',
      '*x',
      '&x',
      '!x',
      "it's",
      'say "hi"',
      "'q'",
      '@x',
      'x:',
      '|',
      '>',
      '?',
      '1e3',
      'yes',
      'a,b',
      'https://openheaders.io/docs#x',
      '$message.header#/replyTo',
    ];
    for (const text of typed) {
      const next = written(TEXT, ['a', 'b'], text);
      if (next === null) throw new Error(`no plan for ${text}`);
      expect(read(next, 'a', 'b'), text).toBe(text);
      expect(next.endsWith(' # kept\n  c: 3\nd: last\n'), text).toBe(true);
      expect(read(next, 'a', 'c')).toBe(3);
    }
    expect(written(TEXT, ['a', 'b'], 'plain text')).toContain('b: plain text #');
    expect(written(TEXT, ['a', 'b'], '5.0')).toContain("b: '5.0' #");
    expect(written(TEXT, ['a', 'b'], 'a: b')).toContain("b: 'a: b' #");
    expect(written(TEXT, ['a', 'b'], "it's")).toContain("b: it's #");
  });

  it('writes over a quoted value whole, and drops quotes the next text does not need', () => {
    expect(written("a: '5.0'\n", ['a'], '5.1')).toBe("a: '5.1'\n");
    expect(written("a: '5.0'\n", ['a'], 'five')).toBe('a: five\n');
    expect(written('a: "x"\n', ['a'], 'y z')).toBe('a: y z\n');
  });

  it('leaves the spaces around a typed text out', () => {
    expect(written(TEXT, ['d'], '  final  ')).toBe(TEXT.replace('d: last', 'd: final'));
  });

  it('keeps an anchor before the value, so what stands for it says the new text too', () => {
    const next = written('a: &one value\nb: *one\n', ['a'], 'other') ?? '';
    expect(next).toBe('a: &one other\nb: *one\n');
    expect(parsed(next).toJS()).toEqual({ a: 'other', b: 'other' });
  });

  it('has no plan for no text, a text of two lines, or the text the value says', () => {
    expect(written(TEXT, ['d'], '   ')).toBeNull();
    expect(written(TEXT, ['d'], '')).toBeNull();
    expect(written(TEXT, ['d'], 'a\nb')).toBeNull();
    expect(written(TEXT, ['d'], 'last')).toBeNull();
    expect(written(TEXT, ['d'], ' last ')).toBeNull();
    expect(written("a: '5.0'\n", ['a'], '5.0')).toBeNull();
  });

  it('has no plan where the text writes no plain value', () => {
    expect(written(TEXT, ['a'], 'x')).toBeNull();
    expect(written(TEXT, ['z'], 'x')).toBeNull();
    expect(written('p: {a: one}\n', ['p', 'a'], 'two')).toBeNull();
    expect(written('a: |\n  one\n', ['a'], 'two')).toBeNull();
  });
});

describe('a number or a true or false written anew', () => {
  const TEXT = 'a:\n  count: 60 # kept\n  on: true\n  ratio: 5.0\nd: last\n';

  it('writes a number plain over a number’s stretch alone, and it is read back as a number', () => {
    const typed: Array<[string, number]> = [
      ['61', 61],
      ['-3', -3],
      ['1.5', 1.5],
      ['1e3', 1000],
      ['0x1F', 31],
      ['.5', 0.5],
    ];
    for (const [text, value] of typed) {
      const next = written(TEXT, ['a', 'count'], text);
      expect(next, text).toBe(TEXT.replace('count: 60 #', `count: ${text} #`));
      expect(read(next ?? '', 'a', 'count'), text).toBe(value);
    }
    expect(written(TEXT, ['a', 'ratio'], ' 5.5 ')).toBe(TEXT.replace('ratio: 5.0', 'ratio: 5.5'));
  });

  it('writes true or false plain over one, and it is read back as one', () => {
    const next = written(TEXT, ['a', 'on'], 'false');
    expect(next).toBe(TEXT.replace('on: true', 'on: false'));
    expect(read(next ?? '', 'a', 'on')).toBe(false);
    expect(read(written('a: False\n', ['a'], 'true') ?? '', 'a')).toBe(true);
  });

  it('has no plan for a text of another kind: the value stays a number, or true or false', () => {
    for (const text of ['sixty', '6 1', '1.0.0', '6 # six', 'true', "'61'", '- 61', '{a: 1}', '~', '1_000']) {
      expect(written(TEXT, ['a', 'count'], text), text).toBeNull();
    }
    for (const text of ['yes', 'on', '1', 'true # so', '"true"', 'truthy']) {
      expect(written(TEXT, ['a', 'on'], text), text).toBeNull();
    }
  });

  it('has no plan for the text the value says as it is written', () => {
    expect(written(TEXT, ['a', 'count'], '60')).toBeNull();
    expect(written(TEXT, ['a', 'ratio'], '5.0')).toBeNull();
    expect(written(TEXT, ['a', 'on'], 'true')).toBeNull();
    // Another way to write the same number is another text.
    expect(written(TEXT, ['a', 'ratio'], '5')).toBe(TEXT.replace('ratio: 5.0', 'ratio: 5'));
  });

  it('leaves a string a string, whatever is typed over it', () => {
    const next = written(TEXT, ['d'], '61');
    expect(next).toBe(TEXT.replace('d: last', "d: '61'"));
    expect(read(next ?? '', 'd')).toBe('61');
  });
});

describe('a text as a number or as true or false, written plain', () => {
  it('is the text itself where all of it reads as one of the kind', () => {
    for (const text of ['5', '5.0', '-3', '+3', '1e3', '.5', '0x1F', '0o14', '01']) {
      expect(yamlPlain(text, 'number'), text).toBe(text);
    }
    for (const text of ['true', 'false', 'True', 'FALSE']) expect(yamlPlain(text, 'boolean'), text).toBe(text);
  });

  it('is none where the text reads as anything else: a string, a comment after a value, a collection, nothing', () => {
    for (const text of ['', 'five', '5 6', '5 # c', '1.0.0', '1_000', '- 5', '5: 6', '[5]', '"5"', 'true', '~']) {
      expect(yamlPlain(text, 'number'), text).toBeNull();
    }
    for (const text of ['', 'yes', 'on', '1', 'true # c', "'true'", 'null']) {
      expect(yamlPlain(text, 'boolean'), text).toBeNull();
    }
  });
});

describe('what a text says as a value of a kind', () => {
  it('is the text itself as a string, whatever the syntax would read it as', () => {
    for (const text of ['one', '5', 'true', '~', '', 'a: b']) expect(yamlSaid(text, 'string'), text).toBe(text);
  });

  it('is the number the syntax reads all of it as, however the text writes it', () => {
    const cases: Array<[string, number]> = [
      ['5', 5],
      ['5.0', 5],
      ['0x1F', 31],
      ['1e3', 1000],
      ['-0', -0],
      ['.inf', Number.POSITIVE_INFINITY],
      ['.nan', Number.NaN],
    ];
    for (const [text, value] of cases) expect(Object.is(yamlSaid(text, 'number'), value), text).toBe(true);
  });

  it('is true or false where the syntax reads all of it as one', () => {
    expect(yamlSaid('true', 'boolean')).toBe(true);
    expect(yamlSaid('False', 'boolean')).toBe(false);
  });

  it('is nothing for a text that is no value of the kind: another kind’s, a comment after a value, no text', () => {
    for (const text of ['five', 'true', "'5'", '5 # c', '- 5', '']) {
      expect(yamlSaid(text, 'number'), text).toBeUndefined();
    }
    for (const text of ['yes', '1', 'true # c', '"true"', '']) expect(yamlSaid(text, 'boolean'), text).toBeUndefined();
  });
});

describe('what a value the text reads is', () => {
  it('is a string, a number or a true or false, and nothing a text could be typed for otherwise', () => {
    expect(yamlValueKind('one')).toBe('string');
    expect(yamlValueKind('')).toBe('string');
    expect(yamlValueKind(5)).toBe('number');
    expect(yamlValueKind(false)).toBe('boolean');
    for (const value of [null, undefined, ['one'], { a: 1 }]) expect(yamlValueKind(value)).toBeNull();
  });
});
