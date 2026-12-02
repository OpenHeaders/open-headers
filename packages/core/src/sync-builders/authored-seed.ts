/**
 * A row's seed, with who its fields are by.
 *
 * A seed builder writes a row as one person's work: every field of its
 * batch takes the author its context names. A row that reached this
 * host with its authors ({@link RowAuthors}) is seeded under the person
 * behind most of its fields, and each field another person wrote — or
 * nobody — is written once more after it, the same value, under theirs.
 * A row that carries no authors is seeded as the builder alone would:
 * under the context it is handed, untouched.
 *
 * A field is written again only where the seed itself wrote it, so no
 * path comes to exist that the builder does not write.
 */

import {
  getAtPath,
  InMemoryDocumentStore,
  type MutationBatch,
  type MutationBody,
  type MutatorContext,
  mintBatch,
  parsePath,
  type RowAuthors,
} from '@openheaders/core/sync';

/**
 * The batches that seed one row, in the order they apply: the builder's
 * own, then one for each other author among the row's exceptions.
 * `makeContext` is asked once a batch, so each is later than the last.
 */
export function authoredSeedBatches(
  authors: RowAuthors | undefined,
  build: (ctx: MutatorContext) => MutationBatch,
  makeContext: () => MutatorContext,
): MutationBatch[] {
  if (authors === undefined) return [build(makeContext())];
  const seed = build(contextBy(makeContext(), authors.by));
  if (authors.except === undefined) return [seed];
  const rewrites = fieldRewrites(seed, authors.except);
  return [seed, ...rewrites.map(({ author, bodies }) => mintBatch(contextBy(makeContext(), author), bodies))];
}

/** The context with the author a row names in place of its own — none where the row names nobody. */
function contextBy(ctx: MutatorContext, userId: string | undefined): MutatorContext {
  const { userId: _own, ...rest } = ctx;
  return userId === undefined ? rest : { ...rest, userId };
}

interface FieldRewrite {
  author: string | undefined;
  bodies: MutationBody[];
}

/**
 * The exceptions as writes, grouped by author: each field the seed
 * holds, set again to the value the seed gave it. The seed is folded
 * through a store of its own to read that value, so a field reads here
 * as it will where the seed is applied.
 */
function fieldRewrites(seed: MutationBatch, except: Record<string, string | null>): FieldRewrite[] {
  const created = seed.mutations.find((envelope) => envelope.body.kind === 'create')?.body;
  if (created === undefined) return [];
  const store = new InMemoryDocumentStore();
  for (const envelope of seed.mutations) store.apply(envelope, 'inbound');
  const seeded = store.materializeOne(created.type, created.id);
  if (seeded === null) return [];

  const byAuthor = new Map<string | null, MutationBody[]>();
  for (const path of Object.keys(except).sort()) {
    if (!Object.hasOwn(seeded.fieldOrigins, path)) continue;
    const bodies = byAuthor.get(except[path]) ?? [];
    bodies.push({
      kind: 'setField',
      type: created.type,
      id: created.id,
      path,
      value: getAtPath(seeded.data, parsePath(path)),
    });
    byAuthor.set(except[path], bodies);
  }
  return [...byAuthor].map(([author, bodies]) => ({ author: author ?? undefined, bodies }));
}
