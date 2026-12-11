/**
 * What a request and a response carry, as OpenAPI's cards say it: a
 * body's schema under each content type it is offered in, the examples a
 * content type gives, a response's headers and its links. They are the
 * kinds of thing one entry says, so they stand in for one another, and
 * so do the examples of one content type by their names, and an
 * operation's responses by their status (`alternatives`). The content
 * types stand one under another, under the schema and under the
 * examples, each an entry under its name (`entry`) with the type of
 * its schema in a word. A response says its status again on a line of
 * its own (`keyed`); one its operation writes itself says where it is
 * written, where the text takes another status for it and where it
 * takes the response out — an operation's only response stays — and
 * the responses together say where their map is written, where the
 * text takes one more. So do a body's content types, on the section
 * that lists their schemas, and a response's headers, each where what
 * holds them writes itself: the map may not be written yet, and the
 * section then stands as its place alone, for a page that writes a
 * first. A body and a response an operation writes in place say where
 * their description is written, as a part does.
 *
 * A request body and a response are no parts of the document where an
 * operation writes them: its card says each under a heading of its own,
 * with sections of its own. One written as a reference is read through
 * it and says the reusable part it stands for, with where the reference
 * is written where its holder writes it itself; what is read under it
 * is that part's to change, and is said so at every step down
 * (`heldBy`).
 *
 * An example is its value, read as JSON whatever the text is written
 * in. One a content type writes itself says where that value is
 * written, where the text takes it anew whole, and where its own entry
 * is, where the text takes it out; one named by a reference says that
 * it is defined there. One a content type names says where the text
 * takes another name for it too, and one it writes in place where its
 * summary is written and where it takes what it does not say yet. The
 * examples a content type names say where
 * their map is written, where the text takes one more under a name —
 * also for a content type that gives none yet, or its one with no name
 * (`openapi-examples`): the content type then stands among the
 * examples all the same. A link says the
 * operation it leads to — by its id, or by where it is written — as a
 * name that leads there, and what it passes on.
 *
 * Also the cards of the reusable parts that are these: a response, a
 * request body, an example, a link — each with what refers to it.
 */

import { type OpenApiCardReader, type OpenApiPartCard, schemaSection, usedBySection } from './openapi-card-readings';
import { OPENAPI_EXAMPLE, OPENAPI_EXAMPLES } from './openapi-examples';
import { openApiOperationOf } from './openapi-links';
import { headerFields } from './openapi-parameter-card';
import { openApiComponentGroupKey } from './openapi-part-keys';
import type { OpenApiFollowed } from './openapi-reading';
import {
  alternativesSection,
  codeSection,
  factsSection,
  fieldsSection,
  partsSection,
  plainField,
  type SpecCardField,
  type SpecCardHeading,
  type SpecCardSection,
  type SpecCardTypePart,
} from './spec-card-shapes';
import { isLocalRef, isRecord, own, pointerSegments, resolved, text } from './spec-doc-values';
import { schemaTypeWord, specJson } from './spec-json';
import { heldBy, placeUnder, takesEntriesAt } from './spec-reading';
import { described, describedAt, fieldsIfAny, groupHeading, standsFor, unread, writtenAt } from './spec-reading-card';

const EXAMPLE_HEADING: SpecCardHeading = { kind: 'label', label: 'example' };
const SCHEMA_HEADING: SpecCardHeading = { kind: 'label', label: 'schema' };
const EXAMPLES_HEADING = groupHeading(openApiComponentGroupKey('examples'), 'examples');
const HEADERS_HEADING: SpecCardHeading = { kind: 'label', label: 'headerParameters' };

const MEDIA_READ: ReadonlySet<string> = new Set(['schema', 'example', 'examples']);
const EXAMPLE_READ: ReadonlySet<string> = new Set(['description', 'value']);
/** An example a content type names says its summary under its heading. */
const NAMED_EXAMPLE_READ: ReadonlySet<string> = new Set([...EXAMPLE_READ, 'summary']);
const BODY_READ: ReadonlySet<string> = new Set(['description', 'content']);
const RESPONSE_READ: ReadonlySet<string> = new Set(['description', 'headers', 'content', 'links', 'schema']);
const LINK_READ: ReadonlySet<string> = new Set(['description', 'operationId', 'operationRef']);

/** A value an entry says under a keyword, as JSON; undefined where it says none. */
function saidJson(entry: OpenApiFollowed, keyword: string): string | undefined {
  return specJson(own(entry.value, keyword));
}

/**
 * Where a holder writes an entry under names of its own, where it
 * writes itself and the text takes that entry written anew whole, and
 * taken out (`takesEntryAt`).
 */
function entryAt(
  { reading }: OpenApiCardReader,
  holder: OpenApiFollowed,
  ...names: string[]
): readonly string[] | undefined {
  const at = placeUnder(holder, ...names);
  return at !== undefined && reading.takesEntryAt(at) ? at : undefined;
}

/**
 * An example's value under a heading, read as the JSON it is. `at` is
 * where the value is written, given where a page writes it anew.
 */
function exampleValue(heading: SpecCardHeading, json: string, at?: readonly string[]): SpecCardSection {
  return { ...codeSection(heading, json, 'json'), ...(at !== undefined ? { at } : {}) };
}

/**
 * The examples a content type gives: the one it writes itself, under
 * the heading an example has, then each it names, under its name. One
 * the content type writes itself says where its entry is written, and
 * where its value is where it says one in place; one it names by a
 * reference says that it is defined there, and its value is that
 * part's to change. One it names says where its name is written, and
 * one it writes in place its summary's place and its own.
 */
function exampleSections(reader: OpenApiCardReader, media: OpenApiFollowed): SpecCardSection[] {
  const { reading } = reader;
  const sections: SpecCardSection[] = [];
  const single = saidJson(media, OPENAPI_EXAMPLE);
  if (single !== undefined) {
    const at = entryAt(reader, media, OPENAPI_EXAMPLE);
    sections.push({ ...exampleValue(EXAMPLE_HEADING, single, at), ...(at !== undefined ? { writtenAt: at } : {}) });
  }
  const examples = own(media.value, OPENAPI_EXAMPLES);
  if (!isRecord(examples)) return sections;
  for (const name of Object.keys(examples)) {
    const example = heldBy(media, reading.follow(own(examples, name), [...media.path, OPENAPI_EXAMPLES, name]));
    const json = saidJson(example, 'value');
    const summary = text(own(example.value, 'summary'));
    const heading: SpecCardHeading = { kind: 'text', text: name };
    const taken = entryAt(reader, media, OPENAPI_EXAMPLES, name);
    const named = placeUnder(media, OPENAPI_EXAMPLES, name);
    const summaryAt = summary !== undefined ? writtenAt(reading, example, 'summary') : undefined;
    const moreAt = placeUnder(example);
    sections.push({
      // One that says no value — one kept at an address — says what it does write.
      ...(json !== undefined
        ? exampleValue(heading, json, entryAt(reader, example, 'value'))
        : factsSection(heading, unread(reading, example, NAMED_EXAMPLE_READ).fields)),
      ...standsFor(reading, example, reader.namesAt),
      ...(json !== undefined && example.ref !== undefined ? { note: 'definedByReference' as const } : {}),
      ...(summary !== undefined ? { summary } : {}),
      ...(summaryAt !== undefined ? { summaryAt } : {}),
      ...(moreAt !== undefined ? { moreAt } : {}),
      ...(named !== undefined && reading.takesNameAt(named) ? { headingAt: named } : {}),
      ...(taken !== undefined ? { writtenAt: taken } : {}),
    });
  }
  return sections;
}

/**
 * Where a content type writes the map of the examples it names, where
 * it writes itself and the text takes one more under it, the map
 * written yet or not. One that gives its one example with no name takes
 * a named one only where the text takes that one written anew, under a
 * name of its own; one that gives them both ways takes none.
 */
function examplesAt(reader: OpenApiCardReader, media: OpenApiFollowed): readonly string[] | undefined {
  const at = entriesAt(reader, media, OPENAPI_EXAMPLES);
  if (at === undefined || own(media.value, OPENAPI_EXAMPLE) === undefined) return at;
  if (own(media.value, OPENAPI_EXAMPLES) !== undefined) return undefined;
  return entryAt(reader, media, OPENAPI_EXAMPLE) !== undefined ? at : undefined;
}

/**
 * A content type a holder offers a body in: the entry written under it,
 * and what its section says as one entry of the holder's content — its
 * name as a label, which says where the entry is written, where the
 * holder writes it itself and the text takes another name for it, and
 * the type of its schema in a word.
 */
interface Media {
  entry: OpenApiFollowed;
  heading: SpecCardHeading;
  said: Pick<SpecCardSection, 'headingAt' | 'entry' | 'typed'>;
}

function mediaOf({ reading }: OpenApiCardReader, holder: OpenApiFollowed): Media[] {
  const content = own(holder.value, 'content');
  if (!isRecord(content)) return [];
  return Object.keys(content).map((mediaType) => {
    const at = placeUnder(holder, 'content', mediaType);
    const entry = heldBy(holder, reading.follow(own(content, mediaType), [...holder.path, 'content', mediaType]));
    const type = schemaTypeWord(resolved(reading.root, own(entry.value, 'schema')).value);
    return {
      entry,
      heading: { kind: 'text', text: mediaType },
      said: {
        entry: true,
        ...(at !== undefined && reading.takesNameAt(at) ? { headingAt: at } : {}),
        ...(type !== undefined ? { typed: type } : {}),
      },
    };
  });
}

/**
 * A body's schema under its content type. A schema written in place
 * says where, for a page that writes its values anew. What else the
 * content type says stands under the schema, as written.
 */
function mediaSchema(reader: OpenApiCardReader, { entry, heading, said }: Media): SpecCardSection {
  const schema = own(entry.value, 'schema');
  const at = placeUnder(entry, 'schema');
  const { lines } = unread(reader.reading, entry, MEDIA_READ);
  if (lines.length === 0) return { ...schemaSection(reader, heading, schema, at), ...said };
  return { ...partsSection(heading, [schemaSection(reader, null, schema, at), ...lines]), ...said };
}

/** What a body says by content type, a kind of thing apart: its schema under every type, the examples of each type that gives one. */
interface ContentAspects {
  schema: SpecCardSection[];
  examples: SpecCardSection[];
}

/**
 * Where a holder writes the map of the entries it lists under a
 * keyword — its content types, its headers — where it writes itself
 * and the text takes an entry more there, the map written yet or not.
 */
function entriesAt(
  { reading }: OpenApiCardReader,
  holder: OpenApiFollowed,
  keyword: string,
): readonly string[] | undefined {
  const at = placeUnder(holder, keyword);
  return at !== undefined && takesEntriesAt(reading, at) ? at : undefined;
}

function contentAspects(reader: OpenApiCardReader, holder: OpenApiFollowed): ContentAspects {
  const offered = mediaOf(reader, holder);
  const at = entriesAt(reader, holder, 'content');
  if (offered.length === 0 && at === undefined) return { schema: [], examples: [] };
  // A content type stands among the examples where it gives one, and where the text takes a first under it.
  const given = offered.flatMap((media) => {
    const examples = exampleSections(reader, media.entry);
    const more = examplesAt(reader, media.entry);
    return examples.length > 0 || more !== undefined ? [{ media, examples, more }] : [];
  });
  // A content type's examples go by their names, one shown at a time.
  const byType = given.map(({ media, examples, more }) => ({
    ...partsSection(media.heading, [alternativesSection(examples, 'named', more)]),
    ...media.said,
  }));
  const count = given.reduce((sum, { examples }) => sum + examples.length, 0);
  // The content types stand one under another, each under its name.
  return {
    schema: [
      partsSection(
        SCHEMA_HEADING,
        offered.map((media) => mediaSchema(reader, media)),
        at !== undefined ? { at } : {},
      ),
    ],
    // With no example yet, the places of their maps alone: uncounted, for a page that writes a first.
    examples: given.length > 0 ? [{ ...partsSection(EXAMPLES_HEADING, byType), ...(count > 0 ? { count } : {}) }] : [],
  };
}

/** The kinds of thing an entry says, one shown at a time; none where it says none. */
function aspects(sections: SpecCardSection[]): SpecCardSection[] {
  return sections.length > 0 ? [alternativesSection(sections)] : [];
}

/** What a request body says: its own plain facts, then its schema and its examples by content type. */
function bodySections(reader: OpenApiCardReader, body: OpenApiFollowed): SpecCardSection[] {
  const { fields, lines } = unread(reader.reading, body, BODY_READ);
  const { schema, examples } = contentAspects(reader, body);
  return [...fieldsIfAny(fields), ...aspects([...schema, ...examples]), ...lines];
}

/** An operation's request body, under a heading of its own. */
export function requestBodySection(reader: OpenApiCardReader, operation: OpenApiFollowed): SpecCardSection[] {
  const { reading } = reader;
  const written = own(operation.value, 'requestBody');
  if (written === undefined) return [];
  const body = heldBy(operation, reading.follow(written, [...operation.path, 'requestBody']));
  return [
    partsSection({ kind: 'label', label: 'body' }, bodySections(reader, body), {
      ...standsFor(reading, body, reader.namesAt),
      ...describedAt(reading, body),
    }),
  ];
}

/** The operation a link leads to, under the keyword that names it. */
function linkedOperation(
  { reading }: OpenApiCardReader,
  link: OpenApiFollowed,
): { keyword: string; run: SpecCardTypePart } | undefined {
  const id = text(own(link.value, 'operationId'));
  if (id !== undefined) {
    const operation = openApiOperationOf(reading, id);
    return {
      keyword: 'operationId',
      run: { text: id, ...(operation !== undefined ? { outlineKey: operation.outlineKey } : {}) },
    };
  }
  const ref = text(own(link.value, 'operationRef'));
  if (ref === undefined) return undefined;
  if (!isLocalRef(ref)) return { keyword: 'operationRef', run: { text: ref, external: true } };
  const operation = reading.partAt(pointerSegments(ref));
  return {
    keyword: 'operationRef',
    run: { text: ref, ...(operation !== undefined ? { outlineKey: operation.outlineKey } : {}) },
  };
}

function linkField(reader: OpenApiCardReader, name: string, link: OpenApiFollowed): SpecCardField {
  const passed = own(link.value, 'parameters');
  const operation = linkedOperation(reader, link);
  return plainField(name, {
    type: operation !== undefined ? [operation.run] : [],
    facts: isRecord(passed)
      ? Object.entries(passed).map(([keyword, value]) => ({ keyword, text: text(value) ?? JSON.stringify(value) }))
      : [],
    ...standsFor(reader.reading, link, reader.namesAt),
    ...described(link.value),
  });
}

function linkSections(reader: OpenApiCardReader, response: OpenApiFollowed): SpecCardSection[] {
  const links = own(response.value, 'links');
  if (!isRecord(links) || Object.keys(links).length === 0) return [];
  const fields = Object.keys(links).map((name) =>
    linkField(
      reader,
      name,
      heldBy(response, reader.reading.follow(own(links, name), [...response.path, 'links', name])),
    ),
  );
  return [{ ...fieldsSection(groupHeading(openApiComponentGroupKey('links'), 'links'), fields), count: fields.length }];
}

/**
 * What a response says: its own plain facts, then one at a time its
 * body's schema by content type, its headers, its examples and its
 * links.
 */
function responseSections(reader: OpenApiCardReader, response: OpenApiFollowed): SpecCardSection[] {
  const { fields, lines } = unread(reader.reading, response, RESPONSE_READ);
  const headers = headerFields(reader, response);
  const headersAt = entriesAt(reader, response, 'headers');
  // A response of the 2.0 shape carries its schema itself.
  const own20 = own(response.value, 'schema');
  const { schema, examples } = contentAspects(reader, response);
  return [
    ...fieldsIfAny(fields),
    ...aspects([
      ...(own20 !== undefined ? [schemaSection(reader, SCHEMA_HEADING, own20)] : []),
      ...schema,
      // The headers it says, each counted; with none, the place of their map alone, where the text takes a first.
      ...(headers.length > 0 || headersAt !== undefined
        ? [
            {
              ...fieldsSection(HEADERS_HEADING, headers, headersAt !== undefined ? { at: headersAt } : {}),
              ...(headers.length > 0 ? { count: headers.length } : {}),
            },
          ]
        : []),
      ...examples,
      ...linkSections(reader, response),
    ]),
    ...lines,
  ];
}

/**
 * An operation's responses under one heading, one status at a time,
 * each with sections of its own. They are what comes back from a call.
 */
export function responsesSection(reader: OpenApiCardReader, operation: OpenApiFollowed): SpecCardSection[] {
  const { reading } = reader;
  const responses = own(operation.value, 'responses');
  if (!isRecord(responses) || Object.keys(responses).length === 0) return [];
  const statuses = Object.keys(responses);
  const byStatus = statuses.map((status) => {
    const at = placeUnder(operation, 'responses', status);
    const response = heldBy(
      operation,
      reading.follow(own(responses, status), [...operation.path, 'responses', status]),
    );
    return {
      ...partsSection({ kind: 'text', text: status }, responseSections(reader, response), {
        ...standsFor(reading, response, reader.namesAt),
        ...describedAt(reading, response),
        keyed: 'statusCode',
      }),
      ...(at !== undefined && reading.takesNameAt(at) ? { headingAt: at } : {}),
      // An operation keeps its last response: the format asks every operation for one.
      ...(at !== undefined && statuses.length > 1 && reading.takesEntryAt(at) ? { writtenAt: at } : {}),
    };
  });
  const listed = placeUnder(operation, 'responses');
  const more = listed !== undefined && reading.takesFieldsAt(listed) ? listed : undefined;
  return [
    {
      ...partsSection({ kind: 'label', label: 'responses' }, [alternativesSection(byStatus, 'entries', more)]),
      back: true,
    },
  ];
}

export const responseCard: OpenApiPartCard = (reader, base, part, read) => ({
  ...base,
  ...describedAt(reader.reading, read),
  sections: [...responseSections(reader, read), usedBySection(reader, part)],
});

export const requestBodyCard: OpenApiPartCard = (reader, base, part, read) => ({
  ...base,
  ...describedAt(reader.reading, read),
  sections: [...bodySections(reader, read), usedBySection(reader, part)],
});

export const exampleCard: OpenApiPartCard = (reader, base, part, read) => {
  const { reading } = reader;
  const { fields, lines } = unread(reading, read, EXAMPLE_READ);
  const value = saidJson(read, 'value');
  return {
    ...base,
    ...describedAt(reading, read),
    sections: [
      ...fieldsIfAny(fields),
      ...(value !== undefined ? [exampleValue(EXAMPLE_HEADING, value, entryAt(reader, read, 'value'))] : []),
      ...lines,
      usedBySection(reader, part),
    ],
  };
};

export const linkCard: OpenApiPartCard = (reader, base, part, read) => {
  const { reading } = reader;
  const { fields, lines } = unread(reading, read, LINK_READ);
  const operation = linkedOperation(reader, read);
  const led = operation !== undefined ? [plainField(operation.keyword, { type: [operation.run] })] : [];
  return {
    ...base,
    ...describedAt(reading, read),
    sections: [...fieldsIfAny([...led, ...fields]), ...lines, usedBySection(reader, part)],
  };
};
