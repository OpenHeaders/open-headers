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
 * A parameter that is the whole query string of a call, in a text whose
 * parameters can be one (`@openheaders/core/openapi-bodies`), is no
 * name and value of the list: it stands after the list under a heading
 * of its own, the name it goes by its mark, and says what a body does —
 * its own plain facts, then its schema and its examples by content type
 * (`openapi-media-card`), the examples it gives itself after those. An
 * operation that says one takes none from its path item: a call has one
 * query string.
 *
 * The two lists a part writes itself say where its parameters are
 * written, each which of them it lists, where the text takes one more
 * there — the list written yet or not: each then stands with no
 * parameter too, as its list's place alone, for a page that writes a
 * first. What a path item shares says no place.
 *
 * A text that has an operation say its body among its parameters
 * (`@openheaders/core/openapi-bodies`) has those parameters be no name
 * and value of the lists either: they stand after the lists as the
 * call's body, under the heading a body has. One that is the whole of
 * it says its own plain facts, the name it goes by its mark, then its
 * schema once, under the content types the text lists beside it
 * (`openapi-media-card`); those that are the fields of a form stand as
 * fields under those content types, where a page writes one more. An
 * operation takes its path item's too, each unless it says one of the
 * same name itself, and the first whole body stands. In such a text a
 * parameter and a header say their type of themselves: what the type
 * says is written at the entry's own place.
 *
 * Also the cards of the two as reusable parts: what the part says of
 * itself, its schema's fields, and what refers to it. A reusable
 * parameter that is the whole query string says its schema and its
 * examples by content type, as it does where an operation writes it.
 */

import {
  OPENAPI_CONSUMES,
  OPENAPI_FORM_PLACE,
  openApiBodyParameter,
  openApiContentReference,
  openApiTypeSaid,
  openApiWholeQuery,
} from '@openheaders/core/openapi-bodies';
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
import { aspects, contentAspects, listedTypes, SCHEMA_HEADING, schemaSaidOnce } from './openapi-media-card';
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
const QUERY_STRING_HEADING: SpecCardHeading = { kind: 'label', label: 'queryString' };
const HEADERS_HEADING: SpecCardHeading = { kind: 'label', label: 'headerParameters' };
const BODY_HEADING: SpecCardHeading = { kind: 'label', label: 'body' };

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

/** What the card reads of a whole query string beside its own plain facts: its mark, its words, and what it says by content type. */
const WHOLE_QUERY_READ: ReadonlySet<string> = new Set([
  'name',
  'in',
  'description',
  'content',
  OPENAPI_EXAMPLE,
  OPENAPI_EXAMPLES,
]);

/** What the card reads of a parameter that is the whole body of a call beside its own plain facts: its mark, its words, its schema. */
const WHOLE_BODY_READ: ReadonlySet<string> = new Set(['name', 'in', 'description', 'schema']);

/** What a reusable parameter's card reads of one that is the whole query string: what it reads of any, and its content. */
const WHOLE_QUERY_PART_READ: ReadonlySet<string> = new Set([...ENTRY_READ, 'content']);

/** The keywords a parameter says how its value is written out under. */
const WRITTEN_OUT: readonly string[] = ['style', 'explode'];

/** The schema a parameter or a header is of, and the names it is written under where the entry writes one. */
interface SaidSchema {
  schema: unknown;
  under?: readonly string[];
}

/**
 * The schema a parameter or a header is of: the type it says of itself,
 * in a text whose parameters say theirs so — written at the entry's own
 * place, under no name more — the schema it says, or the one of the
 * first content type it is offered in. A content
 * type written as a reference to a reusable one, in a text that keeps
 * them (`@openheaders/core/openapi-bodies`), is read through it: its
 * schema is that part's, written under no names of the entry's.
 */
function saidSchema({ reading }: OpenApiCardReader, entry: OpenApiFollowed): SaidSchema {
  const { value } = entry;
  const ofItself = openApiTypeSaid(reading.bodyRule, value);
  if (ofItself !== undefined) return { schema: ofItself, under: [] };
  const schema = own(value, 'schema');
  if (schema !== undefined) return { schema, under: ['schema'] };
  const content = own(value, 'content');
  const [first] = isRecord(content) ? Object.keys(content) : [];
  if (first !== undefined) {
    const written = own(content, first);
    if (openApiContentReference(reading.bodyRule, written) === undefined) {
      return { schema: own(written, 'schema'), under: ['content', first, 'schema'] };
    }
    return { schema: own(reading.follow(written, [...entry.path, 'content', first]).value, 'schema') };
  }
  return { schema: undefined };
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
  const { schema, under } = saidSchema(reader, entry);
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

/**
 * What a whole query string says by content type, one kind shown at a
 * time: its schema, and its examples — those of its content type, then
 * those it gives itself. The format has it say its value in one content
 * type.
 */
function wholeQueryContent(reader: OpenApiCardReader, entry: OpenApiFollowed): SpecCardSection[] {
  const { schema, examples } = contentAspects(reader, entry, { one: true, examples: givenExamples(reader, entry) });
  return aspects([...schema, ...examples]);
}

/**
 * A parameter that is the whole query string, under the heading it has:
 * the name it goes by as its mark, the reusable part it stands for, its
 * description, its own plain facts, then what it says by content type.
 */
function wholeQuerySection(reader: OpenApiCardReader, entry: OpenApiFollowed): SpecCardSection {
  const { reading } = reader;
  const name = text(own(entry.value, 'name'));
  const { fields, lines } = unread(reading, entry, WHOLE_QUERY_READ);
  return partsSection(QUERY_STRING_HEADING, [...fieldsIfAny(fields), ...wholeQueryContent(reader, entry), ...lines], {
    ...(name !== undefined ? { chips: [name] } : {}),
    ...standsFor(reading, entry, reader.namesAt),
    ...describedAt(reading, entry),
  });
}

/** The parameters that are of a call's body: those that are the whole of it, and the fields of its form by their names. */
interface BodySaid {
  whole: OpenApiFollowed[];
  fields: Map<string, OpenApiFollowed>;
}

/**
 * The parameters a part writes, by place then by name, those that are
 * the whole query string, those that are of the call's body, and the
 * references among them that lead to none.
 */
interface Parameters {
  byPlace: Map<string, Map<string, SpecCardField>>;
  whole: SpecCardSection[];
  body: BodySaid;
  unread: SpecCardField[];
}

function parametersOf(reader: OpenApiCardReader, holder: OpenApiFollowed): Parameters {
  const { reading } = reader;
  const parameters: Parameters = {
    byPlace: new Map(),
    whole: [],
    body: { whole: [], fields: new Map() },
    unread: [],
  };
  list(own(holder.value, 'parameters')).forEach((raw, index) => {
    const entry = heldBy(holder, reading.follow(raw, [...holder.path, 'parameters', String(index)]));
    if (openApiWholeQuery(reading.bodyRule, entry.value)) {
      parameters.whole.push(wholeQuerySection(reader, entry));
      return;
    }
    const ofBody = openApiBodyParameter(reading.bodyRule, entry.value);
    if (ofBody === 'whole') {
      parameters.body.whole.push(entry);
      return;
    }
    const name = text(own(entry.value, 'name'));
    if (name === undefined) {
      const { ref } = standsFor(reading, entry, reader.namesAt);
      if (ref !== undefined) parameters.unread.push(plainField('$ref', { type: [ref] }));
      return;
    }
    if (ofBody === 'field') {
      parameters.body.fields.set(name, entry);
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
 * header, each saying its place, then what is the whole query string,
 * then one of those a header carries. `at` is where their list is
 * written, where a page writes one more: each of the two lists then
 * says it, and stands with no parameter too.
 */
function listSections(
  { byPlace, whole }: Parameters,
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
  return [
    ...under(PARAMETERS_HEADING, listed),
    ...whole.map((section) => (note !== undefined ? { ...section, note } : section)),
    ...under(HEADERS_HEADING, headers, HEADER_PLACE),
  ];
}

function unreadSection(fields: SpecCardField[]): SpecCardSection[] {
  return fields.length > 0 ? [fieldsSection({ kind: 'text', text: 'parameters' }, fields)] : [];
}

/**
 * The body a call carries, as the parameters that are of it say it,
 * under the heading a body has; none where no parameter is of one. The
 * first that is the whole of it stands: its own plain facts, the name
 * it goes by its mark, then its schema once under the content types the
 * text lists for it. With none, the fields of a form stand under those
 * content types. `operation` is what lists the content types of its
 * own — none for a part that is no operation — and `at` where the list
 * of parameters is written, where a page writes a field more into it.
 */
function bodySections(
  reader: OpenApiCardReader,
  operation: OpenApiFollowed | undefined,
  { whole: [whole], fields }: BodySaid,
  at: readonly string[] | undefined,
): SpecCardSection[] {
  const { reading } = reader;
  const types = listedTypes(reader, operation, OPENAPI_CONSUMES);
  const under = (said: SpecCardSection) => aspects([partsSection(SCHEMA_HEADING, [said])]);
  if (whole !== undefined) {
    const name = text(own(whole.value, 'name'));
    const { fields: facts, lines } = unread(reading, whole, WHOLE_BODY_READ);
    const schema = schemaSaidOnce(reader, types, own(whole.value, 'schema'), placeUnder(whole, 'schema'));
    return [
      partsSection(BODY_HEADING, [...fieldsIfAny(facts), ...under(schema), ...lines], {
        ...(name !== undefined ? { chips: [name] } : {}),
        ...standsFor(reading, whole, reader.namesAt),
        ...describedAt(reading, whole),
      }),
    ];
  }
  if (fields.size === 0) return [];
  const listed = [...fields].map(([name, entry]) => entryField(reader, name, entry));
  const form = fieldsSection(types, listed, at !== undefined ? { itemsAt: at, carried: OPENAPI_FORM_PLACE } : {});
  return [partsSection(BODY_HEADING, under({ ...form, entry: true }))];
}

/** The parameters a part writes itself, as their lists, then the body those that are of one say. */
export function parameterSections(reader: OpenApiCardReader, holder: OpenApiFollowed): SpecCardSection[] {
  const parameters = parametersOf(reader, holder);
  const at = listAt(reader, holder);
  return [
    ...listSections(parameters, at !== undefined ? { at } : {}),
    ...unreadSection(parameters.unread),
    ...bodySections(reader, undefined, parameters.body, at),
  ];
}

/**
 * An operation's parameters: its own as their lists, then those its
 * path item shares that it does not write itself, then the body those
 * of either that are of one say.
 */
export function operationParameterSections(
  reader: OpenApiCardReader,
  operation: OpenApiFollowed,
  pathItem: OpenApiFollowed | undefined,
): SpecCardSection[] {
  const written = parametersOf(reader, operation);
  const at = listAt(reader, operation);
  const lists = listSections(written, at !== undefined ? { at } : {});
  if (pathItem === undefined) {
    return [...lists, ...unreadSection(written.unread), ...bodySections(reader, operation, written.body, at)];
  }
  // What its path item shares is the path item's to change.
  const shared = parametersOf(reader, { ...pathItem, ofAnother: true });
  for (const [place, fields] of shared.byPlace) {
    for (const name of written.byPlace.get(place)?.keys() ?? []) fields.delete(name);
  }
  // A call has one query string: an operation that says it takes none from its path item.
  if (written.whole.length > 0) shared.whole = [];
  const body: BodySaid = {
    whole: [...written.body.whole, ...shared.body.whole],
    fields: new Map([...shared.body.fields, ...written.body.fields]),
  };
  return [
    ...lists,
    ...listSections(shared, { note: 'sharedParameters' }),
    ...unreadSection([...written.unread, ...shared.unread]),
    ...bodySections(reader, operation, body, at),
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
  const whole = openApiWholeQuery(reading.bodyRule, read.value);
  const { fields, lines } = unread(reading, read, whole ? WHOLE_QUERY_PART_READ : ENTRY_READ);
  const schema = own(read.value, 'schema');
  // The examples a whole query string gives itself stand among those of its content type.
  const examples = whole ? [] : exampleSections(reader, read);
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
      ...(whole ? wholeQueryContent(reader, read) : []),
      ...(examples.length > 0 ? [partsSection(EXAMPLES_HEADING, examples)] : []),
      ...lines,
      usedBySection(reader, part),
    ],
  };
};
