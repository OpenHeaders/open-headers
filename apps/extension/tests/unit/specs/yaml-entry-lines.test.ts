/**
 * An entry of a YAML text given lines to say, or taken out — the entry
 * found by where it is written.
 *
 * Pins the contract: the entry is the one at the names, and a
 * sequence's indices, from the root down to its key; a page writes it
 * by itself only under a mapping in block style and, where the mapping
 * holds the key, where the key starts its line. Lines are written over
 * the entry's own, from its key's line to its last, at the margin its
 * key stands at — or as its mapping's last lines where the mapping
 * holds no such key, the snippet's token selected. An entry taken out
 * goes with no entry above it: a mapping it was all of is written as an
 * empty one. The caret of a stretch is the key of the entry whose
 * mapping holds this one. No plan in flow style, for a key on a
 * sequence's `- `, for a key the root does not hold, for an entry to
 * take that is not there, and where an alias would be left. An entry
 * says what it says as the text writes it — the rest of its key's line,
 * then its lines against the key's margin — and written over by those
 * lines it is the text before.
 */

import type { SpecSnippet } from '@openheaders/ui/workbench/components/specs/spec-insertion';
import {
  planYamlEntryLines,
  yamlEntrySaidAt,
  yamlEntryTakesAt,
} from '@openheaders/ui/workbench/components/specs/yaml-entry-lines';
import { parseYamlRoot } from '@openheaders/ui/workbench/components/specs/yaml-insert';
import { describe, expect, it } from 'vitest';

const TEXT = [
  'a:',
  '  b:',
  '    kind: x',
  '    list:',
  '      - one: []',
  '      - two: []',
  '    last: 1',
  '  c:',
  '    only: 1',
  '  flowed: { kind: y }',
  '  listed:',
  '    - first: 1',
  '      second: 2',
  'z: 1',
  '',
].join('\n');

/** Lines as an entry reads, its key the token. */
const lines = (...written: string[]): SpecSnippet => ({
  lines: written,
  token: written[0].slice(0, written[0].indexOf(':')),
});

function planned(content: string, path: string[], snippet: SpecSnippet | null) {
  const root = parseYamlRoot(content);
  if (root === null) throw new Error('the text does not parse');
  return planYamlEntryLines(root, content, path, snippet);
}

/** The text once the plan is written. */
function said(content: string, path: string[], snippet: SpecSnippet | null): string | null {
  const plan = planned(content, path, snippet);
  if (plan === null) return null;
  const end = plan.kind === 'add' ? plan.plan.offset : plan.plan.end;
  return content.slice(0, plan.plan.offset) + plan.plan.text + content.slice(end);
}

function takes(content: string, ...path: string[]): boolean {
  const root = parseYamlRoot(content);
  if (root === null) throw new Error('the text does not parse');
  return yamlEntryTakesAt(root, content, path);
}

describe('an entry of a YAML text given lines to say', () => {
  it('is written as its mapping’s last lines where the mapping holds no such key, its key selected', () => {
    expect(said(TEXT, ['a', 'c', 'more'], lines('more: []'))).toBe(
      TEXT.replace('    only: 1\n', '    only: 1\n    more: []\n'),
    );
    expect(said(TEXT, ['a', 'c', 'more'], lines('more:', '  - x: []', '  - y: []'))).toBe(
      TEXT.replace('    only: 1\n', '    only: 1\n    more:\n      - x: []\n      - y: []\n'),
    );
    const plan = planned(TEXT, ['a', 'c', 'more'], lines('more: []'));
    if (plan?.kind !== 'add') throw new Error('lines the mapping did not hold were planned as a stretch');
    const next = said(TEXT, ['a', 'c', 'more'], lines('more: []')) ?? '';
    expect(next.slice(plan.plan.selectionStart, plan.plan.selectionEnd)).toBe('more');
  });

  it('is written over its own lines, from its key’s line to its last, at the margin its key stands at', () => {
    const list = '    list:\n      - one: []\n      - two: []\n';
    expect(said(TEXT, ['a', 'b', 'list'], lines('list: []'))).toBe(TEXT.replace(list, '    list: []\n'));
    expect(said(TEXT, ['a', 'b', 'list'], lines('list:', '  - three: []'))).toBe(
      TEXT.replace(list, '    list:\n      - three: []\n'),
    );
    const empty = TEXT.replace(list, '    list: []\n');
    expect(said(empty, ['a', 'b', 'list'], lines('list:', '  - one: []', '  - two: []'))).toBe(TEXT);
    expect(said(TEXT, ['z'], lines('z:', '  y: 2'))).toBe(TEXT.replace('z: 1\n', 'z:\n  y: 2\n'));
  });

  it('is written under a mapping a sequence lists, once its key starts a line', () => {
    expect(said(TEXT, ['a', 'listed', '0', 'second'], lines('second: [3]'))).toBe(
      TEXT.replace('      second: 2\n', '      second: [3]\n'),
    );
    expect(said(TEXT, ['a', 'listed', '0', 'third'], lines('third: 3'))).toBe(
      TEXT.replace('      second: 2\n', '      second: 2\n      third: 3\n'),
    );
  });

  it('keeps the text’s line ends, and the end of a text with no last line break', () => {
    expect(said('a:\r\n  b:\r\n    - x\r\n  c: 1\r\n', ['a', 'b'], lines('b:', '  - y', '  - z'))).toBe(
      'a:\r\n  b:\r\n    - y\r\n    - z\r\n  c: 1\r\n',
    );
    expect(said('a:\n  b: 1\n  c: []', ['a', 'c'], lines('c:', '  - x: []'))).toBe('a:\n  b: 1\n  c:\n    - x: []');
  });

  it('takes a comment on the entry’s own lines with them, and leaves one above the entry', () => {
    const noted = 'a:\n  # about b\n  b: # the list\n    - x # first\n  c: 1\n';
    expect(said(noted, ['a', 'b'], lines('b: []'))).toBe('a:\n  # about b\n  b: []\n  c: 1\n');
  });
});

describe('an entry of a YAML text taken out with all it says', () => {
  it('goes with its own lines, and with no entry above it', () => {
    expect(said(TEXT, ['a', 'b', 'list'], null)).toBe(
      TEXT.replace('    list:\n      - one: []\n      - two: []\n', ''),
    );
    expect(said(TEXT, ['z'], null)).toBe(TEXT.replace('z: 1\n', ''));
  });

  it('leaves the mapping it was all of written as an empty one', () => {
    expect(said(TEXT, ['a', 'c', 'only'], null)).toBe(TEXT.replace('  c:\n    only: 1\n', '  c: {}\n'));
  });

  it('is put back by the lines it said: the text is the one before', () => {
    const gone = said(TEXT, ['a', 'b', 'last'], null);
    if (gone === null) throw new Error('no plan to take the entry out');
    expect(said(gone, ['a', 'b', 'last'], lines('last: 1'))).toBe(TEXT);
  });
});

describe('what an entry of a YAML text says, as the text writes it', () => {
  const saidAt = (content: string, ...path: string[]): string[] | null => {
    const root = parseYamlRoot(content);
    if (root === null) throw new Error('the text does not parse');
    return yamlEntrySaidAt(root, content, path);
  };

  it('is what follows its key on the key’s line, the colon first, then its lines set against the key’s margin', () => {
    expect(saidAt(TEXT, 'z')).toEqual([': 1']);
    expect(saidAt(TEXT, 'a', 'b', 'last')).toEqual([': 1']);
    expect(saidAt(TEXT, 'a', 'b', 'list')).toEqual([':', '  - one: []', '  - two: []']);
    expect(saidAt(TEXT, 'a', 'flowed')).toEqual([': { kind: y }']);
    expect(saidAt(TEXT, 'a', 'c')).toEqual([':', '  only: 1']);
  });

  it('is a block’s mark and its lines, an empty line empty, and a comment that ends the key’s line', () => {
    const block = 'a:\n  b: | # csv\n    id,title\n\n    note_1,Release\n  c: 1\n';
    expect(saidAt(block, 'a', 'b')).toEqual([': | # csv', '  id,title', '', '  note_1,Release']);
    expect(saidAt("a:\n  'b': x # why\n", 'a', 'b')).toEqual([': x # why']);
  });

  it('is said again by the lines it gives: an entry written over by them is the text before', () => {
    for (const path of [['a', 'b', 'list'], ['a', 'c'], ['z']]) {
      const written = saidAt(TEXT, ...path);
      if (written === null) throw new Error(`nothing said at ${path.join('.')}`);
      const [first, ...rest] = written;
      expect(said(TEXT, path, lines(`${path[path.length - 1]}${first}`, ...rest)), path.join('.')).toBe(TEXT);
    }
  });

  it('is none for an entry a page cannot write by itself, and for one the text does not hold', () => {
    expect(saidAt(TEXT, 'a', 'flowed', 'kind')).toBeNull();
    expect(saidAt(TEXT, 'a', 'listed', '0', 'first')).toBeNull();
    expect(saidAt(TEXT, 'a', 'b', 'more')).toBeNull();
    expect(saidAt(TEXT, 'nowhere')).toBeNull();
  });
});

describe('where the caret stands once an entry’s lines are written over or taken out', () => {
  it('is on the key of the entry whose mapping holds it, above every line changed; the text’s start for an entry of the root', () => {
    const cases: Array<[path: string[], snippet: SpecSnippet | null, at: string]> = [
      [['a', 'b', 'list'], lines('list: []'), 'b:'],
      [['a', 'b', 'list'], null, 'b:'],
      [['a', 'c', 'only'], null, 'c:'],
    ];
    for (const [path, snippet, at] of cases) {
      const plan = planned(TEXT, path, snippet);
      if (plan?.kind !== 'over') throw new Error(`no stretch planned at ${path.join('.')}`);
      expect(TEXT.slice(plan.caret, plan.caret + at.length), path.join('.')).toBe(at);
      expect(plan.caret).toBeLessThan(plan.plan.offset);
    }
    const root = planned(TEXT, ['z'], lines('z: 2'));
    if (root?.kind !== 'over') throw new Error('no stretch planned at the root');
    expect(root.caret).toBe(0);
  });
});

describe('whether a page can write an entry of a YAML text by itself', () => {
  it('is so under a mapping in block style: for a key that starts its line, and for one the mapping does not hold yet', () => {
    expect(takes(TEXT, 'a', 'b', 'list')).toBe(true);
    expect(takes(TEXT, 'a', 'b', 'more')).toBe(true);
    expect(takes(TEXT, 'a', 'listed', '0', 'second')).toBe(true);
    expect(takes(TEXT, 'a', 'listed', '0', 'third')).toBe(true);
    expect(takes(TEXT, 'z')).toBe(true);
  });

  it('is not so in flow style, on a sequence’s line, for a key the root does not hold, or where no mapping stands', () => {
    expect(takes(TEXT, 'a', 'flowed', 'kind')).toBe(false);
    expect(takes(TEXT, 'a', 'flowed', 'more')).toBe(false);
    expect(takes(TEXT, 'a', 'listed', '0', 'first')).toBe(false);
    expect(takes(TEXT, 'nowhere')).toBe(false);
    expect(takes(TEXT, 'a', 'nowhere', 'key')).toBe(false);
    expect(takes(TEXT, 'a', 'b', 'kind', 'deeper')).toBe(false);
    expect(takes(TEXT)).toBe(false);
  });

  it('has no plan where it is not so, for an entry to take out that is not there, and where an alias would be left', () => {
    expect(planned(TEXT, ['a', 'flowed', 'kind'], lines('kind: z'))).toBeNull();
    expect(planned(TEXT, ['a', 'listed', '0', 'first'], null)).toBeNull();
    expect(planned(TEXT, ['nowhere'], lines('nowhere: 1'))).toBeNull();
    expect(planned(TEXT, ['a', 'b', 'more'], null)).toBeNull();
    const aliased = 'a:\n  b: &one\n    x: 1\n  c: *one\n';
    expect(planned(aliased, ['a', 'b'], null)).toBeNull();
    expect(planned(aliased, ['a', 'b'], lines('b: 1'))).toBeNull();
  });
});
