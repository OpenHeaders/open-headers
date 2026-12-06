/**
 * A plain value of a YAML text written anew — which values a page can
 * write by itself, and the stretch one is written over.
 *
 * Pins the contract: a value is the string the text writes on one line
 * at a place, plain or quoted, found by the names and a sequence's
 * indices down to it; its stretch is its own text with its quotes, and
 * neither a comment after it nor an anchor before it. A number, true or
 * false, nothing, a block text, a value over lines, a mapping, an alias
 * and anything in a flow collection are no value. The plan writes the
 * stretch alone, quoted only where the text needs it, and there is none
 * for no text, a text of two lines and the text the value says.
 */

import { parseSpecDocument } from '@openheaders/ui/workbench/components/specs/spec-doc-path';
import { parseYamlRoot } from '@openheaders/ui/workbench/components/specs/yaml-insert';
import { planYamlValue, yamlValueAt } from '@openheaders/ui/workbench/components/specs/yaml-value';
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

  it('is no number, true or false, or nothing: a typed text would change what kind of value it is', () => {
    expect(stretch('a: 60\n', 'a')).toBeNull();
    expect(stretch('a: 1.5\n', 'a')).toBeNull();
    expect(stretch('a: true\n', 'a')).toBeNull();
    expect(stretch('a:\nb: 2\n', 'a')).toBeNull();
    expect(stretch('a: ~\n', 'a')).toBeNull();
    // Quoted, each is a string.
    expect(stretch("a: '60'\n", 'a')).toBe("'60'");
    expect(stretch('a: "true"\n', 'a')).toBe('"true"');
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
    expect(written(TEXT, ['a', 'c'], '4')).toBeNull();
    expect(written(TEXT, ['a'], 'x')).toBeNull();
    expect(written(TEXT, ['z'], 'x')).toBeNull();
    expect(written('p: {a: one}\n', ['p', 'a'], 'two')).toBeNull();
    expect(written('a: |\n  one\n', ['a'], 'two')).toBeNull();
  });
});
