/**
 * A list of a YAML text a page can change by itself — found by where it
 * is written, and an item of it taken out.
 *
 * Pins the contract: a list is one where its mapping and the list are
 * in block style and every item starts on the line of its own `- `; a
 * key with nothing after it and a mapping with no such key yet are a
 * list of no item; a flow list, a value that is no list, a key written
 * as nothing in so many words and a mapping in flow style are none. An
 * item taken out is its own lines and nothing else; the last one takes
 * the list's key with it and no entry above, and where the key was all
 * its mapping said the mapping is written as an empty one. The only
 * item of a list said to stay goes by itself, and the key is left
 * saying an empty list on its own line, on a sequence's `- ` too. A list
 * under a mapping with no entry takes no item, by the planner that
 * writes one. A list under an item of a sequence is found and written
 * by the item's index, a key it lacks written under the keys beside it,
 * and says the entry whose sequence that is as the one above it. An
 * item is found by where it starts: the list it is of and which of its
 * items it is, the outer list's where its first key starts with it; a
 * place that starts no item is none, and an item of a list a page
 * cannot change says no list.
 */

import {
  parseYamlRoot,
  placeYamlSnippet,
  type YamlInsertPlan,
} from '@openheaders/ui/workbench/components/specs/yaml-insert';
import { yamlItemAt, yamlListAt } from '@openheaders/ui/workbench/components/specs/yaml-list';
import { planYamlItemRemoval, planYamlListEmptied } from '@openheaders/ui/workbench/components/specs/yaml-remove';
import { describe, expect, it } from 'vitest';

const TEXT = [
  'a:',
  '  b:',
  '    kind: x',
  '    names:',
  "      - $ref: '#/one'",
  "      - $ref: '#/two'",
  "      - $ref: '#/three'",
  '    after: y',
  '  c:',
  '    kind: z',
  '',
].join('\n');

function rootOf(content: string) {
  const root = parseYamlRoot(content);
  if (root === null) throw new Error('the text does not parse');
  return root;
}

const listAt = (content: string, ...path: string[]) => yamlListAt(rootOf(content), content, path);

function taken(content: string, path: string[], index: number): string | null {
  const root = rootOf(content);
  const list = yamlListAt(root, content, path);
  if (list === null) throw new Error(`the text holds no list at ${path.join('/')}`);
  const plan = planYamlItemRemoval(content, root, list, index);
  return plan === null ? null : content.slice(0, plan.offset) + plan.text + content.slice(plan.end);
}

function added(content: string, path: string[], line: string): string | null {
  const plan: YamlInsertPlan = { snippet: { lines: [line], token: line }, section: { path, seq: true } };
  const spot = placeYamlSnippet(content, rootOf(content), plan);
  return spot === null ? null : content.slice(0, spot.offset) + spot.text + content.slice(spot.offset);
}

describe('a list of a YAML text, found by where it is written', () => {
  it('is a block sequence under its key: where the key and the entry above it start, and its items', () => {
    const list = listAt(TEXT, 'a', 'b', 'names');
    expect(list?.key).toBe(TEXT.indexOf('names:'));
    expect(list?.holder).toBe(TEXT.indexOf('b:'));
    expect(list?.items).toHaveLength(3);
  });

  it('is a list of no item for a mapping that holds no such key yet, and for a key with nothing after it', () => {
    expect(listAt(TEXT, 'a', 'c', 'names')).toEqual({ key: null, holder: TEXT.indexOf('c:'), items: [] });
    const empty = TEXT.replace(/ {6}- .*\n/g, '');
    expect(empty).toContain('    names:\n    after: y\n');
    expect(listAt(empty, 'a', 'b', 'names')).toEqual({
      key: empty.indexOf('names:'),
      holder: empty.indexOf('b:'),
      items: [],
    });
    // A comment after the key is nothing written for it.
    const noted = empty.replace('    names:\n', '    names: # none yet\n');
    expect(listAt(noted, 'a', 'b', 'names')?.items).toEqual([]);
  });

  it('says no entry above for a list written under the root', () => {
    expect(listAt('names:\n  - x\nkind: y\n', 'names')).toMatchObject({ key: 0, holder: null });
  });

  it('says the nearest entry above for a list under an item of a sequence: the one whose sequence that is', () => {
    const under = "a:\n  all:\n    - kind: x\n      names:\n        - $ref: '#/one'\n";
    expect(listAt(under, 'a', 'all', '0', 'names')).toMatchObject({
      key: under.indexOf('names:'),
      holder: under.indexOf('all:'),
    });
    expect(listAt(under, 'a', 'all', '0', 'others')).toEqual({ key: null, holder: under.indexOf('all:'), items: [] });
  });

  it('is none in flow style, for a value that is no list, and for a key written as nothing in so many words', () => {
    const valued = (value: string) => TEXT.replace(/ {4}names:\n( {6}- .*\n)+/, `    names: ${value}\n`);
    expect(valued('[]')).toContain('    names: []\n');
    for (const value of ['[]', "[{ $ref: '#/one' }]", 'one', '{ x: 1 }', '~', 'null']) {
      expect(listAt(valued(value), 'a', 'b', 'names')).toBeNull();
    }
  });

  it('is none where its mapping is in flow style, is no mapping, or is not there', () => {
    expect(listAt('a:\n  b: {}\n', 'a', 'b', 'names')).toBeNull();
    expect(listAt('a:\n  b: { kind: x }\n', 'a', 'b', 'names')).toBeNull();
    expect(listAt('a:\n  b: x\n', 'a', 'b', 'names')).toBeNull();
    expect(listAt('a:\n  b:\n', 'a', 'b', 'names')).toBeNull();
    expect(listAt(TEXT, 'a', 'nowhere', 'names')).toBeNull();
    expect(listAt(TEXT)).toBeNull();
  });

  it('is none where an item does not start on the line of its own `- `', () => {
    const apart = TEXT.replace("      - $ref: '#/two'\n", "      -\n        $ref: '#/two'\n");
    expect(apart).not.toBe(TEXT);
    expect(rootOf(apart)).not.toBeNull();
    expect(listAt(apart, 'a', 'b', 'names')).toBeNull();
  });
});

describe('an item taken out of a list', () => {
  const PATH = ['a', 'b', 'names'];

  it('takes the item’s own lines and nothing else: the first, one between, the last', () => {
    expect(taken(TEXT, PATH, 0)).toBe(TEXT.replace("      - $ref: '#/one'\n", ''));
    expect(taken(TEXT, PATH, 1)).toBe(TEXT.replace("      - $ref: '#/two'\n", ''));
    expect(taken(TEXT, PATH, 2)).toBe(TEXT.replace("      - $ref: '#/three'\n", ''));
  });

  it('takes every line of an item of several, and a comment that ends its line', () => {
    const longer = TEXT.replace(
      "      - $ref: '#/two'\n",
      "      - $ref: '#/two' # the second\n        note: kept apart\n",
    );
    expect(taken(longer, PATH, 1)).toBe(TEXT.replace("      - $ref: '#/two'\n", ''));
    expect(taken(longer, PATH, 0)).toBe(longer.replace("      - $ref: '#/one'\n", ''));
  });

  it('takes a comment written under an item with it, and leaves one written above the next', () => {
    const under = TEXT.replace("      - $ref: '#/two'\n", "      - $ref: '#/two'\n        # under two\n");
    expect(taken(under, PATH, 1)).toBe(TEXT.replace("      - $ref: '#/two'\n", ''));
    const above = TEXT.replace("      - $ref: '#/three'\n", "      # about three\n      - $ref: '#/three'\n");
    expect(taken(above, PATH, 1)).toBe(above.replace("      - $ref: '#/two'\n", ''));
  });

  it('takes the last item of a text that ends with no line break', () => {
    const ended = "a:\n  b:\n    names:\n      - $ref: '#/one'\n      - $ref: '#/two'";
    expect(taken(ended, PATH, 1)).toBe("a:\n  b:\n    names:\n      - $ref: '#/one'\n");
  });

  it('writes a text with CRLF line ends as it was, less the item', () => {
    const crlf = TEXT.replace(/\n/g, '\r\n');
    expect(taken(crlf, PATH, 1)).toBe(crlf.replace("      - $ref: '#/two'\r\n", ''));
  });

  it('takes the list’s key with its last item, and no entry above it', () => {
    const one = TEXT.replace("      - $ref: '#/two'\n      - $ref: '#/three'\n", '');
    expect(one).toContain("    names:\n      - $ref: '#/one'\n    after: y\n");
    expect(taken(one, PATH, 0)).toBe(one.replace("    names:\n      - $ref: '#/one'\n", ''));
    // The list as its mapping's last lines, and the mapping the last of the one above.
    const last = "a:\n  b:\n    kind: x\n    names:\n      - $ref: '#/one'\n";
    expect(taken(last, PATH, 0)).toBe('a:\n  b:\n    kind: x\n');
  });

  it('writes the mapping as an empty one where the list was all it said, so what named it names a mapping still', () => {
    const only = "a:\n  b:\n    names:\n      - $ref: '#/one'\n  c:\n    kind: z\n";
    expect(taken(only, PATH, 0)).toBe('a:\n  b: {}\n  c:\n    kind: z\n');
    expect(taken(only.replace(/\n/g, '\r\n'), PATH, 0)).toBe('a:\r\n  b: {}\r\n  c:\r\n    kind: z\r\n');
    const ended = "a:\n  b:\n    names:\n      - $ref: '#/one'";
    expect(taken(ended, PATH, 0)).toBe('a:\n  b: {}');
    // A list under the root has no entry above to write so.
    expect(taken('names:\n  - x\n', ['names'], 0)).toBeNull();
  });

  it('has no plan for an item the list does not hold, or where an alias would be left', () => {
    expect(taken(TEXT, PATH, 3)).toBeNull();
    const anchored = 'a:\n  b:\n    names:\n      - &one\n        x: 1\n      - y: 2\n    again: *one\n';
    expect(listAt(anchored, ...PATH)).toBeNull();
    const held = 'a:\n  b:\n    names:\n      - x: &one 1\n      - y: 2\n    again: *one\n';
    expect(taken(held, PATH, 0)).toBeNull();
    expect(taken(held, PATH, 1)).toBe('a:\n  b:\n    names:\n      - x: &one 1\n    again: *one\n');
  });

  it('leaves the key saying an empty list where the only item goes by itself, for a list said to stay', () => {
    const emptied = (content: string, path = PATH) => {
      const root = rootOf(content);
      const list = yamlListAt(root, content, path);
      if (list === null) throw new Error(`the text holds no list at ${path.join('/')}`);
      const plan = planYamlListEmptied(content, root, list);
      return plan === null ? null : content.slice(0, plan.offset) + plan.text + content.slice(plan.end);
    };
    const one = TEXT.replace("      - $ref: '#/two'\n      - $ref: '#/three'\n", '');
    const left = one.replace("    names:\n      - $ref: '#/one'\n", '    names: []\n');
    expect(left).not.toBe(one);
    expect(emptied(one)).toBe(left);
    expect(emptied(one.replace(/\n/g, '\r\n'))).toBe(left.replace(/\n/g, '\r\n'));
    expect(emptied('a:\n  b:\n    names:\n      - x')).toBe('a:\n  b:\n    names: []');
    // A key on a sequence's `- ` stays on it, and the key after it where it stood.
    const marked = 'a:\n  all:\n    - names:\n        - x\n      kind: y\n';
    expect(emptied(marked, ['a', 'all', '0', 'names'])).toBe('a:\n  all:\n    - names: []\n      kind: y\n');
    // A list that holds another item, or none, is not left so.
    expect(emptied(TEXT)).toBeNull();
    expect(emptied('a:\n  b:\n    names:\n    kind: x\n')).toBeNull();
  });
});

describe('an item written into a list', () => {
  it('is the list’s last item, with the prefix its last item has', () => {
    expect(added(TEXT, ['a', 'b', 'names'], '$ref: new')).toBe(
      TEXT.replace("      - $ref: '#/three'\n", "      - $ref: '#/three'\n      - $ref: new\n"),
    );
    const flush = "a:\n  b:\n    names:\n    - $ref: '#/one'\n    after: y\n";
    expect(added(flush, ['a', 'b', 'names'], '$ref: new')).toBe(
      "a:\n  b:\n    names:\n    - $ref: '#/one'\n    - $ref: new\n    after: y\n",
    );
  });

  it('writes the key with it, as its mapping’s last lines, where the mapping holds none yet', () => {
    expect(added(TEXT, ['a', 'c', 'names'], '$ref: new')).toBe(`${TEXT}    names:\n      - $ref: new\n`);
    expect(added(TEXT, ['a', 'b', 'others'], '$ref: new')).toBe(
      TEXT.replace('    after: y\n', '    after: y\n    others:\n      - $ref: new\n'),
    );
  });

  it('follows a key with nothing after it', () => {
    const empty = 'a:\n  b:\n    names:\n    after: y\n';
    expect(added(empty, ['a', 'b', 'names'], '$ref: new')).toBe(
      'a:\n  b:\n    names:\n      - $ref: new\n    after: y\n',
    );
  });

  it('steps through a sequence by an item’s index, and writes a key the item lacks under the keys beside it', () => {
    const under = "a:\n  all:\n    - kind: w\n    - kind: x\n      names:\n        - $ref: '#/one'\n  after: z\n";
    expect(added(under, ['a', 'all', '1', 'names'], '$ref: new')).toBe(
      under.replace("        - $ref: '#/one'\n", "        - $ref: '#/one'\n        - $ref: new\n"),
    );
    // The item's last key stands on its `- `: the new key is written under it, not as an item of its own.
    expect(added(under, ['a', 'all', '0', 'names'], '$ref: new')).toBe(
      under.replace('    - kind: w\n', '    - kind: w\n      names:\n        - $ref: new\n'),
    );
    expect(added(under, ['a', 'all', '1', 'others'], '$ref: new')).toBe(
      under.replace("        - $ref: '#/one'\n", "        - $ref: '#/one'\n      others:\n        - $ref: new\n"),
    );
  });

  it('has no spot where an index names no mapping, names no item, or ends the path', () => {
    expect(added('a:\n  all:\n    - x\n', ['a', 'all', '0', 'names'], '$ref: new')).toBeNull();
    expect(added('a:\n  all:\n    - kind: x\n', ['a', 'all', '1', 'names'], '$ref: new')).toBeNull();
    expect(added('a:\n  all:\n    - kind: x\n', ['a', 'all', '0'], '$ref: new')).toBeNull();
    expect(added('a:\n  all:\n    - { kind: x }\n', ['a', 'all', '0', 'names'], '$ref: new')).toBeNull();
  });

  it('has no spot under a mapping in flow style, with an entry or with none', () => {
    expect(added('a:\n  b: {}\n', ['a', 'b', 'names'], '$ref: new')).toBeNull();
    expect(added('a:\n  b: { kind: x }\n', ['a', 'b', 'names'], '$ref: new')).toBeNull();
  });
});

describe('an item of a list found by where it starts', () => {
  const NESTED = [
    'servers:',
    '  - url: a',
    '    tags:',
    '      - name: x',
    '      - name: y',
    '  - url: b',
    'flow: [{ url: c }]',
    'plain:',
    '  - one',
    '  - two',
    '',
  ].join('\n');
  const itemAt = (text: string) => {
    const root = parseYamlRoot(NESTED);
    if (root === null) throw new Error('the text does not parse');
    return yamlItemAt(root, NESTED, NESTED.indexOf(text));
  };

  it('is the list it is of and which of its items it is, a mapping or a word', () => {
    const second = itemAt('url: b');
    expect(second?.index).toBe(1);
    expect(second?.list?.items).toHaveLength(2);
    expect(second?.list?.key).toBe(NESTED.indexOf('servers:'));
    expect(itemAt('two')?.index).toBe(1);
  });

  it('is the item of the outer list where its first key starts with it, and the inner list’s under it', () => {
    const outer = itemAt('url: a');
    expect([outer?.index, outer?.list?.key]).toEqual([0, NESTED.indexOf('servers:')]);
    const inner = itemAt('name: y');
    expect([inner?.index, inner?.list?.key]).toEqual([1, NESTED.indexOf('tags:')]);
  });

  it('is none for a place that starts no item, and says no list for one a page cannot change by itself', () => {
    expect(itemAt('tags:')).toBeNull();
    expect(itemAt('servers:')).toBeNull();
    expect(itemAt('{ url: c }')).toEqual({ list: null, index: 0 });
  });
});
