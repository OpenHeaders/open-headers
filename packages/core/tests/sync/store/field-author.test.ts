/**
 * Who wrote a field. The store keeps, beside a field's winning value,
 * the user id its write's envelope names (`origin.userId`); the
 * materializer surfaces it on `MaterializedEntity.fieldAuthors`, a
 * sparse map that is absent when no live field has an author.
 */

import { describe, expect, it } from 'vitest';
import { InMemoryDocumentStore, type MutationEnvelope } from '../../../src/sync';

const JOHN = 'user-john-doe';
const JANE = 'user-jane-doe';

let minted = 0;

const env = (body: MutationEnvelope['body'], ms: number, userId?: string): MutationEnvelope => {
  minted += 1;
  return {
    mutationId: `m-${minted}`,
    hlc: { physicalMs: ms, logical: 0, nodeId: 'n0' },
    origin: userId === undefined ? { surfaceId: 's', deviceId: 'd' } : { surfaceId: 's', deviceId: 'd', userId },
    workspaceId: 'ws-1',
    orgId: 'org-test',
    mutatorVersion: 1,
    body,
  };
};

const create = (payload: Record<string, unknown>, ms: number, userId?: string, restore?: true): MutationEnvelope =>
  env(
    restore
      ? { kind: 'create', type: 'rule', id: 'r1', payload, restore }
      : { kind: 'create', type: 'rule', id: 'r1', payload },
    ms,
    userId,
  );

const set = (path: string, value: unknown, ms: number, userId?: string): MutationEnvelope =>
  env({ kind: 'setField', type: 'rule', id: 'r1', path, value }, ms, userId);

const unset = (path: string, ms: number, userId?: string): MutationEnvelope =>
  env({ kind: 'unsetField', type: 'rule', id: 'r1', path }, ms, userId);

function storeOf(envelopes: readonly MutationEnvelope[]): InMemoryDocumentStore {
  const store = new InMemoryDocumentStore();
  for (const e of envelopes) store.apply(e);
  return store;
}

const authorsOf = (store: InMemoryDocumentStore) => store.materializeOne('rule', 'r1')?.fieldAuthors;

function permutations<T>(items: readonly T[]): T[][] {
  if (items.length <= 1) return [items.slice()];
  const out: T[][] = [];
  items.forEach((item, i) => {
    const rest = [...items.slice(0, i), ...items.slice(i + 1)];
    for (const tail of permutations(rest)) out.push([item, ...tail]);
  });
  return out;
}

describe('field author', () => {
  it('a write that names a person wins and names its author', () => {
    const store = storeOf([create({ name: 'a' }, 1_000), set('name', 'b', 2_000, JOHN)]);
    expect(authorsOf(store)).toEqual({ name: JOHN });
  });

  it("a create's leaves each take the create's author", () => {
    const store = storeOf([create({ name: 'a', enabled: true, action: { op: 'set' } }, 1_000, JOHN)]);
    expect(authorsOf(store)).toEqual({ name: JOHN, enabled: JOHN, 'action.op': JOHN });
  });

  it('a later write by another person names that person, on its path alone', () => {
    const store = storeOf([create({ name: 'a', desc: 'd' }, 1_000, JOHN), set('name', 'b', 2_000, JANE)]);
    expect(authorsOf(store)).toEqual({ name: JANE, desc: JOHN });
  });

  it('a later write that names nobody clears the author', () => {
    const store = storeOf([create({ name: 'a', desc: 'd' }, 1_000, JOHN), set('name', 'b', 2_000)]);
    expect(authorsOf(store)).toEqual({ desc: JOHN });
  });

  it('a losing write changes nothing, whether it names a person or nobody', () => {
    const store = storeOf([
      create({}, 100),
      set('name', 'a', 2_000, JOHN),
      set('name', 'b', 1_000, JANE),
      set('name', 'c', 1_500),
    ]);
    expect(store.materializeOne('rule', 'r1')?.data).toEqual({ name: 'a' });
    expect(authorsOf(store)).toEqual({ name: JOHN });
  });

  it('an entity no person-stamped write reached has no map at all', () => {
    const store = storeOf([create({ name: 'a' }, 1_000), set('name', 'b', 2_000)]);
    const m = store.materializeOne('rule', 'r1');
    expect(m).not.toBeNull();
    expect(m).not.toHaveProperty('fieldAuthors');
  });

  it('a removed field keeps no author, and a field set again names its new writer', () => {
    const removed = storeOf([create({ name: 'a', desc: 'd' }, 1_000, JOHN), unset('desc', 2_000, JANE)]);
    expect(authorsOf(removed)).toEqual({ name: JOHN });

    const setAgain = storeOf([
      create({ name: 'a', desc: 'd' }, 1_000, JOHN),
      unset('desc', 2_000, JANE),
      set('desc', 'e', 3_000, JANE),
    ]);
    expect(authorsOf(setAgain)).toEqual({ name: JOHN, desc: JANE });
  });

  it('a restored entity starts over: only what was written since names an author', () => {
    const del = env({ kind: 'delete', type: 'rule', id: 'r1' }, 2_000, JANE);
    const byJane = storeOf([
      create({ name: 'a', desc: 'd' }, 1_000, JOHN),
      del,
      create({ name: 'b' }, 3_000, JANE, true),
    ]);
    expect(byJane.materializeOne('rule', 'r1')?.data).toEqual({ name: 'b' });
    expect(authorsOf(byJane)).toEqual({ name: JANE });

    const byNobody = storeOf([
      create({ name: 'a', desc: 'd' }, 1_000, JOHN),
      del,
      create({ name: 'b' }, 3_000, undefined, true),
    ]);
    expect(byNobody.materializeOne('rule', 'r1')).not.toHaveProperty('fieldAuthors');
  });

  it('the same writes in every order end the same, authors included', () => {
    const writes = [
      create({ name: 'a', enabled: false }, 1_000, JOHN),
      set('name', 'b', 2_000, JANE),
      set('name', 'c', 1_500),
      set('enabled', true, 3_000),
      set('desc', 'd', 2_500, JOHN),
      unset('desc', 2_600, JANE),
    ];
    const orders = permutations(writes);
    expect(orders).toHaveLength(720);

    const baseline = storeOf(writes);
    expect(baseline.materializeOne('rule', 'r1')?.data).toEqual({ name: 'b', enabled: true });
    expect(authorsOf(baseline)).toEqual({ name: JANE });

    const snapshot = baseline.canonicalSnapshot();
    expect(snapshot).toContain(JANE);
    for (const order of orders) expect(storeOf(order).canonicalSnapshot()).toBe(snapshot);
  });

  it('a replay of the same envelopes into a fresh store restores every author', () => {
    const writes = [create({ name: 'a', desc: 'd' }, 1_000, JOHN), set('name', 'b', 2_000, JANE)];
    const replayed = new InMemoryDocumentStore();
    for (const e of writes) replayed.apply(e, 'inbound');
    expect(authorsOf(replayed)).toEqual({ name: JANE, desc: JOHN });
  });

  it("a batch's rollback puts the author back", () => {
    const store = storeOf([create({ name: 'a' }, 1_000, JOHN)]);
    const before = store.snapshot();
    store.apply(set('name', 'b', 2_000, JANE));
    expect(authorsOf(store)).toEqual({ name: JANE });
    store.restore(before);
    expect(authorsOf(store)).toEqual({ name: JOHN });
  });
});
