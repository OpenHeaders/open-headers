/**
 * A text of a YAML text written anew — which texts a page can write by
 * itself, and what is written for one.
 *
 * Pins the contract: a text is the string a key of a block mapping
 * says, however the text writes it — on its line, quoted, over lines,
 * as a literal or a folded block; a number, true or false, nothing, a
 * string of space alone, a collection, an alias and anything in a flow
 * collection are none. What is typed is read with the space around it
 * left out and is read back as typed. One line is written as one scalar
 * where no block stands; lines are written as a literal block, `|-`
 * where none stood. A block that stands keeps its mark's line, its
 * margin and the empty lines after it, and stays a block for one line;
 * a folded block given lines, and a mark with a number, are marked
 * anew. Every other line of the text stays as it is.
 */

import { parseSpecDocument } from '@openheaders/ui/workbench/components/specs/spec-doc-path';
import { parseYamlRoot } from '@openheaders/ui/workbench/components/specs/yaml-insert';
import { planYamlText, yamlTextAt } from '@openheaders/ui/workbench/components/specs/yaml-text';
import { describe, expect, it } from 'vitest';

function rootOf(content: string) {
  const root = parseYamlRoot(content);
  if (root === null) throw new Error('the text does not parse');
  return root;
}

/** The stretch a text is written in, as the text has it; null where the text writes none there. */
function stretch(content: string, ...path: string[]): string | null {
  const found = yamlTextAt(rootOf(content), content, path);
  return found === null ? null : content.slice(found.start, found.end);
}

const said = (content: string, ...path: string[]): string | null =>
  yamlTextAt(rootOf(content), content, path)?.text ?? null;

function written(content: string, path: string[], text: string): string | null {
  const plan = planYamlText(rootOf(content), content, path, text);
  return plan === null ? null : content.slice(0, plan.offset) + plan.text + content.slice(plan.end);
}

/** What the text says at a place once it is parsed anew. */
function read(content: string, ...path: string[]): unknown {
  const doc = parseSpecDocument(content);
  if (doc === null) throw new Error(`the text written does not parse:\n${content}`);
  return doc.getIn(path);
}

const LINES = 'First line.\n\n- one\n- two';

describe('a text of a YAML text', () => {
  it('is the string a key says on its line, quoted or not, its stretch its own text', () => {
    const text = "a:\n  description: Live changes # kept\n  quoted: 'it''s'\n";
    expect(stretch(text, 'a', 'description')).toBe('Live changes');
    expect(said(text, 'a', 'description')).toBe('Live changes');
    expect(stretch(text, 'a', 'quoted')).toBe("'it''s'");
    expect(said(text, 'a', 'quoted')).toBe("it's");
  });

  it('is a block under its key: its stretch runs from its mark through its last line’s break', () => {
    const text = 'a:\n  description: | # why\n    one\n    two\n\n  next: 1\n';
    expect(stretch(text, 'a', 'description')).toBe('| # why\n    one\n    two\n');
    expect(said(text, 'a', 'description')).toBe('one\ntwo');
    expect(said('a: >-\n  one\n  two\n\n  three\nb: 2\n', 'a')).toBe('one two\nthree');
  });

  it('is a string that runs over lines with no block, plain or quoted', () => {
    expect(stretch('a: one\n  two\nb: 2\n', 'a')).toBe('one\n  two');
    expect(said('a: one\n  two\nb: 2\n', 'a')).toBe('one two');
    expect(stretch('a: "one\n  two" # c\nb: 2\n', 'a')).toBe('"one\n  two"');
  });

  it('says its text with the space around it left out and a line of space alone as an empty one', () => {
    expect(said('a: |+\n  one\n\n\nb: 2\n', 'a')).toBe('one');
    expect(said('a: |2\n    code\n  two\nb: 2\n', 'a')).toBe('code\ntwo');
    expect(said('a: "one\\n   \\ntwo"\n', 'a')).toBe('one\n\ntwo');
  });

  it('is found under a sequence by its index', () => {
    const text = 'tags:\n  - name: notes\n    description: |\n      Notes\n  - name: other\n';
    expect(said(text, 'tags', '0', 'description')).toBe('Notes');
  });

  it('is no number, no true or false, nothing, and no string of space alone', () => {
    const text = "a: 5\nb: true\nc:\nd: ~\ne: ''\nf: '  '\ng: |\nh: 1\n";
    for (const name of ['a', 'b', 'c', 'd', 'e', 'f', 'g']) expect(stretch(text, name), name).toBeNull();
  });

  it('is nothing in a flow collection, no collection, no alias, and nothing where the names lead nowhere', () => {
    expect(stretch('p: {description: one}\n', 'p', 'description')).toBeNull();
    expect(stretch('{"p": {"description": "one"}}\n', 'p', 'description')).toBeNull();
    const text = 'a:\n  b: one\nl:\n  - x\nv: &one value\nw: *one\n';
    expect(stretch(text, 'a')).toBeNull();
    expect(stretch(text, 'l')).toBeNull();
    expect(stretch(text, 'w')).toBeNull();
    expect(stretch(text, 'z')).toBeNull();
    expect(stretch(text, 'a', 'b', 'c')).toBeNull();
    expect(stretch(text, 'l', '0')).toBeNull();
    expect(stretch(text)).toBeNull();
  });
});

describe('a text written anew where no block stands', () => {
  const TEXT = 'a:\n  description: Live changes # kept\n  next: 1\nd: last\n';

  it('writes one line as one scalar over the stretch alone, quoted only where the text needs it', () => {
    expect(written(TEXT, ['a', 'description'], 'Every change')).toBe(TEXT.replace('Live changes', 'Every change'));
    expect(written(TEXT, ['a', 'description'], 'a: b')).toBe(TEXT.replace('Live changes', "'a: b'"));
    expect(written(TEXT, ['a', 'description'], '  spaced  ')).toBe(TEXT.replace('Live changes', 'spaced'));
    expect(written("a: 'it''s'\n", ['a'], 'plain')).toBe('a: plain\n');
  });

  it('writes one line over a string that ran over lines, which then stands on its key’s line', () => {
    expect(written('a: one\n  two\nb: 2\n', ['a'], 'one and two')).toBe('a: one and two\nb: 2\n');
    expect(written('a: "one\n  two" # c\nb: 2\n', ['a'], 'three')).toBe('a: three # c\nb: 2\n');
  });

  it('writes lines as a literal block that strips, two spaces in from the key, and they are read back as typed', () => {
    const next = written(TEXT, ['a', 'description'], LINES);
    expect(next).toBe('a:\n  description: |- # kept\n    First line.\n\n    - one\n    - two\n  next: 1\nd: last\n');
    expect(read(next ?? '', 'a', 'description')).toBe(LINES);
    expect(read(next ?? '', 'a', 'next')).toBe(1);
  });

  it('writes a block from a key at the text’s margin, at its end, and under a sequence’s item', () => {
    expect(written(TEXT, ['d'], 'x\ny')).toBe(TEXT.replace('d: last', 'd: |-\n  x\n  y'));
    expect(written('d: last', ['d'], 'x\ny')).toBe('d: |-\n  x\n  y');
    const listed = 'tags:\n  - name: notes\n    description: Notes\n  - name: other\n';
    const next = written(listed, ['tags', '0', 'description'], 'x\ny') ?? '';
    expect(next).toBe('tags:\n  - name: notes\n    description: |-\n      x\n      y\n  - name: other\n');
    expect(read(next, 'tags', '0', 'description')).toBe('x\ny');
    expect(read(next, 'tags', '1', 'name')).toBe('other');
  });

  it('writes a block over a string that ran over lines, quoted or on the line after its key', () => {
    const quoted = written('a: "one\n  two" # c\nb: 2\n', ['a'], 'x\ny') ?? '';
    expect(quoted).toBe('a: |- # c\n  x\n  y\nb: 2\n');
    expect(read(quoted, 'a')).toBe('x\ny');
    const below = written('a:\n  one\nb: 2\n', ['a'], 'x\ny') ?? '';
    expect(read(below, 'a')).toBe('x\ny');
    expect(read(below, 'b')).toBe(2);
  });

  it('leaves the space that ended the value’s line off the mark’s line', () => {
    expect(written('a: one   \nb: 2\n', ['a'], 'x\ny')).toBe('a: |-\n  x\n  y\nb: 2\n');
  });

  it('keeps what a typed line holds: marks of the syntax, the space that ends a line, a deeper margin', () => {
    const typed = '# heading\n\n    code: x\nhard break  \n- item: {a}\n"quoted" & *more';
    const next = written(TEXT, ['a', 'description'], typed) ?? '';
    expect(read(next, 'a', 'description')).toBe(typed);
    expect(read(next, 'a', 'next')).toBe(1);
    expect(read(next, 'd')).toBe('last');
  });

  it('reads a typed line of space alone as an empty one, and the line ends of another system as its own', () => {
    expect(written(TEXT, ['d'], 'x\r\n   \r\ny')).toBe(TEXT.replace('d: last', 'd: |-\n  x\n\n  y'));
  });

  it('ends its lines as the text ends its own', () => {
    const next = written('a: one # c\r\nb: 2\r\n', ['a'], 'x\ny') ?? '';
    expect(next).toBe('a: |- # c\r\n  x\r\n  y\r\nb: 2\r\n');
    expect(read(next, 'a')).toBe('x\ny');
  });
});

describe('a text written anew where a block stands', () => {
  const TEXT = 'a:\n  description: | # why\n      one\n      two\n\n  next: 1\nd: last\n';

  it('writes its lines alone: the mark’s line, the margin of its lines and the empty line after it stay', () => {
    const next = written(TEXT, ['a', 'description'], LINES);
    expect(next).toBe(
      'a:\n  description: | # why\n      First line.\n\n      - one\n      - two\n\n  next: 1\nd: last\n',
    );
    expect(read(next ?? '', 'a', 'description')).toBe(`${LINES}\n`);
  });

  it('stays a block for one line', () => {
    expect(written(TEXT, ['a', 'description'], 'One line')).toBe(
      'a:\n  description: | # why\n      One line\n\n  next: 1\nd: last\n',
    );
  });

  it('keeps the chomping its mark says: what strips reads back as typed, what keeps holds its empty lines', () => {
    const strips = written('a: |-\n  one\nb: 2\n', ['a'], 'x\ny') ?? '';
    expect(strips).toBe('a: |-\n  x\n  y\nb: 2\n');
    expect(read(strips, 'a')).toBe('x\ny');
    const keeps = written('a: |+\n  one\n\n\nb: 2\n', ['a'], 'x\ny') ?? '';
    expect(keeps).toBe('a: |+\n  x\n  y\n\n\nb: 2\n');
    expect(read(keeps, 'a')).toBe('x\ny\n\n\n');
  });

  it('leaves a folded block folded for one line, and marks it literal for lines, its chomping kept', () => {
    const folded = 'a: >- # why\n  one\n  two\nb: 2\n';
    expect(written(folded, ['a'], 'one and two')).toBe('a: >- # why\n  one and two\nb: 2\n');
    const next = written(folded, ['a'], LINES) ?? '';
    expect(next).toBe('a: |- # why\n  First line.\n\n  - one\n  - two\nb: 2\n');
    expect(read(next, 'a')).toBe(LINES);
    expect(written('a: >\n  one\nb: 2\n', ['a'], 'x\ny')).toBe('a: |\n  x\n  y\nb: 2\n');
  });

  it('writes a mark that says its margin in a number without it, the lines two spaces in from the key', () => {
    const numbered = 'a:\n  b: |2-\n        code\n      two\n  c: 3\n';
    const next = written(numbered, ['a', 'b'], 'x\n  y') ?? '';
    expect(next).toBe('a:\n  b: |-\n    x\n      y\n  c: 3\n');
    expect(read(next, 'a', 'b')).toBe('x\n  y');
    expect(written('a: >+1\n  one\nb: 2\n', ['a'], 'x')).toBe('a: |+\n  x\nb: 2\n');
  });

  it('takes its margin from the first line that holds any text, past the empty lines above it', () => {
    expect(written('a: |\n\n\n    one\nb: 2\n', ['a'], 'x\ny')).toBe('a: |\n    x\n    y\nb: 2\n');
  });

  it('is written at the text’s end with no line break after it, and none is added', () => {
    expect(written('a: |\n  one\n  two', ['a'], 'x\ny\nz')).toBe('a: |\n  x\n  y\n  z');
  });

  it('keeps the space that ends its last line out of what follows it', () => {
    expect(written('a: |\n  one  \n\nb: 2\n', ['a'], 'x')).toBe('a: |\n  x\n\nb: 2\n');
  });

  it('ends its lines as the text ends its own', () => {
    const next = written('a: |\r\n  one\r\n  two\r\nb: 2\r\n', ['a'], 'x\ny') ?? '';
    expect(next).toBe('a: |\r\n  x\r\n  y\r\nb: 2\r\n');
    expect(read(next, 'a')).toBe('x\ny\n');
  });

  it('keeps an anchor before the block, so what stands for it says the new text too', () => {
    const next = written('a: &d |\n  one\nb: *d\n', ['a'], 'x\ny') ?? '';
    expect(next).toBe('a: &d |\n  x\n  y\nb: *d\n');
    expect(parseSpecDocument(next)?.toJS()).toEqual({ a: 'x\ny\n', b: 'x\ny\n' });
  });
});

describe('a text with no plan', () => {
  const TEXT = 'a:\n  description: |\n    one\n\n    two\n  line: Live changes\n  count: 5\n';

  it('is no text typed, and the text the place says, whatever the space around it', () => {
    expect(written(TEXT, ['a', 'line'], '')).toBeNull();
    expect(written(TEXT, ['a', 'line'], ' \n \n')).toBeNull();
    expect(written(TEXT, ['a', 'line'], ' Live changes\n')).toBeNull();
    expect(written(TEXT, ['a', 'description'], 'one\n\ntwo')).toBeNull();
    expect(written(TEXT, ['a', 'description'], '\none\n  \ntwo\n\n')).toBeNull();
  });

  it('is a place that holds no text', () => {
    expect(written(TEXT, ['a', 'count'], 'six')).toBeNull();
    expect(written(TEXT, ['a', 'none'], 'x')).toBeNull();
    expect(written(TEXT, ['a'], 'x')).toBeNull();
    expect(written('p: {description: one}\n', ['p', 'description'], 'two')).toBeNull();
  });
});
