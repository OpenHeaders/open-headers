/**
 * The duplicate rule: of the mocks that hold one key, the lowest uid
 * answers to it on every device, whatever order they arrived in.
 */

import { describe, expect, it } from 'vitest';
import { duplicateKeyMockUids, mockForKey, suggestMockKey } from '../../src/mock';

const first = { uid: 'aaaa0001', key: 'notes' };
const second = { uid: 'bbbb0002', key: 'notes' };
const third = { uid: '0zzz0003', key: 'Notes' };
const other = { uid: 'cccc0004', key: 'tasks' };

const orders = [
  [first, second, third, other],
  [other, third, second, first],
  [second, other, first, third],
];

describe('mockForKey', () => {
  it('names the lowest uid, in every order the mocks arrive', () => {
    for (const mocks of orders) {
      expect(mockForKey(mocks, 'notes')?.uid).toBe('0zzz0003');
      expect(mockForKey(mocks, 'tasks')?.uid).toBe('cccc0004');
    }
  });

  it('reads two keys that differ only by case as one key', () => {
    expect(mockForKey([first, other], 'NOTES')?.uid).toBe('aaaa0001');
  });

  it('names no mock for a key none holds', () => {
    expect(mockForKey([first, other], 'users')).toBeNull();
    expect(mockForKey([], 'notes')).toBeNull();
  });

  it('orders uids by code unit, a digit before a letter', () => {
    expect(
      mockForKey(
        [
          { uid: 'a0000000', key: 'k' },
          { uid: '9zzzzzzz', key: 'k' },
        ],
        'k',
      )?.uid,
    ).toBe('9zzzzzzz');
  });
});

describe('duplicateKeyMockUids', () => {
  it('names every holder of a key but its winner, in every order', () => {
    for (const mocks of orders) {
      expect([...duplicateKeyMockUids(mocks)].sort()).toEqual(['aaaa0001', 'bbbb0002']);
    }
  });

  it('names none where every key is held once', () => {
    expect(duplicateKeyMockUids([first, other]).size).toBe(0);
  });
});

describe('suggestMockKey', () => {
  it('makes a key of the title', () => {
    expect(suggestMockKey('Notes API', [])).toBe('notes-api');
    expect(suggestMockKey('  Café — v2!  ', [])).toBe('cafe-v2');
  });

  it('numbers the key when the workspace holds it, compared without case', () => {
    expect(suggestMockKey('Notes', ['notes'])).toBe('notes-2');
    expect(suggestMockKey('Notes', ['NOTES', 'notes-2'])).toBe('notes-3');
  });

  it('falls back where the title leaves no letter or digit', () => {
    expect(suggestMockKey('—', [])).toBe('mock');
    expect(suggestMockKey('日本語', ['mock'])).toBe('mock-2');
  });
});
