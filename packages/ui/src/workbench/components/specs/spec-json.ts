/**
 * A value of a spec's document as JSON, whatever its text is written
 * in: what a card's code view reads. JSON is what a schema and an
 * example are read as wherever they are shown, so one written in YAML
 * reads the same.
 *
 * A schema is read whole (`wholeSchema`): every reference it makes to a
 * part of the same text is followed and that part written in the
 * reference's place, down through what the part names in turn; what the
 * schema says beside a reference stands over what the part says. A
 * reference stays as written where it leads to another file or to
 * nothing, where following it would come back to a part already being
 * read — a schema that names itself — and once a reading has grown past
 * what a view can hold (`MOST_VALUES`).
 *
 * A reference is one only where a schema stands. Under a keyword whose
 * value is data — an example, a default, the values allowed — a mapping
 * that looks like one is what the author wrote, and is kept; under a
 * keyword whose value is a map of names — properties — a name is a
 * name, whatever it spells.
 */

import { isLocalRef, isRecord, type Json, own, pointerTarget, refOf } from './spec-doc-values';

/** How many values one reading writes before the references still to follow stay as written. */
const MOST_VALUES = 20_000;

/** The keywords whose value is data, never a schema. */
const DATA_KEYWORDS: ReadonlySet<string> = new Set(['example', 'examples', 'default', 'enum', 'const']);

/** The keywords whose value is a map of names its author chose, each name a schema's. */
const NAME_MAPS: ReadonlySet<string> = new Set([
  'properties',
  'patternProperties',
  'dependentSchemas',
  '$defs',
  'definitions',
]);

/**
 * A schema with every reference to a part of the same text followed.
 * `from` is the references that lead to the schema itself, where it is
 * a part of the text: met again on the way down, they stay as written.
 */
export function wholeSchema(root: Json, schema: unknown, from: readonly string[] = []): unknown {
  let left = MOST_VALUES;
  const mapping = (value: Json, names: boolean, following: readonly string[]): Json => {
    const ref = names ? undefined : refOf(value);
    if (ref !== undefined) {
      const follows = isLocalRef(ref) && left > 0 && !following.includes(ref);
      const target = follows ? pointerTarget(root, ref) : undefined;
      if (!isRecord(target)) return value;
      const beside = Object.fromEntries(Object.entries(value).filter(([key]) => key !== '$ref'));
      return { ...mapping(target, false, [...following, ref]), ...mapping(beside, false, following) };
    }
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [
        key,
        !names && DATA_KEYWORDS.has(key) ? entry : read(entry, !names && NAME_MAPS.has(key), following),
      ]),
    );
  };
  const read = (value: unknown, names: boolean, following: readonly string[]): unknown => {
    left -= 1;
    if (Array.isArray(value)) return value.map((entry) => read(entry, false, following));
    return isRecord(value) ? mapping(value, names, following) : value;
  };
  return read(schema, false, from);
}

/** A value as the JSON a code view reads; undefined for what JSON has no writing of. */
export function specJson(value: unknown): string | undefined {
  return JSON.stringify(value, null, 2);
}

/** The type a schema says it is of, in a word; several where it says a list of them. */
export function schemaTypeWord(schema: unknown): string | undefined {
  const type = own(schema, 'type');
  if (typeof type === 'string') return type === '' ? undefined : type;
  if (!Array.isArray(type)) return undefined;
  const words = type.filter((word): word is string => typeof word === 'string');
  return words.length > 0 ? words.join(' | ') : undefined;
}
