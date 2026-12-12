/**
 * A parameter and a header as OpenAPI's cards say them: a field by its
 * name, with its schema's type, what the schema says beside it, whether
 * a call must carry it and its description. One written as a reference
 * is read through it and says the reusable part it stands for, with
 * where the reference is written where its holder writes it itself. One
 * its holder writes in place says where its schema's values are written,
 * where its description is, and where it says a call must carry it, for
 * a page that ticks it (`openapi-flags`) — which a parameter carried in
 * the path does not say, the format asking every one of those to be
 * required — and where it says that it is no longer to be used, which
 * every one says. How its value is written out it says beside its type, each
 * after its keyword. One read through a reference, and one an operation
 * takes from its path item, is another part's to change and says no
 * place.
 *
 * The examples a parameter and a header give stand under its line, by
 * their names (`openapi-example-card`); one written in place says where
 * it is written, where the text takes what it does not say yet — its
 * first example. A reusable one's card says its examples under a
 * heading of their own.
 *
 * A part's parameters are one list, each saying where a call carries
 * it — in the path, the query, a cookie, then any other place as the
 * document names it; those carried in a header are a list of their own,
 * under the heading a response's headers have. An operation takes its
 * path item's parameters too, each unless it writes one of the same
 * name and place itself: those stand apart from its own, said as
 * shared. A reference that leads to no parameter in this text is named
 * as written.
 *
 * The two lists a part writes itself say where its parameters are
 * written, each which of them it lists, where the text takes one more
 * there — the list written yet or not: each then stands with no
 * parameter too, as its list's place alone, for a page that writes a
 * first. What a path item shares says no place.
 *
 * Also the cards of the two as reusable parts: what the part says of
 * itself, its schema's fields, and what refers to it.
 */

import {
  deprecatedSaidAt,
  type OpenApiCardReader,
  type OpenApiPartCard,
  schemaSection,
  usedBySection,
} from './openapi-card-readings';
import { EXAMPLES_HEADING, examplesByName, givenExamples } from './openapi-example-card';
import { OPENAPI_EXAMPLE, OPENAPI_EXAMPLES } from './openapi-examples';
import { OPENAPI_REQUIRED } from './openapi-flags';
import { OPENAPI_HEADER_PLACE, OPENAPI_PATH_PLACE } from './openapi-parameters';
import type { OpenApiFollowed } from './openapi-reading';
import { schemaFacts, schemaType } from './schema-fields';
import {
  fieldsSection,
  partsSection,
  plainField,
  type SpecCardFact,
  type SpecCardField,
  type SpecCardHeading,
  type SpecCardNote,
  type SpecCardSection,
} from './spec-card-shapes';
import { isRecord, list, own, text } from './spec-doc-values';
import { heldBy, placeUnder, takesItemAt } from './spec-reading';
import { describedAt, fieldsIfAny, lineFields, standsFor, unread, writtenAt } from './spec-reading-card';

const PARAMETERS_HEADING: SpecCardHeading = { kind: 'label', label: 'parameters' };
const HEADERS_HEADING: SpecCardHeading = { kind: 'label', label: 'headerParameters' };

/** The place whose parameters are a list of their own. */
const HEADER_PLACE = OPENAPI_HEADER_PLACE;
/** The places the one list is read in, in order; any other the document names follows them. */
const LISTED_PLACES: readonly string[] = ['path', 'query', 'cookie'];

const ENTRY_READ: ReadonlySet<string> = new Set([
  'description',
  'schema',
  'deprecated',
  'in',
  OPENAPI_EXAMPLE,
  OPENAPI_EXAMPLES,
]);

/** The keywords a parameter says how its value is written out under. */
const WRITTEN_OUT: readonly string[] = ['style', 'explode'];

/** The schema a parameter or a header is of, and the names it is written under where the entry writes one. */
interface SaidSchema {
  schema: unknown;
  under?: readonly string[];
}

/**
 * The schema a parameter or a header is of: the one it says, the one of
 * the first content type it is offered in, or — in the 2.0 shape — the
 * type it says itself, which is no schema the text writes.
 */
function saidSchema(value: unknown): SaidSchema {
  const schema = own(value, 'schema');
  if (schema !== undefined) return { schema, under: ['schema'] };
  const content = own(value, 'content');
  const [first] = isRecord(content) ? Object.keys(content) : [];
  if (first !== undefined) return { schema: own(own(content, first), 'schema'), under: ['content', first, 'schema'] };
  const declared = text(own(value, 'type'));
  return { schema: declared !== undefined ? { type: declared } : undefined };
}

/** The examples an entry gives, by their names; none where it gives none. */
function exampleSections(reader: OpenApiCardReader, entry: OpenApiFollowed): SpecCardSection[] {
  const given = givenExamples(reader, entry);
  return given.examples.length > 0 ? [examplesByName(given)] : [];
}

/** How an entry says its value is written out, each after its keyword, saying where the entry writes it itself. */
function writtenOutFacts({ reading }: OpenApiCardReader, entry: OpenApiFollowed): SpecCardFact[] {
  return WRITTEN_OUT.flatMap((keyword) => {
    const said = text(own(entry.value, keyword));
    if (said === undefined) return [];
    const at = writtenAt(reading, entry, keyword);
    return [{ keyword, text: said, ...(at !== undefined ? { at } : {}) }];
  });
}

/**
 * Where an entry written in place says a call must carry it, where the
 * text takes the word there and takes it out. None for a parameter
 * carried in the path: the format asks it to be required.
 */
function requiredSaidAt({ reading }: OpenApiCardReader, entry: OpenApiFollowed): readonly string[] | undefined {
  if (text(own(entry.value, 'in')) === OPENAPI_PATH_PLACE) return undefined;
  const at = placeUnder(entry, OPENAPI_REQUIRED);
  return at !== undefined && reading.takesEntryAt(at) ? at : undefined;
}

/**
 * A parameter or a header as a field. One written in place says where
 * its schema's type and what the schema says beside it are written, for
 * a page that writes one anew, where its description is, where it says
 * a call must carry it, and where it is written itself, where the text
 * takes a field under it. The examples it gives stand under it.
 */
function entryField(reader: OpenApiCardReader, name: string, entry: OpenApiFollowed): SpecCardField {
  const { reading, dialect, namesAt } = reader;
  const { schema, under } = saidSchema(entry.value);
  const at = under !== undefined ? placeUnder(entry, ...under) : undefined;
  const written = placeUnder(entry);
  const required = requiredSaidAt(reader, entry);
  const examples = exampleSections(reader, entry);
  return {
    name,
    type: schemaType(dialect, schema, at),
    facts: [...schemaFacts(dialect, schema, at), ...writtenOutFacts(reader, entry)],
    required: own(entry.value, OPENAPI_REQUIRED) === true,
    deprecated: own(entry.value, 'deprecated') === true,
    ...standsFor(reading, entry, namesAt),
    ...describedAt(reading, entry),
    ...(required !== undefined ? { requiredSaidAt: required } : {}),
    ...deprecatedSaidAt(reader, entry),
    ...(written !== undefined && reading.takesFieldsAt(written) ? { at: written } : {}),
    ...(examples.length > 0 ? { sections: examples } : {}),
  };
}

/** The parameters a part writes, by place then by name, and the references among them that lead to none. */
interface Parameters {
  byPlace: Map<string, Map<string, SpecCardField>>;
  unread: SpecCardField[];
}

function parametersOf(reader: OpenApiCardReader, holder: OpenApiFollowed): Parameters {
  const { reading } = reader;
  const parameters: Parameters = { byPlace: new Map(), unread: [] };
  list(own(holder.value, 'parameters')).forEach((raw, index) => {
    const entry = heldBy(holder, reading.follow(raw, [...holder.path, 'parameters', String(index)]));
    const name = text(own(entry.value, 'name'));
    if (name === undefined) {
      const { ref } = standsFor(reading, entry, reader.namesAt);
      if (ref !== undefined) parameters.unread.push(plainField('$ref', { type: [ref] }));
      return;
    }
    const place = text(own(entry.value, 'in')) ?? '';
    const held = parameters.byPlace.get(place) ?? new Map<string, SpecCardField>();
    held.set(name, entryField(reader, name, entry));
    parameters.byPlace.set(place, held);
  });
  return parameters;
}

/**
 * Where a holder writes its list of parameters, where it writes itself
 * and the text takes an item more there, the list written yet or not.
 */
function listAt({ reading }: OpenApiCardReader, holder: OpenApiFollowed): readonly string[] | undefined {
  const at = placeUnder(holder, 'parameters');
  return at !== undefined && takesItemAt(reading, at) ? at : undefined;
}

/**
 * The parameters as their lists: one of those carried anywhere but in a
 * header, each saying its place, then one of those a header carries.
 * `at` is where their list is written, where a page writes one more:
 * each of the two then says it, and stands with no parameter too.
 */
function listSections(
  { byPlace }: Parameters,
  more: { note?: SpecCardNote; at?: readonly string[] } = {},
): SpecCardSection[] {
  const { note, at } = more;
  const others = [...byPlace.keys()].filter((place) => place !== HEADER_PLACE && !LISTED_PLACES.includes(place));
  const listed = [...LISTED_PLACES, ...others].flatMap((place) =>
    [...(byPlace.get(place)?.values() ?? [])].map(
      (field): SpecCardField => (place !== '' ? { ...field, place } : field),
    ),
  );
  const headers = [...(byPlace.get(HEADER_PLACE)?.values() ?? [])];
  const under = (heading: SpecCardHeading, fields: SpecCardField[], carried?: string): SpecCardSection[] => {
    if (fields.length === 0 && at === undefined) return [];
    const section = fieldsSection(
      heading,
      fields,
      at !== undefined ? { itemsAt: at, ...(carried !== undefined ? { carried } : {}) } : {},
    );
    return [note !== undefined ? { ...section, note } : section];
  };
  return [...under(PARAMETERS_HEADING, listed), ...under(HEADERS_HEADING, headers, HEADER_PLACE)];
}

function unreadSection(fields: SpecCardField[]): SpecCardSection[] {
  return fields.length > 0 ? [fieldsSection({ kind: 'text', text: 'parameters' }, fields)] : [];
}

/** The parameters a part writes itself, as their lists. */
export function parameterSections(reader: OpenApiCardReader, holder: OpenApiFollowed): SpecCardSection[] {
  const parameters = parametersOf(reader, holder);
  const at = listAt(reader, holder);
  return [...listSections(parameters, at !== undefined ? { at } : {}), ...unreadSection(parameters.unread)];
}

/** An operation's parameters: its own as their lists, then those its path item shares that it does not write itself. */
export function operationParameterSections(
  reader: OpenApiCardReader,
  operation: OpenApiFollowed,
  pathItem: OpenApiFollowed | undefined,
): SpecCardSection[] {
  const written = parametersOf(reader, operation);
  const at = listAt(reader, operation);
  const lists = listSections(written, at !== undefined ? { at } : {});
  if (pathItem === undefined) return [...lists, ...unreadSection(written.unread)];
  // What its path item shares is the path item's to change.
  const shared = parametersOf(reader, { ...pathItem, ofAnother: true });
  for (const [place, fields] of shared.byPlace) {
    for (const name of written.byPlace.get(place)?.keys() ?? []) fields.delete(name);
  }
  return [
    ...lists,
    ...listSections(shared, { note: 'sharedParameters' }),
    ...unreadSection([...written.unread, ...shared.unread]),
  ];
}

/** The headers a response says, each a field by its name. */
export function headerFields(reader: OpenApiCardReader, holder: OpenApiFollowed): SpecCardField[] {
  const headers = own(holder.value, 'headers');
  if (!isRecord(headers)) return [];
  return Object.keys(headers).map((name) =>
    entryField(
      reader,
      name,
      heldBy(holder, reader.reading.follow(own(headers, name), [...holder.path, 'headers', name])),
    ),
  );
}

/**
 * A reusable parameter's card, and a reusable header's: the place a
 * parameter is carried in as its mark, what it says of itself, where it
 * says that it is no longer to be used, its schema's fields, the
 * examples it gives under their own heading, and what refers to it. What it is offered in by content type reads as the
 * document wrote it.
 */
export const parameterCard: OpenApiPartCard = (reader, base, part, read) => {
  const { reading } = reader;
  const place = text(own(read.value, 'in'));
  const { fields, lines } = unread(reading, read, ENTRY_READ);
  const schema = own(read.value, 'schema');
  const examples = exampleSections(reader, read);
  return {
    ...base,
    ...(place !== undefined ? { chip: place } : {}),
    deprecated: own(read.value, 'deprecated') === true,
    ...deprecatedSaidAt(reader, read),
    ...lineFields(reading, read, ['in']),
    ...describedAt(reading, read),
    sections: [
      ...fieldsIfAny(fields),
      ...(schema !== undefined
        ? [schemaSection(reader, { kind: 'text', text: 'schema' }, schema, placeUnder(read, 'schema'))]
        : []),
      ...(examples.length > 0 ? [partsSection(EXAMPLES_HEADING, examples)] : []),
      ...lines,
      usedBySection(reader, part),
    ],
  };
};
