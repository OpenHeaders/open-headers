/**
 * Who a row's fields are by — the form a materialized entity's
 * `fieldAuthors` takes where a row leaves the store: beside the row a
 * page is handed, and on the snapshot a late joiner is sent.
 *
 * One person usually wrote a whole row, so the row names that person
 * once (`by`) and lists only the fields that differ (`except`). Where
 * most fields name nobody, `by` is absent and `except` lists the fields
 * that name someone. A row no field of which names a person carries no
 * authors at all — it reads as it did before a write named anyone.
 *
 * Set members keep no author: a set's rows are records of another kind.
 */

import type { MaterializedEntity } from './materialize';

export interface RowAuthors {
  /** The user id behind most of the row's fields; absent where most name nobody. */
  by?: string;
  /** The fields that differ from `by`, by leaf path: another user id, or null for a field that names nobody. */
  except?: Record<string, string | null>;
}

/**
 * The authors of the fields an entity shows, or undefined where none
 * names a person. A pure function of the entity's live fields: two
 * stores that hold the same writes answer the same bytes.
 */
export function rowAuthorsOf(
  materialized: Pick<MaterializedEntity, 'fieldOrigins' | 'fieldAuthors'>,
): RowAuthors | undefined {
  const { fieldAuthors } = materialized;
  if (fieldAuthors === undefined) return undefined;
  const paths = Object.keys(materialized.fieldOrigins).sort();
  const by = mainAuthor(paths, fieldAuthors);
  let except: Record<string, string | null> | undefined;
  for (const path of paths) {
    const author = authorAt(fieldAuthors, path);
    if (author === by) continue;
    except ??= {};
    except[path] = author ?? null;
  }
  if (by === undefined) return { except };
  return except ? { by, except } : { by };
}

/**
 * The author the store keeps at a path — its own entry alone, so a
 * field named like an object's built-in reads as any other.
 */
function authorAt(fieldAuthors: Record<string, string>, path: string): string | undefined {
  return Object.hasOwn(fieldAuthors, path) ? fieldAuthors[path] : undefined;
}

/**
 * The user id behind one field of a row, or undefined where the field
 * names nobody. Asked of a leaf path the row shows.
 */
export function rowFieldAuthor(authors: RowAuthors | undefined, path: string): string | undefined {
  if (authors === undefined) return undefined;
  if (authors.except !== undefined && Object.hasOwn(authors.except, path)) return authors.except[path] ?? undefined;
  return authors.by;
}

/** Whoever most fields name — nobody included; a tie goes to a person, and between two people to the lower id. */
function mainAuthor(paths: readonly string[], fieldAuthors: Record<string, string>): string | undefined {
  const counts = new Map<string, number>();
  let named = 0;
  for (const path of paths) {
    const author = authorAt(fieldAuthors, path);
    if (author === undefined) continue;
    named += 1;
    counts.set(author, (counts.get(author) ?? 0) + 1);
  }
  let main: string | undefined;
  let mainCount = paths.length - named;
  for (const [author, count] of counts) {
    if (count > mainCount || (count === mainCount && (main === undefined || author < main))) {
      main = author;
      mainCount = count;
    }
  }
  return main;
}
