import type { Change } from '@openheaders/ui/shared/band-diff/model/changes';
import { computeFolds, foldKey } from '@openheaders/ui/shared/band-diff/model/folds';
import { describe, expect, it } from 'vitest';

const modified = (oldStart: number, newStart: number = oldStart): Change => ({
  kind: 'modified',
  oldStart,
  oldEnd: oldStart + 1,
  newStart,
  newEnd: newStart + 1,
});
const options = { context: 2, minimum: 4 };

describe('computeFolds', () => {
  it('hides nothing when there is no change to fold around', () => {
    expect(computeFolds([], 30, 30, options)).toEqual([]);
  });

  it('hides the runs before and after a change, less the context beside it', () => {
    expect(computeFolds([modified(10)], 30, 30, options)).toEqual([
      { oldStart: 0, oldEnd: 8, newStart: 0, newEnd: 8 },
      { oldStart: 13, oldEnd: 30, newStart: 13, newEnd: 30 },
    ]);
  });

  it('keeps context on both ends of a run between two changes', () => {
    expect(computeFolds([modified(0), modified(15)], 16, 16, options)).toEqual([
      { oldStart: 3, oldEnd: 13, newStart: 3, newEnd: 13 },
    ]);
  });

  it('leaves a run shown when fewer lines than the minimum would be hidden', () => {
    expect(computeFolds([modified(5), modified(13)], 14, 14, options)).toEqual([]);
  });

  it('folds each side over its own lines when the sides have drifted apart', () => {
    const added: Change = { kind: 'added', oldStart: 10, oldEnd: 10, newStart: 10, newEnd: 16 };
    expect(computeFolds([added], 30, 36, options)).toEqual([
      { oldStart: 0, oldEnd: 8, newStart: 0, newEnd: 8 },
      { oldStart: 12, oldEnd: 30, newStart: 18, newEnd: 36 },
    ]);
  });

  it('folds a run only when both sides hide enough', () => {
    expect(computeFolds([modified(20, 5)], 21, 6, options)).toEqual([]);
  });
});

describe('foldKey', () => {
  it('names a fold by where it starts on each side', () => {
    expect(foldKey({ oldStart: 12, oldEnd: 30, newStart: 18, newEnd: 36 })).toBe('12:18');
  });
});
