/**
 * Who a row's fields are by, as the row carries it: the person most
 * fields name, once, and the fields that differ. The form is read back
 * to exactly what the store holds for every field the entity shows.
 */

import { describe, expect, it } from 'vitest';
import {
  InMemoryDocumentStore,
  type MutationEnvelope,
  type RowAuthors,
  rowAuthorsOf,
  rowFieldAuthor,
} from '../../../src/sync';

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

const create = (payload: Record<string, unknown>, ms: number, userId?: string): MutationEnvelope =>
  env({ kind: 'create', type: 'live-workflow', id: 'w1', payload }, ms, userId);

const set = (path: string, value: unknown, ms: number, userId?: string): MutationEnvelope =>
  env({ kind: 'setField', type: 'live-workflow', id: 'w1', path, value }, ms, userId);

function materialized(envelopes: readonly MutationEnvelope[]) {
  const store = new InMemoryDocumentStore();
  for (const e of envelopes) store.apply(e);
  const entity = store.materializeOne('live-workflow', 'w1');
  if (entity === null) throw new Error('the entity does not show');
  return entity;
}

const authorsOf = (envelopes: readonly MutationEnvelope[]): RowAuthors | undefined =>
  rowAuthorsOf(materialized(envelopes));

function permutations<T>(items: readonly T[]): T[][] {
  if (items.length <= 1) return [items.slice()];
  const out: T[][] = [];
  items.forEach((item, i) => {
    const rest = [...items.slice(0, i), ...items.slice(i + 1)];
    for (const tail of permutations(rest)) out.push([item, ...tail]);
  });
  return out;
}

describe("a row's authors", () => {
  it('are absent where no field names a person', () => {
    expect(authorsOf([create({ name: 'Token', enabled: true }, 1_000)])).toBeUndefined();
  });

  it('name one person once where that person wrote the whole row', () => {
    const authors = authorsOf([create({ name: 'Token', enabled: true, schedule: { kind: 'interval' } }, 1_000, JOHN)]);
    expect(authors).toStrictEqual({ by: JOHN });
  });

  it('list the one field another person wrote', () => {
    const authors = authorsOf([
      create({ name: 'Token', enabled: true, intervalMs: 300_000 }, 1_000, JOHN),
      set('schedulePausedAt', 1_733_133_600_000, 2_000, JANE),
    ]);
    expect(authors).toStrictEqual({ by: JOHN, except: { schedulePausedAt: JANE } });
  });

  it('list a field nobody is named for as null', () => {
    const authors = authorsOf([
      create({ name: 'Token', enabled: true, intervalMs: 300_000 }, 1_000, JOHN),
      set('enabled', false, 2_000),
    ]);
    expect(authors).toStrictEqual({ by: JOHN, except: { enabled: null } });
  });

  it('name no main person where most fields name nobody, and list who the rest are by', () => {
    const authors = authorsOf([
      create({ name: 'Token', enabled: true, intervalMs: 300_000 }, 1_000),
      set('schedulePausedAt', 1_733_133_600_000, 2_000, JOHN),
    ]);
    expect(authors).toStrictEqual({ except: { schedulePausedAt: JOHN } });
  });

  it('give a tie between a person and nobody to the person', () => {
    const authors = authorsOf([create({ name: 'Token' }, 1_000), set('enabled', true, 2_000, JOHN)]);
    expect(authors).toStrictEqual({ by: JOHN, except: { name: null } });
  });

  it('give a tie between two people to the lower id', () => {
    expect(JANE < JOHN).toBe(true);
    const authors = authorsOf([create({ name: 'Token' }, 1_000, JOHN), set('enabled', true, 2_000, JANE)]);
    expect(authors).toStrictEqual({ by: JANE, except: { name: JOHN } });
  });

  it('are the same bytes for the same writes in every order', () => {
    const writes = [
      create({ name: 'Token', enabled: false, intervalMs: 300_000 }, 1_000, JOHN),
      set('name', 'Orders', 2_000, JANE),
      set('enabled', true, 3_000),
      set('schedulePausedAt', 1_733_133_600_000, 2_500, JANE),
      set('intervalMs', 60_000, 1_500),
    ];
    const orders = permutations(writes);
    expect(orders).toHaveLength(120);
    const baseline = JSON.stringify(authorsOf(writes));
    expect(baseline).toBe(
      JSON.stringify({ by: JANE, except: { enabled: null, intervalMs: null } } satisfies RowAuthors),
    );
    for (const order of orders) expect(JSON.stringify(authorsOf(order))).toBe(baseline);
  });
});

describe("reading one field's author off a row", () => {
  it('answers nobody for a row with no authors', () => {
    expect(rowFieldAuthor(undefined, 'name')).toBeUndefined();
  });

  it("answers the row's person for a field that is not listed", () => {
    expect(rowFieldAuthor({ by: JOHN, except: { schedulePausedAt: JANE } }, 'name')).toBe(JOHN);
  });

  it('answers the listed person, and nobody for a field listed as null', () => {
    const authors: RowAuthors = { by: JOHN, except: { schedulePausedAt: JANE, enabled: null } };
    expect(rowFieldAuthor(authors, 'schedulePausedAt')).toBe(JANE);
    expect(rowFieldAuthor(authors, 'enabled')).toBeUndefined();
  });

  it('answers nobody for a field that is not listed where the row names no main person', () => {
    expect(rowFieldAuthor({ except: { schedulePausedAt: JOHN } }, 'name')).toBeUndefined();
  });

  it("reads a field named like an object's built-in as any other field", () => {
    expect(rowFieldAuthor({ by: JOHN, except: { name: JANE } }, 'constructor')).toBe(JOHN);
    expect(rowFieldAuthor({ except: { name: JANE } }, 'toString')).toBeUndefined();
  });

  it('agrees with the store for every field the entity shows, in every order of the same writes', () => {
    const writes = [
      create({ name: 'Token', enabled: false, steps: { first: 'call' } }, 1_000, JOHN),
      set('name', 'Orders', 2_000, JANE),
      set('enabled', true, 3_000),
      set('schedulePausedAt', 1_733_133_600_000, 2_500, JANE),
      set('constructor', 'a field of that name', 2_700),
    ];
    for (const order of permutations(writes)) {
      const entity = materialized(order);
      const authors = rowAuthorsOf(entity);
      const paths = Object.keys(entity.fieldOrigins);
      expect(paths.sort()).toEqual(['constructor', 'enabled', 'name', 'schedulePausedAt', 'steps.first']);
      for (const path of paths) {
        const kept = entity.fieldAuthors !== undefined && Object.hasOwn(entity.fieldAuthors, path);
        expect(rowFieldAuthor(authors, path)).toBe(kept ? entity.fieldAuthors?.[path] : undefined);
      }
    }
  });
});
