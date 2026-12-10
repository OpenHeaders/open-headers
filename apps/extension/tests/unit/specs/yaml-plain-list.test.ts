/**
 * A list of plain values of a YAML text — found by where it is written,
 * however the text writes it, with a value it holds from now on, or
 * holds no longer.
 *
 * Pins the contract: the list is one written as lines or in flow style
 * on one line, a mapping with no such key yet and a key with nothing
 * after it are a list of no item; none where an item is no plain value,
 * and none where its key shares the line of a sequence's `- `. A word
 * is written as the list's last item in the style the list stands in,
 * and as lines with the key where the text writes no list yet — under
 * an item of a sequence too; it is quoted only where the text needs it
 * and is what ends up selected. A word taken out is the first item that
 * says it, the list's key going with the last; the caret is left in the
 * entry the list is written under. A list whose every item is of one
 * kind says what its items say, a word its own text and a number or a
 * true or false as the text writes it; a value given with such a kind
 * is found by what the syntax reads its text as, and written plain.
 *
 * A list its caller says stays is one on a sequence's `- ` too. It
 * takes a word as any list does; its last word goes by itself and the
 * key is left saying an empty list where it stood, in either style; the
 * caret is left on the list's own key.
 */

import { parseYamlRoot } from '@openheaders/ui/workbench/components/specs/yaml-insert';
import {
  planYamlPlainItem,
  yamlPlainItemsAt,
  yamlPlainListAt,
} from '@openheaders/ui/workbench/components/specs/yaml-plain-list';
import { describe, expect, it } from 'vitest';

const AS_LINES = '    names:\n      - one\n      - two\n';
const LINES = [
  'a:',
  '  b:',
  '    kind: x',
  '    names:',
  '      - one',
  '      - two',
  '    after: y',
  '  c:',
  '    kind: z',
  '',
].join('\n');
const FLOW = LINES.replace(AS_LINES, '    names: [one, two]\n');
const PATH = ['a', 'b', 'names'];

function rootOf(content: string) {
  const root = parseYamlRoot(content);
  if (root === null) throw new Error('the text does not parse');
  return root;
}

const styleAt = (content: string, ...path: string[]) => yamlPlainListAt(rootOf(content), content, path)?.style ?? null;

const plan = (content: string, word: string, held: boolean, path = PATH) =>
  planYamlPlainItem(rootOf(content), content, path, word, held);

/** The text with the word written into the list. */
function added(content: string, word: string, path = PATH): string | null {
  const asked = plan(content, word, true, path);
  if (asked === null) return null;
  if (asked.kind !== 'add') throw new Error('a word to hold was planned as a stretch to take');
  return content.slice(0, asked.plan.offset) + asked.plan.text + content.slice(asked.plan.offset);
}

/** The text with the word taken out of the list. */
function taken(content: string, word: string, path = PATH): string | null {
  const asked = plan(content, word, false, path);
  if (asked === null) return null;
  if (asked.kind !== 'take') throw new Error('a word to take out was planned as a text to write');
  return content.slice(0, asked.plan.offset) + asked.plan.text + content.slice(asked.plan.end);
}

/** The text with its list written another way: both lines of the list as lines, or the flow list's own line. */
const linesAs = (written: string) => LINES.replace(AS_LINES, written);

describe('a list of plain values of a YAML text, found by where it is written', () => {
  it('is one written as lines, and one written in flow style on one line', () => {
    expect(styleAt(LINES, ...PATH)).toBe('lines');
    expect(styleAt(FLOW, ...PATH)).toBe('flow');
    expect(styleAt(linesAs('    names: []\n'), ...PATH)).toBe('flow');
  });

  it('is a list of no item, to be written as lines, for a mapping with no such key yet and a key with nothing after it', () => {
    expect(styleAt(LINES, 'a', 'c', 'names')).toBe('lines');
    expect(styleAt(linesAs('    names:\n'), ...PATH)).toBe('lines');
  });

  it('is none where an item is no plain value', () => {
    expect(styleAt(linesAs("    names:\n      - $ref: '#/one'\n"), ...PATH)).toBeNull();
    expect(styleAt(linesAs('    names:\n      - one\n      - [two]\n'), ...PATH)).toBeNull();
    expect(styleAt(linesAs('    names: [one, { x: 1 }]\n'), ...PATH)).toBeNull();
    const aliased = LINES.replace('kind: x', 'kind: &k x').replace('      - two\n', '      - *k\n');
    expect(rootOf(aliased)).not.toBeNull();
    expect(styleAt(aliased, ...PATH)).toBeNull();
  });

  it('is none where its key shares the line of a sequence’s `- `, and one where the key has a line of its own', () => {
    const at = ['a', 'all', '0', 'names'];
    expect(styleAt('a:\n  all:\n    - names: [one]\n      kind: x\n', ...at)).toBeNull();
    expect(styleAt('a:\n  all:\n    - names:\n        - one\n      kind: x\n', ...at)).toBeNull();
    expect(styleAt('a:\n  all:\n    - kind: x\n      names: [one]\n', ...at)).toBe('flow');
    expect(styleAt('a:\n  all:\n    - kind: x\n      names:\n        - one\n', ...at)).toBe('lines');
    // A mapping a sequence lists that holds no such key yet takes one on a line of its own.
    expect(styleAt('a:\n  all:\n    - kind: x\n', ...at)).toBe('lines');
  });

  it('is none in flow style over lines, for a value that is no list, and for a key written as nothing in so many words', () => {
    for (const written of ['[\n      one,\n      two\n    ]', 'one', 'true', '{ x: 1 }', '~', 'null']) {
      expect(styleAt(linesAs(`    names: ${written}\n`), ...PATH), written).toBeNull();
    }
  });

  it('is none where its mapping is in flow style, is no mapping, or is not there', () => {
    expect(styleAt('a:\n  b: { kind: x }\n', ...PATH)).toBeNull();
    expect(styleAt('a:\n  b: { names: [one] }\n', ...PATH)).toBeNull();
    expect(styleAt('a:\n  b: x\n', ...PATH)).toBeNull();
    expect(styleAt(LINES, 'a', 'nowhere', 'names')).toBeNull();
  });
});

describe('a word a list of plain values holds from now on', () => {
  it('is the last item of a list written as lines, with the prefix its last item has', () => {
    expect(added(LINES, 'new')).toBe(LINES.replace('      - two\n', '      - two\n      - new\n'));
    const flush = linesAs('    names:\n    - one\n');
    expect(added(flush, 'new')).toBe(linesAs('    names:\n    - one\n    - new\n'));
  });

  it('is the last item of a list written in flow style, on the list’s own line', () => {
    expect(added(FLOW, 'new')).toBe(FLOW.replace('[one, two]', '[one, two, new]'));
    expect(added(linesAs('    names: []\n'), 'new')).toBe(linesAs('    names: [new]\n'));
  });

  it('is written as lines with the list’s key, as its mapping’s last lines, where the text writes no list yet', () => {
    expect(added(LINES, 'new', ['a', 'c', 'names'])).toBe(`${LINES}    names:\n      - new\n`);
    expect(added(linesAs('    names:\n'), 'new')).toBe(linesAs('    names:\n      - new\n'));
  });

  it('is written under an item of a sequence: into its list, and with the key where the item holds none', () => {
    const at = ['a', 'all', '1', 'names'];
    const under = (item: string) => `a:\n  all:\n    - kind: w\n${item}  after: z\n`;
    expect(added(under('    - kind: x\n      names: [one]\n'), 'new', at)).toBe(
      under('    - kind: x\n      names: [one, new]\n'),
    );
    expect(added(under('    - kind: x\n      names:\n        - one\n'), 'new', at)).toBe(
      under('    - kind: x\n      names:\n        - one\n        - new\n'),
    );
    // No list yet: the key stands under the keys beside it, not on a `- ` of its own.
    expect(added(under('    - kind: x\n      props:\n        k: 1\n'), 'new', at)).toBe(
      under('    - kind: x\n      props:\n        k: 1\n      names:\n        - new\n'),
    );
    expect(added(under('    - kind: x\n'), 'new', at)).toBe(under('    - kind: x\n      names:\n        - new\n'));
    // The item must be a mapping, and the one the index names.
    expect(added(under('    - x\n'), 'new', at)).toBeNull();
    expect(added(under('    - kind: x\n'), 'new', ['a', 'all', '2', 'names'])).toBeNull();
  });

  it('is what ends up selected, in either style', () => {
    for (const content of [LINES, FLOW, linesAs('    names:\n'), LINES.replace(AS_LINES, '')]) {
      const asked = plan(content, 'new', true);
      if (asked?.kind !== 'add') throw new Error('no plan to hold the word');
      const next = added(content, 'new') ?? '';
      expect(next.slice(asked.plan.selectionStart, asked.plan.selectionEnd)).toBe('new');
    }
  });

  it('is quoted only where the text needs it, so a word the syntax would read as another kind stays a word', () => {
    expect(added(LINES, 'true')).toBe(LINES.replace('      - two\n', "      - two\n      - 'true'\n"));
    expect(added(FLOW, '1')).toBe(FLOW.replace('[one, two]', "[one, two, '1']"));
    expect(added(LINES, 'a: b')).toBe(LINES.replace('      - two\n', "      - two\n      - 'a: b'\n"));
    // A comma ends no word on a line of its own, and would end one in flow style.
    expect(added(LINES, 'a,b')).toBe(LINES.replace('      - two\n', '      - two\n      - a,b\n'));
    expect(added(FLOW, 'a,b')).toBe(FLOW.replace('[one, two]', '[one, two, "a,b"]'));
  });

  it('has no plan for a word the list holds already, nor for a place that holds no such list', () => {
    expect(plan(LINES, 'one', true)).toBeNull();
    expect(plan(FLOW, 'two', true)).toBeNull();
    expect(plan(linesAs('    names: one\n'), 'new', true)).toBeNull();
    expect(plan(LINES, 'new', true, ['a', 'nowhere', 'names'])).toBeNull();
  });
});

describe('a word a list of plain values holds no longer', () => {
  it('is its item’s own line in a list written as lines, and its stretch with its comma in one in flow style', () => {
    expect(taken(LINES, 'one')).toBe(LINES.replace('      - one\n', ''));
    expect(taken(LINES, 'two')).toBe(LINES.replace('      - two\n', ''));
    expect(taken(FLOW, 'one')).toBe(FLOW.replace('[one, two]', '[two]'));
    expect(taken(FLOW, 'two')).toBe(FLOW.replace('[one, two]', '[one]'));
  });

  it('takes the list’s key with its last item, in either style', () => {
    const gone = LINES.replace(AS_LINES, '');
    expect(taken(linesAs('    names:\n      - one\n'), 'one')).toBe(gone);
    expect(taken(linesAs('    names: [one]\n'), 'one')).toBe(gone);
    expect(taken(linesAs('    names: [one] # why\n'), 'one')).toBe(gone);
  });

  it('writes the mapping as an empty one where the list was all it said', () => {
    expect(taken('a:\n  b:\n    names: [one]\n  c:\n    kind: z\n', 'one')).toBe('a:\n  b: {}\n  c:\n    kind: z\n');
    expect(taken('a:\n  b:\n    names:\n      - one\n  c:\n    kind: z\n', 'one')).toBe(
      'a:\n  b: {}\n  c:\n    kind: z\n',
    );
  });

  it('is the first item that says the word, and never one that only reads like it', () => {
    expect(taken(linesAs('    names: [one, two, one]\n'), 'one')).toBe(linesAs('    names: [two, one]\n'));
    expect(taken(linesAs('    names:\n      - one\n      - two\n      - one\n'), 'one')).toBe(
      linesAs('    names:\n      - two\n      - one\n'),
    );
    // The number is no word: the item that says the word `1` is the quoted one.
    expect(taken(linesAs("    names: [1, '1']\n"), '1')).toBe(linesAs('    names: [1]\n'));
    expect(plan(linesAs('    names: [1, true]\n'), '1', false)).toBeNull();
    expect(plan(linesAs('    names: [1, true]\n'), 'true', false)).toBeNull();
  });

  it('takes a word back out as it was written in: the text is the one before', () => {
    const under = 'a:\n  all:\n    - kind: w\n    - kind: x\n      props:\n        k: 1\n  after: z\n';
    const cases: Array<[content: string, path: string[]]> = [
      [LINES, PATH],
      [FLOW, PATH],
      [LINES, ['a', 'c', 'names']],
      [LINES.replace(AS_LINES, ''), PATH],
      [under, ['a', 'all', '1', 'names']],
    ];
    for (const [content, path] of cases) {
      const next = added(content, 'new', path);
      if (next === null) throw new Error(`no plan to hold the word at ${path.join('/')}`);
      expect(taken(next, 'new', path), path.join('/')).toBe(content);
    }
  });

  it('says where the caret stands after: where the item stood on a line that stays, else on the nearest entry above', () => {
    const caretOf = (content: string, word: string, path = PATH) => {
      const asked = plan(content, word, false, path);
      if (asked?.kind !== 'take') throw new Error(`no plan to take ${word} out`);
      return asked.caret;
    };
    // In flow style the list's line stays: the caret is where the item stood, a place of both texts.
    expect(caretOf(FLOW, 'one')).toBe(FLOW.indexOf('one, two'));
    expect(caretOf(FLOW, 'two')).toBe(FLOW.indexOf(', two'));
    // Lines taken out leave it on the key of the entry the list is written under.
    expect(caretOf(LINES, 'one')).toBe(LINES.indexOf('b:'));
    expect(caretOf(linesAs('    names: [one]\n'), 'one')).toBe(LINES.indexOf('b:'));
    // Under an item of a sequence that entry is the one whose sequence it is.
    const under = 'a:\n  all:\n    - kind: x\n      names:\n        - one\n';
    expect(caretOf(under, 'one', ['a', 'all', '0', 'names'])).toBe(under.indexOf('all:'));
    expect(caretOf('names:\n  - one\nkind: y\n', 'one', ['names'])).toBe(0);
  });

  it('has no plan for a word the list does not hold, nor for a place that holds no such list', () => {
    expect(plan(LINES, 'new', false)).toBeNull();
    expect(plan(FLOW, 'new', false)).toBeNull();
    expect(plan(LINES, 'one', false, ['a', 'c', 'names'])).toBeNull();
    expect(plan(linesAs('    names: one\n'), 'one', false)).toBeNull();
  });
});

describe('what the items of a list of plain values say, where they are all of one kind', () => {
  const itemsAt = (content: string, path = PATH) => yamlPlainItemsAt(rootOf(content), content, path);
  const written = (value: string) => itemsAt(linesAs(`    names: ${value}\n`));

  it('is each word’s own text, in the list’s order, in either style', () => {
    expect(itemsAt(LINES)).toEqual({ kind: 'string', said: ['one', 'two'] });
    expect(itemsAt(FLOW)).toEqual({ kind: 'string', said: ['one', 'two'] });
    // A quoted word says what its quotes hold: one that reads like a number, one with a comma, one of no text.
    expect(written(`['1883', "a,b", '']`)).toEqual({ kind: 'string', said: ['1883', 'a,b', ''] });
  });

  it('is each number, and each true or false, as the text writes it', () => {
    expect(written('[1, 5.0, 0x1F]')).toEqual({ kind: 'number', said: ['1', '5.0', '0x1F'] });
    expect(itemsAt(linesAs('    names:\n      - 60 # a minute\n      - 1e3\n'))).toEqual({
      kind: 'number',
      said: ['60', '1e3'],
    });
    expect(written('[true, False]')).toEqual({ kind: 'boolean', said: ['true', 'False'] });
  });

  it('is none for a list of no item', () => {
    expect(written('[]')).toBeNull();
    expect(itemsAt(linesAs('    names:\n'))).toBeNull();
    expect(itemsAt(LINES, ['a', 'c', 'names'])).toBeNull();
  });

  it('is none for items of more than one kind, and for one that is nothing', () => {
    for (const value of ['[1, one]', '[one, 1]', '[1, true]', "['1', 1]", '[one, ~]', '[null, one]', '[~]']) {
      expect(written(value), value).toBeNull();
    }
    expect(itemsAt(linesAs('    names:\n      - one\n      -\n'))).toBeNull();
  });

  it('is none where a page can change no list', () => {
    expect(written('[one, { x: 1 }]')).toBeNull();
    expect(written('one')).toBeNull();
    expect(itemsAt('a:\n  all:\n    - names: [one]\n      kind: x\n', ['a', 'all', '0', 'names'])).toBeNull();
  });
});

describe('a value of a kind a list of plain values holds from now on, or no longer', () => {
  const NUMBERS = linesAs('    names:\n      - 1\n      - 5.0\n');
  const FLOW_NUMBERS = linesAs('    names: [1, 5.0]\n');
  const of = (content: string, text: string, held: boolean, kind: 'number' | 'boolean') =>
    planYamlPlainItem(rootOf(content), content, PATH, text, held, kind);

  function changed(content: string, text: string, held: boolean, kind: 'number' | 'boolean' = 'number') {
    const asked = of(content, text, held, kind);
    if (asked === null) return null;
    const end = asked.kind === 'take' ? asked.plan.end : asked.plan.offset;
    return content.slice(0, asked.plan.offset) + asked.plan.text + content.slice(end);
  }

  it('is written plain as the list’s last item, in the style the list stands in, and read back as its kind', () => {
    expect(changed(NUMBERS, '7', true)).toBe(NUMBERS.replace('      - 5.0\n', '      - 5.0\n      - 7\n'));
    expect(changed(FLOW_NUMBERS, '0x1F', true)).toBe(linesAs('    names: [1, 5.0, 0x1F]\n'));
    const flags = linesAs('    names: [true]\n');
    expect(changed(flags, 'false', true, 'boolean')).toBe(linesAs('    names: [true, false]\n'));
    // The same text given as a word is quoted, so it stays a word.
    expect(added(NUMBERS, '7')).toBe(NUMBERS.replace('      - 5.0\n', "      - 5.0\n      - '7'\n"));
  });

  it('is what ends up selected', () => {
    for (const content of [NUMBERS, FLOW_NUMBERS]) {
      const asked = of(content, '7', true, 'number');
      if (asked?.kind !== 'add') throw new Error('no plan to hold the number');
      const next = changed(content, '7', true) ?? '';
      expect(next.slice(asked.plan.selectionStart, asked.plan.selectionEnd)).toBe('7');
    }
  });

  it('has no plan for a text that is no value of the kind', () => {
    expect(of(NUMBERS, 'seven', true, 'number')).toBeNull();
    expect(of(NUMBERS, 'true', true, 'number')).toBeNull();
    expect(of(NUMBERS, '7 # seven', true, 'number')).toBeNull();
    expect(of(NUMBERS, '1', true, 'boolean')).toBeNull();
    expect(of(NUMBERS, 'one', false, 'number')).toBeNull();
  });

  it('has no plan for a value the list holds already, however the text writes it', () => {
    expect(of(NUMBERS, '1', true, 'number')).toBeNull();
    expect(of(NUMBERS, '5', true, 'number')).toBeNull();
    expect(of(FLOW_NUMBERS, '5.00', true, 'number')).toBeNull();
    expect(of(linesAs('    names: [true]\n'), 'True', true, 'boolean')).toBeNull();
  });

  it('is taken out as the first item that says it, however the text writes it, and never a word that reads like it', () => {
    expect(changed(NUMBERS, '5', false)).toBe(NUMBERS.replace('      - 5.0\n', ''));
    expect(changed(FLOW_NUMBERS, '1.0', false)).toBe(linesAs('    names: [5.0]\n'));
    expect(changed(linesAs("    names: ['5', 5]\n"), '5', false)).toBe(linesAs("    names: ['5']\n"));
    expect(changed(linesAs('    names: [true, false]\n'), 'true', false, 'boolean')).toBe(
      linesAs('    names: [false]\n'),
    );
    // A number the list does not hold, and a word that only reads like the number given.
    expect(of(NUMBERS, '7', false, 'number')).toBeNull();
    expect(of(linesAs("    names: ['5']\n"), '5', false, 'number')).toBeNull();
  });

  it('takes the list’s key with its last item', () => {
    expect(changed(linesAs('    names:\n      - 5\n'), '5', false)).toBe(LINES.replace(AS_LINES, ''));
    expect(changed(linesAs('    names: [5]\n'), '5', false)).toBe(LINES.replace(AS_LINES, ''));
  });

  it('finds every item by what the list says it says', () => {
    const content = linesAs('    names: [-0, .5, 1e3, 0x1F, .inf, .nan]\n');
    const items = yamlPlainItemsAt(rootOf(content), content, PATH);
    expect(items?.said).toEqual(['-0', '.5', '1e3', '0x1F', '.inf', '.nan']);
    for (const said of items?.said ?? []) expect(of(content, said, false, 'number'), said).not.toBeNull();
  });
});

describe('a list of plain values its caller says stays', () => {
  const AT = ['a', 'all', '0', 'names'];
  const MARKED_FLOW = 'a:\n  all:\n    - names: [one, two]\n      kind: x\n';
  const MARKED_LINES = 'a:\n  all:\n    - names:\n        - one\n        - two\n      kind: x\n';
  const staying = (content: string, word: string, held: boolean, path: string[]) =>
    planYamlPlainItem(rootOf(content), content, path, word, held, 'string', true);

  /** The text with the word written into the list, or taken out of it. */
  function written(content: string, word: string, held: boolean, path = AT): string | null {
    const asked = staying(content, word, held, path);
    if (asked === null) return null;
    const end = asked.kind === 'add' ? asked.plan.offset : asked.plan.end;
    return content.slice(0, asked.plan.offset) + asked.plan.text + content.slice(end);
  }

  it('is one where its key shares the line of a sequence’s `- `, in either style and with no item', () => {
    const styleOf = (content: string) => yamlPlainListAt(rootOf(content), content, AT, true)?.style ?? null;
    expect(styleOf(MARKED_FLOW)).toBe('flow');
    expect(styleOf(MARKED_LINES)).toBe('lines');
    expect(styleOf('a:\n  all:\n    - names: []\n')).toBe('flow');
    expect(styleOf('a:\n  all:\n    - names:\n      kind: x\n')).toBe('lines');
    // What its items say is asked the same way, and is none for a list that does not stay.
    expect(yamlPlainItemsAt(rootOf(MARKED_FLOW), MARKED_FLOW, AT, true)).toEqual({
      kind: 'string',
      said: ['one', 'two'],
    });
    expect(yamlPlainItemsAt(rootOf(MARKED_FLOW), MARKED_FLOW, AT)).toBeNull();
    // An item that is no plain value makes it none all the same, and so does a mapping that holds no such key.
    expect(styleOf('a:\n  all:\n    - names: [one, { x: 1 }]\n')).toBeNull();
    expect(styleOf('a:\n  all:\n    - kind: x\n')).toBeNull();
    expect(staying('a:\n  all:\n    - kind: x\n', 'one', true, AT)).toBeNull();
  });

  it('takes a word as any list does: into its brackets, as its last line, as its first under a key with nothing after it', () => {
    expect(written('a:\n  all:\n    - names: []\n', 'one', true)).toBe('a:\n  all:\n    - names: [one]\n');
    expect(written(MARKED_FLOW, 'three', true)).toBe(MARKED_FLOW.replace('[one, two]', '[one, two, three]'));
    expect(written(MARKED_LINES, 'three', true)).toBe(
      MARKED_LINES.replace('        - two\n', '        - two\n        - three\n'),
    );
    expect(written('a:\n  all:\n    - names:\n      kind: x\n', 'one', true)).toBe(
      'a:\n  all:\n    - names:\n        - one\n      kind: x\n',
    );
    expect(staying(MARKED_FLOW, 'one', true, AT)).toBeNull();
  });

  it('gives up a word that is not its last as any list does', () => {
    expect(written(MARKED_FLOW, 'one', false)).toBe(MARKED_FLOW.replace('[one, two]', '[two]'));
    expect(written(MARKED_LINES, 'two', false)).toBe(MARKED_LINES.replace('        - two\n', ''));
    expect(staying(MARKED_FLOW, 'three', false, AT)).toBeNull();
  });

  it('leaves its key saying an empty list when its last word goes, where the key stood', () => {
    expect(written('a:\n  all:\n    - names: [one]\n      kind: x\n', 'one', false)).toBe(
      'a:\n  all:\n    - names: []\n      kind: x\n',
    );
    expect(written('a:\n  all:\n    - names:\n        - one\n      kind: x\n', 'one', false)).toBe(
      'a:\n  all:\n    - names: []\n      kind: x\n',
    );
    // A key with a line of its own stays the same way, and no entry above goes with it.
    expect(written('a:\n  b:\n    names: [one]\n  c:\n    kind: z\n', 'one', false, PATH)).toBe(
      'a:\n  b:\n    names: []\n  c:\n    kind: z\n',
    );
    expect(written('a:\n  b:\n    names:\n      - one\n  c:\n    kind: z\n', 'one', false, PATH)).toBe(
      'a:\n  b:\n    names: []\n  c:\n    kind: z\n',
    );
    expect(staying('a:\n  all:\n    - names: []\n', 'one', false, AT)).toBeNull();
  });

  it('takes a word back out of a list of none as it was written in: the text is the one before', () => {
    const none = 'a:\n  all:\n    - names: []\n      kind: x\n';
    const next = written(none, 'new', true);
    if (next === null) throw new Error('no plan to hold the word');
    expect(written(next, 'new', false)).toBe(none);
  });

  it('says where the caret stands after: on its own key, which stays, or where the item stood on its line', () => {
    const caretOf = (content: string, word: string) => {
      const asked = staying(content, word, false, AT);
      if (asked?.kind !== 'take') throw new Error(`no plan to take ${word} out`);
      return asked.caret;
    };
    expect(caretOf(MARKED_FLOW, 'two')).toBe(MARKED_FLOW.indexOf(', two'));
    expect(caretOf(MARKED_LINES, 'one')).toBe(MARKED_LINES.indexOf('names:'));
    const last = 'a:\n  all:\n    - names: [one]\n';
    expect(caretOf(last, 'one')).toBe(last.indexOf('names:'));
    expect(caretOf('a:\n  all:\n    - names:\n        - one\n', 'one')).toBe(last.indexOf('names:'));
  });
});
