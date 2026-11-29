/**
 * The batched projection: a cache's view of the oracle, re-made once
 * per applied batch and never stale to a reader in between.
 */

import { createBatchedProjection } from '@openheaders/oracle/sync/caches/batched-projection';
import { describe, expect, it } from 'vitest';

function harness() {
  let source = 0;
  const made: number[] = [];
  const handedOn: number[] = [];
  const projection = createBatchedProjection<number>(
    -1,
    () => {
      made.push(source);
      return source;
    },
    (value) => handedOn.push(value),
  );
  return {
    projection,
    made,
    handedOn,
    set: (value: number) => {
      source = value;
    },
  };
}

describe('createBatchedProjection', () => {
  it('many marks, one settle: the projection is made once and handed on once', () => {
    const h = harness();
    h.set(7);
    for (let i = 0; i < 500; i += 1) h.projection.invalidate();
    expect(h.made).toEqual([]);
    h.projection.settle();
    expect(h.made).toEqual([7]);
    expect(h.handedOn).toEqual([7]);
  });

  it('a settle with nothing marked makes nothing and hands nothing on', () => {
    const h = harness();
    h.projection.settle();
    expect(h.made).toEqual([]);
    expect(h.handedOn).toEqual([]);
    expect(h.projection.read()).toBe(-1);
  });

  it('a read between a mark and its settle is fresh, and the settle hands that same value on without making it again', () => {
    const h = harness();
    h.set(3);
    h.projection.invalidate();
    expect(h.projection.read()).toBe(3);
    expect(h.handedOn).toEqual([]);
    h.projection.settle();
    expect(h.made).toEqual([3]);
    expect(h.handedOn).toEqual([3]);
  });

  it('a settled batch is handed on once: a second settle is silent', () => {
    const h = harness();
    h.projection.invalidate();
    h.projection.settle();
    h.projection.settle();
    expect(h.handedOn).toHaveLength(1);
  });

  it('refresh re-makes and hands on at once, whatever was marked', () => {
    const h = harness();
    h.set(1);
    h.projection.refresh();
    h.set(2);
    h.projection.refresh();
    expect(h.made).toEqual([1, 2]);
    expect(h.handedOn).toEqual([1, 2]);
  });

  it('a projector that throws leaves the value it had; the next mark tries again', () => {
    let fail = true;
    const projection = createBatchedProjection<string>(
      'kept',
      () => {
        if (fail) throw new Error('malformed row');
        return 'made';
      },
      () => undefined,
    );
    projection.invalidate();
    expect(() => projection.settle()).toThrow('malformed row');
    expect(projection.read()).toBe('kept');
    fail = false;
    projection.invalidate();
    expect(projection.read()).toBe('made');
  });
});
