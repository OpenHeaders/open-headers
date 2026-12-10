/**
 * A list of a YAML text written in flow style on one line — found by
 * where it is written, an item written as its last, an item taken out.
 *
 * Pins the contract: a list is one where its mapping is in block style,
 * the list stands whole on one line and every item is a plain value
 * with a comma and space alone between two; each item's stretch is its
 * own, its quotes with it. A list over lines, one that holds a
 * collection or an alias, one whose item carries an anchor or a tag, a
 * list written as lines and a value that is no list are none. An item
 * is written after the last with a comma before it, straight after the
 * bracket of a list with none, as it is given, and is what ends up
 * selected; a word is quoted only where the text needs it — a comma or
 * a bracket would end a plain one. An item taken out goes with the
 * comma that parted it from the next, the last one with the comma
 * before it; the only item is not taken that way. It goes by itself,
 * the brackets left with none, for a list said to stay.
 */

import {
  planYamlFlowEmptied,
  planYamlFlowItem,
  planYamlFlowItemRemoval,
  yamlFlowListAt,
  yamlFlowWord,
} from '@openheaders/ui/workbench/components/specs/yaml-flow-list';
import { parseYamlRoot } from '@openheaders/ui/workbench/components/specs/yaml-insert';
import { describe, expect, it } from 'vitest';

const WRITTEN = '[one, two, three]';
const TEXT = ['a:', '  b:', '    kind: x', `    names: ${WRITTEN}`, '    after: y', '  c:', '    kind: z', ''].join(
  '\n',
);
const PATH = ['a', 'b', 'names'];

function rootOf(content: string) {
  const root = parseYamlRoot(content);
  if (root === null) throw new Error('the text does not parse');
  return root;
}

const listAt = (content: string, ...path: string[]) => yamlFlowListAt(rootOf(content), content, path);

/** The text with its list written another way. */
function valued(value: string): string {
  const content = TEXT.replace(WRITTEN, value);
  if (content === TEXT) throw new Error('the list is written no other way');
  return content;
}

function held(content: string, path = PATH) {
  const list = listAt(content, ...path);
  if (list === null) throw new Error(`the text holds no flow list at ${path.join('/')}`);
  return list;
}

/** What the list reads as: its values, and each item as the text writes it. */
function read(content: string, path = PATH) {
  const list = held(content, path);
  return {
    values: list.items.map((item) => item.value),
    written: list.stretches.map(([start, end]) => content.slice(start, end)),
  };
}

function added(content: string, word: string, path = PATH): string {
  const plan = planYamlFlowItem(held(content, path), yamlFlowWord(word));
  return content.slice(0, plan.offset) + plan.text + content.slice(plan.offset);
}

function taken(content: string, index: number): string | null {
  const plan = planYamlFlowItemRemoval(held(content), index);
  return plan === null ? null : content.slice(0, plan.offset) + plan.text + content.slice(plan.end);
}

describe('a list of a YAML text in flow style, found by where it is written', () => {
  it('is a flow sequence on its key’s line: where the key and the entry above it start, its items and their stretches', () => {
    const list = held(TEXT);
    expect(list.key).toBe(TEXT.indexOf('names:'));
    expect(list.holder).toBe(TEXT.indexOf('b:'));
    expect(list.inside).toBe(TEXT.indexOf('[') + 1);
    expect(read(TEXT)).toEqual({ values: ['one', 'two', 'three'], written: ['one', 'two', 'three'] });
  });

  it('holds an item’s quotes in its stretch, and any plain value as an item', () => {
    expect(read(valued('[ one , "t wo",\'x\' ]'))).toEqual({
      values: ['one', 't wo', 'x'],
      written: ['one', '"t wo"', "'x'"],
    });
    expect(read(valued('[1, null, true, eu, 2.50]'))).toEqual({
      values: [1, null, true, 'eu', 2.5],
      written: ['1', 'null', 'true', 'eu', '2.50'],
    });
    // A comma after the last item is no item.
    expect(read(valued('[one, two,]')).values).toEqual(['one', 'two']);
  });

  it('is a list of no item for brackets that hold none', () => {
    for (const value of ['[]', '[ ]']) {
      const content = valued(value);
      const list = held(content);
      expect(list.items).toEqual([]);
      expect(list.inside).toBe(content.indexOf('[') + 1);
    }
  });

  it('says the nearest entry above: none under the root, the sequence’s key under an item of one', () => {
    expect(listAt('names: [one]\nkind: y\n', 'names')).toMatchObject({ key: 0, holder: null });
    const under = 'a:\n  all:\n    - kind: x\n      names: [one]\n';
    expect(held(under, ['a', 'all', '0', 'names']).holder).toBe(under.indexOf('all:'));
  });

  it('is none over lines, with a collection or an alias for an item, or with an anchor or a tag on one', () => {
    expect(listAt(valued('[\n      one,\n      two\n    ]'), ...PATH)).toBeNull();
    for (const value of ['[[one], two]', '[{ x: 1 }, two]', '[one, { x: 1 }]', '[&n one, two]', '[one, !!str two]']) {
      expect(listAt(valued(value), ...PATH), value).toBeNull();
    }
    // An item that runs over lines makes the list one that does.
    const broken = valued('["t\n      wo", three]');
    expect(rootOf(broken)).not.toBeNull();
    expect(listAt(broken, ...PATH)).toBeNull();
    const aliased = TEXT.replace('kind: x', 'kind: &k x').replace(WRITTEN, '[*k, two]');
    expect(rootOf(aliased)).not.toBeNull();
    expect(listAt(aliased, ...PATH)).toBeNull();
  });

  it('is none for a list written as lines, a value that is no list, and a key written as nothing', () => {
    const lines = TEXT.replace(`    names: ${WRITTEN}\n`, '    names:\n      - one\n');
    expect(lines).not.toBe(TEXT);
    expect(listAt(lines, ...PATH)).toBeNull();
    // One line of a list as lines, at the end of a text with no line break, is still a list as lines.
    expect(listAt('a:\n  b:\n    names:\n      - one', ...PATH)).toBeNull();
    for (const value of ['one', '{ x: 1 }', '~', '']) expect(listAt(valued(value), ...PATH), value).toBeNull();
  });

  it('is none where its mapping is in flow style, is no mapping, holds no such key, or is not there', () => {
    expect(listAt('a:\n  b: { names: [one] }\n', ...PATH)).toBeNull();
    expect(listAt('a:\n  b: x\n', ...PATH)).toBeNull();
    expect(listAt(TEXT, 'a', 'c', 'names')).toBeNull();
    expect(listAt(TEXT, 'a', 'nowhere', 'names')).toBeNull();
    expect(listAt(TEXT)).toBeNull();
  });

  it('reads a text with CRLF line ends the same', () => {
    const crlf = TEXT.replace(/\n/g, '\r\n');
    expect(read(crlf).written).toEqual(['one', 'two', 'three']);
    expect(added(crlf, 'new')).toBe(crlf.replace(WRITTEN, '[one, two, three, new]'));
  });
});

describe('a word written into a flow list', () => {
  it('is the list’s last item, a comma before it, and nothing else of the text moves', () => {
    expect(added(TEXT, 'new')).toBe(valued('[one, two, three, new]'));
    // The space the brackets hold, a comma after the last item and a comment after the list stay.
    expect(added(valued('[ one ]'), 'new')).toBe(valued('[ one, new ]'));
    expect(added(valued('[one,]'), 'new')).toBe(valued('[one, new,]'));
    expect(added(valued('[one] # why'), 'new')).toBe(valued('[one, new] # why'));
  });

  it('is the first item of a list with none, straight after its bracket', () => {
    expect(added(valued('[]'), 'new')).toBe(valued('[new]'));
    expect(added(valued('[ ]'), 'new')).toBe(valued('[new ]'));
  });

  it('is what ends up selected, as the text writes it', () => {
    for (const [content, word, written] of [
      [TEXT, 'new', 'new'],
      [valued('[]'), 'new', 'new'],
      [TEXT, 'true', "'true'"],
    ]) {
      const plan = planYamlFlowItem(held(content), yamlFlowWord(word));
      const next = added(content, word);
      expect(next.slice(plan.selectionStart, plan.selectionEnd), word).toBe(written);
    }
  });

  it('is quoted only where the text needs it: a comma or a bracket would end a plain word', () => {
    const cases: Array<[word: string, written: string]> = [
      ['new', 'new'],
      ['a:b', 'a:b'],
      ['with space', 'with space'],
      ['a,b', '"a,b"'],
      ['a,', '"a,"'],
      ['x]', '"x]"'],
      ['[x', "'[x'"],
      ['{y', "'{y'"],
      ['y}', '"y}"'],
      ['a: b', "'a: b'"],
      ['a #b', "'a #b'"],
    ];
    for (const [word, written] of cases) {
      const next = added(valued('[one]'), word);
      expect(next, word).toBe(valued(`[one, ${written}]`));
      // Whatever is written is read back as the word, the last of two items.
      expect(read(next).values, word).toEqual(['one', word]);
    }
  });

  it('stays a word where the syntax would read it as another kind', () => {
    for (const word of ['true', '1', 'null', '~', '2.50']) {
      const next = added(valued('[one]'), word);
      expect(read(next).values, word).toEqual(['one', word]);
    }
  });
});

describe('an item written into a flow list as it is given', () => {
  it('is a number or a true or false written plain: the list reads it as one', () => {
    const numbers = valued('[1, 2]');
    const plan = planYamlFlowItem(held(numbers), '5.0');
    const next = numbers.slice(0, plan.offset) + plan.text + numbers.slice(plan.offset);
    expect(next).toBe(valued('[1, 2, 5.0]'));
    expect(read(next).values).toEqual([1, 2, 5]);
    expect(next.slice(plan.selectionStart, plan.selectionEnd)).toBe('5.0');
    const flags = valued('[true]');
    const second = planYamlFlowItem(held(flags), 'false');
    expect(read(flags.slice(0, second.offset) + second.text + flags.slice(second.offset)).values).toEqual([
      true,
      false,
    ]);
  });
});

describe('an item taken out of a flow list', () => {
  it('goes with the comma that parted it from the next, and the last with the comma before it', () => {
    expect(taken(TEXT, 0)).toBe(valued('[two, three]'));
    expect(taken(TEXT, 1)).toBe(valued('[one, three]'));
    expect(taken(TEXT, 2)).toBe(valued('[one, two]'));
  });

  it('goes with its quotes, whatever space the text writes around its commas', () => {
    const quoted = valued('[ one , "t wo",\'x\' ]');
    expect(taken(quoted, 0)).toBe(valued('[ "t wo",\'x\' ]'));
    expect(taken(quoted, 1)).toBe(valued("[ one , 'x' ]"));
    expect(taken(quoted, 2)).toBe(valued('[ one , "t wo" ]'));
    expect(taken(valued('[one,two,three]'), 1)).toBe(valued('[one,three]'));
    // A comma after the last item stays where it is.
    expect(taken(valued('[one, two,]'), 1)).toBe(valued('[one,]'));
  });

  it('has no plan for the only item, nor for one the list does not hold', () => {
    expect(taken(valued('[one]'), 0)).toBeNull();
    expect(taken(valued('[]'), 0)).toBeNull();
    expect(taken(TEXT, 3)).toBeNull();
    expect(taken(TEXT, -1)).toBeNull();
  });

  it('leaves the brackets with none where the only item goes by itself, for a list said to stay', () => {
    const emptied = (content: string) => {
      const plan = planYamlFlowEmptied(held(content));
      return plan === null ? null : content.slice(0, plan.offset) + plan.text + content.slice(plan.end);
    };
    expect(emptied(valued('[one]'))).toBe(valued('[]'));
    expect(emptied(valued("['t wo']"))).toBe(valued('[]'));
    expect(emptied(valued('[ one ]'))).toBe(valued('[ ]'));
    // A list that holds another item, or none, is not left so.
    expect(emptied(TEXT)).toBeNull();
    expect(emptied(valued('[]'))).toBeNull();
  });
});
