/**
 * What a card says of a schema read through its document's reader
 * (`spec-reading`), said once for each format's cards
 * (`asyncapi-card`, `openapi-card`): a reusable schema's own card, and
 * a map of named entries that speak in a schema's keywords, and the
 * schema one such entry says under a key of its own.
 *
 * Which reference is a part of the text, which keywords a field says
 * beside its type and where the text takes a value anew are the
 * format's to say (`SchemaDialect`). What refers to a schema is its
 * format's cards' to say too: a format draws a part that refers in its
 * own way.
 */

import {
  type SchemaDialect,
  schemaDeprecatedAt,
  schemaFacts,
  schemaFieldsRead,
  schemaOwnFields,
  schemaType,
} from './schema-fields';
import {
  factsSection,
  factText,
  fieldsSection,
  plainField,
  type SpecCardBody,
  type SpecCardField,
} from './spec-card-shapes';
import { isRecord, own, refOf, text, valueAt } from './spec-doc-values';
import { heldBy, placeUnder, type SpecFollowed, type SpecPart, type SpecReading } from './spec-reading';
import { described, describedAt, namePart } from './spec-reading-card';

/**
 * What an entry says in the schema it writes under a key of its own:
 * the schema's type, and what it says beside it. Each says where it is
 * written, for a page that writes it anew, where the entry writes the
 * schema itself; one read through a reference is another part's to
 * change and says no place.
 */
function saidInSchema(
  reading: SpecReading,
  dialect: SchemaDialect,
  entry: SpecFollowed,
  schemaKey: string,
): Pick<SpecCardField, 'type' | 'facts'> {
  const schema = own(entry.value, schemaKey);
  const held = heldBy(entry, reading.follow(schema, [...entry.path, schemaKey]));
  const at = placeUnder(held);
  return { type: schemaType(dialect, schema, at), facts: schemaFacts(dialect, held.value, at) };
}

/**
 * The schema an entry says under a key of its own, as one field under
 * that key; none where the entry says no schema.
 */
export function schemaKeyField(
  reading: SpecReading,
  dialect: SchemaDialect,
  entry: SpecFollowed,
  schemaKey: string,
): SpecCardField[] {
  if (own(entry.value, schemaKey) === undefined) return [];
  return [plainField(schemaKey, saidInSchema(reading, dialect, entry, schemaKey))];
}

/**
 * A map of named entries that each say a default, allowed values or
 * examples — a server's variables, a channel's parameters. An entry
 * says them itself, or — where its format has it say a schema under a
 * key of its own (`schemaKey`) — in that schema, whose type it then
 * says too, each where it is written.
 */
export function namedFields(
  reading: SpecReading,
  dialect: SchemaDialect,
  read: SpecFollowed,
  keyword: string,
  schemaKey: string | null = null,
): SpecCardField[] {
  const entries = own(read.value, keyword);
  if (!isRecord(entries)) return [];
  return Object.entries(entries).map(([name, raw]) => {
    const entry = heldBy(read, reading.follow(raw, [...read.path, keyword, name]));
    const location = text(own(entry.value, 'location'));
    const said =
      schemaKey === null
        ? { type: [], facts: schemaFacts(dialect, entry.value) }
        : saidInSchema(reading, dialect, entry, schemaKey);
    return plainField(name, {
      type: entry.ref !== undefined ? [namePart(reading, entry.ref)] : said.type,
      facts: [...said.facts, ...(location !== undefined ? [{ keyword: 'location', text: location }] : [])],
      ...described(entry.value),
    });
  });
}

/**
 * A reusable schema's card, before what refers to it: its type as its
 * mark, what it says beside it as its quiet line — both as fields too —
 * its description, and its fields; where it says that it is no longer
 * to be used, where its format's reader says the text takes the word.
 */
export function schemaPartCard(
  reading: SpecReading,
  dialect: SchemaDialect,
  base: SpecCardBody,
  part: SpecPart,
  read: SpecFollowed,
): SpecCardBody {
  const written = valueAt(reading.root, part.path);
  const named = refOf(written) !== undefined;
  // What a schema read through a reference says is that schema's to change; the reference is this part's own.
  const at = placeUnder(read);
  const type = schemaType(dialect, written, named ? part.path : undefined);
  const facts = schemaFacts(dialect, read.value);
  const { fields, keyword } = schemaFieldsRead(dialect, read.value, at);
  const said = schemaOwnFields(dialect, read.value, at);
  // Properties stand under their keyword, apart from what the schema says of itself; an array's items are one such value.
  const of = { of: named ? type : [] };
  const listed =
    fields.length > 0 && keyword !== 'properties'
      ? factsSection(null, fields, of)
      : fieldsSection(fields.length > 0 ? { kind: 'text', text: keyword } : null, fields, of);
  return {
    ...base,
    ...(!named && type.length > 0 ? { chip: type.map((run) => run.text).join('') } : {}),
    deprecated: own(read.value, 'deprecated') === true,
    ...schemaDeprecatedAt(dialect, written, at),
    ...(facts.length > 0 ? { subtitle: facts.map(factText).join(' · ') } : {}),
    ...(said.length > 0 ? { lineFields: said } : {}),
    ...describedAt(reading, read),
    sections: fields.length > 0 || named ? [listed] : [],
  };
}
