/**
 * What OpenAPI's cards say alike, whatever part a card is of: the
 * reader a card reads through, with the format's dialect of a schema;
 * a schema under a heading; how a call may sign in; the tags a part
 * names; what refers to a reusable part.
 *
 * A scheme and a tag are named by their names, never by a reference: a
 * name leads to its part where the document lists one by that name.
 * What a list of requirements says is `openapi-security`'s: its ways,
 * each the schemes it needs together, and for an operation whose its
 * ways are — the document's, its own, or none — and where its own list
 * is written, where the text takes one. An operation's tags say
 * where their list is written (`openapi-tags`), and so does an
 * operation that names none yet.
 *
 * A schema the card's part writes itself says where its plain values
 * are written (`schema-fields`): a field's type and what it says beside
 * it, its description, the list that names the fields it requires and
 * the list of the values it allows, each where the text takes one anew;
 * a field says where it is written itself, where the text takes a
 * keyword more under it, and where it says that it is no longer to be
 * used, where the text takes that word. What a field says beside its
 * type is what a JSON Schema says there (`schema-keywords`), in every
 * version's text.
 * A reusable schema's card says so, and so does the card of whatever
 * writes a schema in place: a parameter and a header, a body under a
 * content type — a reusable part's, and those an operation writes under
 * itself, down through its responses and its callbacks. An entry read
 * through a reference on the way is another part's to change, and so is
 * the schema under it (`heldBy`): a response an operation names says
 * its schema's places in its own card alone.
 *
 * A reference a part writes itself says where it is written, where the
 * text writes it as a plain value and the format names parts of a kind
 * there (`openapi-relations`): a schema a type names, the schema a body
 * is of, and the reusable part an entry stands for (`namesAt`) — a
 * content type among them, in a text that keeps reusable ones.
 *
 * A holder that writes itself says where it writes an entry under names
 * of its own, where the text takes that entry anew whole and takes it
 * out (`entryAt`), and where it writes the map of the entries it lists
 * under a keyword, where the text takes one more there (`entriesAt`).
 */

import { OPENAPI_DEPRECATED, openApiFlagAt } from './openapi-flags';
import { openApiPartLink } from './openapi-links';
import type { OpenApiFollowed, OpenApiPart, OpenApiReading } from './openapi-reading';
import { openApiNamesIn } from './openapi-relations';
import { openApiSchemaAllowsAt, openApiSchemaAt, openApiSchemaRequiresAt } from './openapi-schemas';
import { openApiSecurityWays, openApiSignIn, openApiSignInAt } from './openapi-security';
import { OPENAPI_VERSION_KEY, openApiSharedSchemaAt } from './openapi-shared-schemas';
import { openApiTagListed, openApiTagsAt } from './openapi-tags';
import { type SchemaDialect, schemaFields, schemaOwnFields, schemaType } from './schema-fields';
import { SCHEMA_FACTS } from './schema-keywords';
import {
  codeSection,
  factsSection,
  fieldsSection,
  linksSection,
  plainField,
  readingsSection,
  type SpecCardBody,
  type SpecCardField,
  type SpecCardHeading,
  type SpecCardLink,
  type SpecCardSection,
  type SpecCardTypePart,
  waysSection,
} from './spec-card-shapes';
import { isLocalRef, isRecord, list, own, pointerSegments, refOf, text } from './spec-doc-values';
import { schemaTypeWord, specJson, wholeSchema } from './spec-json';
import { placeUnder, takesEntriesAt } from './spec-reading';
import { namePart } from './spec-reading-card';

export interface OpenApiCardReader {
  reading: OpenApiReading;
  dialect: SchemaDialect;
  /**
   * Whether the text writes at a place a reference a page can write
   * anew by itself, to name another reusable part of its kind.
   */
  namesAt: (at: readonly string[]) => boolean;
}

/** The card of one kind of part; `base` is what the outline gave it, with the part it stands for. */
export type OpenApiPartCard = (
  reader: OpenApiCardReader,
  base: SpecCardBody,
  part: OpenApiPart,
  read: OpenApiFollowed,
) => SpecCardBody;

export function openApiCardReader(reading: OpenApiReading): OpenApiCardReader {
  const namesAt = (at: readonly string[]) =>
    openApiNamesIn(reading, at) !== null && reading.plainKindAt(at) === 'string';
  return {
    reading,
    namesAt,
    dialect: {
      root: reading.root,
      refPart: (ref) => namePart(reading, ref),
      facts: SCHEMA_FACTS,
      writesAt: (at) => reading.plainKindAt(at) !== null,
      requiresAt: (at) => openApiSchemaRequiresAt(at) && reading.takesWordsAt(at),
      allowsAt: (at) => openApiSchemaAllowsAt(at) && reading.plainItemsAt(at) !== null,
      describesAt: (at) => reading.takesTextAt(at),
      takesAt: (at) => openApiSchemaAt(at) && reading.takesFieldsAt(at),
      namesAt,
      deprecatesAt: (at) => openApiFlagAt(at) && reading.takesEntryAt(at),
    },
  };
}

/**
 * Where a holder writes an entry under names of its own, where it
 * writes itself and the text takes that entry written anew whole, and
 * taken out (`takesEntryAt`).
 */
export function entryAt(
  { reading }: OpenApiCardReader,
  holder: OpenApiFollowed,
  ...names: string[]
): readonly string[] | undefined {
  const at = placeUnder(holder, ...names);
  return at !== undefined && reading.takesEntryAt(at) ? at : undefined;
}

/**
 * Where a part that writes itself says that it is no longer to be used
 * (`openapi-flags`), where the text takes the word there and takes it
 * out, for a page that ticks it: an operation, a parameter, a header.
 * A schema's is its dialect's to say (`deprecatesAt`).
 */
export function deprecatedSaidAt(
  reader: OpenApiCardReader,
  read: OpenApiFollowed,
): Pick<SpecCardBody, 'deprecatedSaidAt'> {
  const at = entryAt(reader, read, OPENAPI_DEPRECATED);
  return at !== undefined ? { deprecatedSaidAt: at } : {};
}

/**
 * Where a holder writes the map of the entries it lists under a
 * keyword — its content types, its headers, its examples — where it
 * writes itself and the text takes an entry more there, the map written
 * yet or not.
 */
export function entriesAt(
  { reading }: OpenApiCardReader,
  holder: OpenApiFollowed,
  keyword: string,
): readonly string[] | undefined {
  const at = placeUnder(holder, keyword);
  return at !== undefined && takesEntriesAt(reading, at) ? at : undefined;
}

/** What a schema's type is said to be beside a heading, where it says one. */
function typed(schema: unknown): Pick<SpecCardSection, 'typed'> {
  const word = schemaTypeWord(schema);
  return word !== undefined ? { typed: word } : {};
}

/**
 * A schema written as a reference to a schema the text holds: that
 * schema's JSON, whole, under the note that it is defined there, with
 * its name as what the section stands for — which says where the
 * reference is written, where the card's part writes it itself. Null
 * for any other schema, and for a reference that leads to no schema of
 * this text.
 */
function referencedSchema(
  { reading, dialect }: OpenApiCardReader,
  heading: SpecCardHeading | null,
  schema: unknown,
  at: readonly string[] | undefined,
): SpecCardSection | null {
  const ref = refOf(schema);
  if (ref === undefined || !isLocalRef(ref)) return null;
  if (reading.partAt(pointerSegments(ref)) === undefined) return null;
  const whole = wholeSchema(reading.root, schema);
  const json = refOf(whole) === undefined ? specJson(whole) : undefined;
  if (json === undefined) return null;
  const [name] = schemaType(dialect, schema, at);
  return {
    ...codeSection(heading, json, 'json'),
    note: 'definedByReference',
    ...(name !== undefined ? { ref: name } : {}),
    ...typed(whole),
  };
}

/**
 * What a card reads of a schema under a heading: its type, or the
 * schema it names, beside the heading and its fields under it. One with
 * no field says itself under the heading instead — its type and what it
 * says beside it, each under its keyword — and the type stands beside
 * the heading only where the schema writes none of its own.
 */
function readSchema(
  { dialect }: OpenApiCardReader,
  heading: SpecCardHeading | null,
  schema: unknown,
  at: readonly string[] | undefined,
): SpecCardSection {
  const type = schemaType(dialect, schema, refOf(schema) !== undefined ? at : undefined);
  const fields = schemaFields(dialect, schema, at);
  if (fields.length > 0) return fieldsSection(heading, fields, { of: type });
  const said = schemaOwnFields(dialect, schema, at);
  return factsSection(heading, said, { of: said.some((field) => field.name === 'type') ? [] : type });
}

/**
 * A schema under a heading. `at` is where the schema is written, given
 * where the card's part writes it itself: its plain values then say
 * their places, for a page that writes one anew, and a schema written
 * as a reference says where that is written. A name a field of it says
 * again is the field's to write. With no heading it stands under its
 * holder's.
 *
 * A schema that is a reference to one the text holds is that schema's
 * to say: it reads as that schema's JSON (`referencedSchema`). One
 * written where it stands is read two ways: as its JSON, whole, and as
 * what the card reads of it (`readSchema`), where a page writes it —
 * and says where it is written, where a page writes a reference to a
 * reusable schema in its place (`sharedAt`).
 * What is no schema at all — nothing, or a reference that leads
 * nowhere in this text — reads as the card reads it alone.
 */
export function schemaSection(
  reader: OpenApiCardReader,
  heading: SpecCardHeading | null,
  schema: unknown,
  at?: readonly string[],
): SpecCardSection {
  const referenced = referencedSchema(reader, heading, schema, at);
  if (referenced !== null) return referenced;
  const json =
    isRecord(schema) && refOf(schema) === undefined ? specJson(wholeSchema(reader.reading.root, schema)) : undefined;
  if (json === undefined) return readSchema(reader, heading, schema, at);
  const read = [readSchema(reader, null, schema, at)];
  return { ...readingsSection(heading, json, read, sharedAt(reader, at)), ...typed(schema) };
}

/**
 * Where a schema written where it stands is written, where a page can
 * write a reference to a reusable schema in its place: a part's own
 * schema (`openapi-shared-schemas`), of a text that keeps its reusable
 * schemas under `components`, where the text takes the entry written
 * anew whole.
 */
function sharedAt({ reading }: OpenApiCardReader, at: readonly string[] | undefined): readonly string[] | undefined {
  if (at === undefined || !openApiSharedSchemaAt(at)) return undefined;
  if (own(reading.root, OPENAPI_VERSION_KEY) === undefined) return undefined;
  return reading.takesEntryAt(at) ? at : undefined;
}

const AUTHORIZATION: SpecCardHeading = { kind: 'label', label: 'authorization' };
/** The outline key of the document's own list of requirements: its section's name (`openapi-part-keys`). */
const DOCUMENT_SECURITY = 'security';

/** The ways a list of requirements accepts, under the heading a call's sign-in has; none for a list that accepts no way. */
export function authorizationSection({ reading }: OpenApiCardReader, security: unknown): SpecCardSection[] {
  const ways = openApiSecurityWays(reading, security);
  return ways.length > 0 ? [waysSection(AUTHORIZATION, ways)] : [];
}

/**
 * How a call of an operation may sign in, under the same heading: its
 * ways, and whose they are. The document's lead to the document's own
 * list, where the text holds it; an operation that asks for none says
 * so with no way under it. An operation that writes itself says where
 * its own list is written, where the text takes one written there, for
 * a page that says anew whose its ways are; its own ways then say
 * where each is written, for a page that changes a way's schemes. No
 * section stands where no way is read, none is said to be asked, and
 * the text takes no list there.
 */
export function signInSection({ reading }: OpenApiCardReader, operation: OpenApiFollowed): SpecCardSection[] {
  const place = placeUnder(operation, 'security');
  const listAt = place !== undefined && openApiSignInAt(place) ? place : undefined;
  const { whose, ways } = openApiSignIn(reading, operation.value, listAt);
  const at = listAt !== undefined && reading.takesEntryAt(listAt) ? listAt : undefined;
  if (whose !== 'none' && ways.length === 0 && at === undefined) return [];
  const leads = whose === 'document' && reading.security.length > 0;
  return [
    waysSection(AUTHORIZATION, ways, {
      whose,
      ...(leads ? { documentKey: DOCUMENT_SECURITY } : {}),
      ...(at !== undefined ? { at } : {}),
    }),
  ];
}

/** The tags a part names, each by its name: one the document lists leads to it and says its description. */
export function tagNames(reading: OpenApiReading, read: OpenApiFollowed): SpecCardTypePart[] {
  return list(own(read.value, 'tags')).flatMap((entry): SpecCardTypePart[] => {
    const name = text(entry);
    if (name === undefined) return [];
    const listed = openApiTagListed(reading, name);
    return [
      {
        text: name,
        ...(listed !== undefined ? { outlineKey: listed.outlineKey } : {}),
        ...(listed?.description !== undefined ? { detail: listed.description } : {}),
      },
    ];
  });
}

/**
 * The tags a part names, as one field of their names. A part that
 * writes its tags itself says where their list is written, where the
 * text takes a word there, for a page that adds a tag and takes one;
 * one that names none yet is then the list's place alone.
 */
export function tagsField({ reading }: OpenApiCardReader, read: OpenApiFollowed): SpecCardField[] {
  const type = tagNames(reading, read);
  const at = placeUnder(read, 'tags');
  const listAt = at !== undefined && openApiTagsAt(at) && reading.takesWordsAt(at) ? at : undefined;
  if (type.length === 0 && listAt === undefined) return [];
  return [plainField('tags', { type, marks: true, ...(listAt !== undefined ? { listAt } : {}) })];
}

/** What refers to a reusable part; the section stands, empty, where nothing does. */
export function usedBySection({ reading }: OpenApiCardReader, part: OpenApiPart): SpecCardSection {
  const links = reading
    .usesOf(part)
    .map((use): SpecCardLink => (use.part !== undefined ? openApiPartLink(reading, use.part) : { label: use.name }));
  return linksSection({ kind: 'label', label: 'usedBy' }, links);
}
