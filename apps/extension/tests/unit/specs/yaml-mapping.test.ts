/**
 * A mapping of a YAML text found by where it is written — one a page
 * can write an entry under by itself.
 *
 * Pins the contract: the mapping is the one at the names, and a
 * sequence's indices, from the root down to it; it is one only in
 * block style with an entry at least, and under nothing written in
 * flow style. A value that is no mapping, a key with nothing after it,
 * a place the text does not hold and a mapping that holds nothing are
 * none.
 */

import { keyString, parseYamlRoot } from '@openheaders/ui/workbench/components/specs/yaml-insert';
import { yamlMappingAt } from '@openheaders/ui/workbench/components/specs/yaml-mapping';
import { describe, expect, it } from 'vitest';

const TEXT = [
  'a:',
  '  b:',
  '    kind: x',
  '  flowed: { kind: y, inner: { kind: z } }',
  '  empty: {}',
  '  bare:',
  '  word: plain',
  '  names: [one, two]',
  '  listed:',
  '    - kind: first',
  '    - second',
  '    - - kind: nested',
  '  inFlow: [{ kind: w }]',
  '',
].join('\n');

function keysAt(...path: string[]): Array<string | null> | null {
  const root = parseYamlRoot(TEXT);
  if (root === null) throw new Error('the text does not parse');
  const map = yamlMappingAt(root, path);
  return map === null ? null : map.items.map(keyString);
}

describe('a mapping of a YAML text, found by where it is written', () => {
  it('is the one at the names down to it, the root for no name', () => {
    expect(keysAt('a', 'b')).toEqual(['kind']);
    expect(keysAt('a')).toEqual(['b', 'flowed', 'empty', 'bare', 'word', 'names', 'listed', 'inFlow']);
    expect(keysAt()).toEqual(['a']);
  });

  it('is found through a sequence by an item’s index', () => {
    expect(keysAt('a', 'listed', '0')).toEqual(['kind']);
    expect(keysAt('a', 'listed', '2', '0')).toEqual(['kind']);
  });

  it('is none in flow style, nor under anything written in flow style', () => {
    expect(keysAt('a', 'flowed')).toBeNull();
    expect(keysAt('a', 'flowed', 'inner')).toBeNull();
    expect(keysAt('a', 'inFlow', '0')).toBeNull();
  });

  it('is none where the text holds no mapping with an entry: nothing, a word, a list, an item that is a word', () => {
    expect(keysAt('a', 'empty')).toBeNull();
    expect(keysAt('a', 'bare')).toBeNull();
    expect(keysAt('a', 'word')).toBeNull();
    expect(keysAt('a', 'names')).toBeNull();
    expect(keysAt('a', 'listed')).toBeNull();
    expect(keysAt('a', 'listed', '1')).toBeNull();
  });

  it('is none at a place the text does not hold', () => {
    expect(keysAt('a', 'nowhere')).toBeNull();
    expect(keysAt('a', 'b', 'kind', 'deeper')).toBeNull();
    expect(keysAt('a', 'listed', '9')).toBeNull();
    expect(keysAt('a', 'listed', 'kind')).toBeNull();
  });
});
