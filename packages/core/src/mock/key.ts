/**
 * The reference key between mocks (the mocks plan — the key's rules).
 *
 * A key's characters are `MockKeySchema`'s. Two keys are one key when
 * they differ only by case. A surface keeps keys apart where it can
 * check; two mocks with one key can still arrive by sync, an import or
 * a pull, and then every device has to name the same winner from the
 * mocks alone: the mock with the lowest uid answers to the key — the
 * sync store's own tie-break — and each other one is a duplicate.
 */

import type { Mock } from '../types/mock';
import { slugify } from '../utils/workspace';

type KeyedMock = Pick<Mock, 'uid' | 'key'>;

function fold(key: string): string {
  return key.toLowerCase();
}

function winnersByKey<M extends KeyedMock>(mocks: readonly M[]): Map<string, M> {
  const winners = new Map<string, M>();
  for (const mock of mocks) {
    const folded = fold(mock.key);
    const held = winners.get(folded);
    if (held === undefined || mock.uid < held.uid) winners.set(folded, mock);
  }
  return winners;
}

/** The mock a key names among a workspace's mocks, or `null` when none holds it. */
export function mockForKey<M extends KeyedMock>(mocks: readonly M[], key: string): M | null {
  return winnersByKey(mocks).get(fold(key)) ?? null;
}

/** The uids of the mocks whose key another mock answers to. */
export function duplicateKeyMockUids(mocks: readonly KeyedMock[]): Set<string> {
  const winners = winnersByKey(mocks);
  const losers = new Set<string>();
  for (const mock of mocks) {
    if (winners.get(fold(mock.key))?.uid !== mock.uid) losers.add(mock.uid);
  }
  return losers;
}

const FALLBACK_KEY = 'mock';

/** A key for a new mock: its title as a slug, numbered when the workspace already holds that key. */
export function suggestMockKey(name: string, takenKeys: readonly string[]): string {
  const taken = new Set(takenKeys.map(fold));
  const base = slugify(name) || FALLBACK_KEY;
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}
