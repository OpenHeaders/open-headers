/**
 * What a request and a response carry, as OpenAPI's cards say it: a
 * body's schema under each content type it is offered in and the
 * examples a content type gives (`openapi-media-card`), a response's
 * headers and its links. They are the kinds of thing one entry says, so
 * they stand in for one another, and so do the examples of one content
 * type by their names, and an operation's responses by their status
 * (`alternatives`).
 *
 * A response says its status again on a line of its own (`keyed`); one
 * its operation writes itself says where it is
 * written, where the text takes another status for it and where it
 * takes the response out — an operation's only response stays — and
 * the responses together say where their map is written, where the
 * text takes one more. So do a response's headers, where what holds
 * them writes itself: the map may not be written yet, and the section
 * then stands as its place alone, for a page that writes a first. A
 * body and a response an operation writes in place say where their
 * description is written, as a part does.
 *
 * A request body and a response are no parts of the document where an
 * operation writes them: its card says each under a heading of its own,
 * with sections of its own. One written as a reference is read through
 * it and says the reusable part it stands for, with where the reference
 * is written where its holder writes it itself; what is read under it
 * is that part's to change, and is said so at every step down
 * (`heldBy`).
 *
 * A response of a text whose responses say their body of themselves
 * (`@openheaders/core/openapi-bodies`) says its schema once, under the
 * content types its operation's responses are listed to come in, and an
 * example under each content type it gives one for
 * (`openapi-media-card`, `openapi-example-card`): the same kinds of
 * thing, one shown at a time. A reusable one is of no operation: the
 * content types are the document's.
 *
 * A link says the operation it leads to — by its id, or by where it is
 * written — as a name that leads there, and what it passes on.
 *
 * Also the cards of the reusable parts that are these: a response, a
 * request body, an example, a link, and a content type in a text that
 * keeps one as a reusable part — each with what refers to it. A
 * reusable content type's mark is the type of its schema in a word.
 */

import { OPENAPI_PRODUCES } from '@openheaders/core/openapi-bodies';
import { entriesAt, type OpenApiCardReader, type OpenApiPartCard, usedBySection } from './openapi-card-readings';
import { EXAMPLE_HEADING, EXAMPLES_HEADING, exampleSaid, examplesByType } from './openapi-example-card';
import { OPENAPI_EXAMPLES } from './openapi-examples';
import { openApiOperationOf } from './openapi-links';
import {
  aspects,
  type ContentAspects,
  contentAspects,
  listedTypes,
  mediaTypeAspects,
  openApiMediaTyped,
  SCHEMA_HEADING,
  schemaSaidOnce,
} from './openapi-media-card';
import { headerFields } from './openapi-parameter-card';
import { openApiComponentGroupKey } from './openapi-part-keys';
import type { OpenApiFollowed } from './openapi-reading';
import {
  alternativesSection,
  fieldsSection,
  partsSection,
  plainField,
  type SpecCardField,
  type SpecCardHeading,
  type SpecCardSection,
  type SpecCardTypePart,
} from './spec-card-shapes';
import { isLocalRef, isRecord, own, pointerSegments, text } from './spec-doc-values';
import { heldBy, placeUnder } from './spec-reading';
import { described, describedAt, fieldsIfAny, groupHeading, standsFor, unread } from './spec-reading-card';

const HEADERS_HEADING: SpecCardHeading = { kind: 'label', label: 'headerParameters' };
/** What the card reads of a reusable example beside its value (`openapi-example-card`). */
const EXAMPLE_READ: readonly string[] = ['description'];
const BODY_READ: ReadonlySet<string> = new Set(['description', 'content']);
const RESPONSE_READ: ReadonlySet<string> = new Set(['description', 'headers', 'content', 'links']);
/** What the card reads of a response that says its body of itself. */
const RESPONSE_OF_ITSELF_READ: ReadonlySet<string> = new Set(['description', 'headers', 'schema', OPENAPI_EXAMPLES]);
const LINK_READ: ReadonlySet<string> = new Set(['description', 'operationId', 'operationRef']);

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
 * What a response that says its body of itself says by content type:
 * its schema once, under the content types the responses of its
 * operation are listed to come in — none where it says no schema: it
 * then returns no body — and the example it gives under each content
 * type.
 */
function aspectsOfItself(
  reader: OpenApiCardReader,
  response: OpenApiFollowed,
  operation: OpenApiFollowed | undefined,
): ContentAspects {
  const schema = own(response.value, 'schema');
  const types = listedTypes(reader, operation, OPENAPI_PRODUCES);
  const given = examplesByType(reader, response);
  return {
    schema:
      schema !== undefined
        ? [partsSection(SCHEMA_HEADING, [schemaSaidOnce(reader, types, schema, placeUnder(response, 'schema'))])]
        : [],
    examples: given.length > 0 ? [{ ...partsSection(EXAMPLES_HEADING, given), count: given.length }] : [],
  };
}

/**
 * What a response says: its own plain facts, then one at a time its
 * body's schema by content type, its headers, its examples and its
 * links. `operation` is the operation it is a response of; none for a
 * reusable one.
 */
function responseSections(
  reader: OpenApiCardReader,
  response: OpenApiFollowed,
  operation?: OpenApiFollowed,
): SpecCardSection[] {
  const ofItself = reader.reading.bodyRule.byParameters;
  const { fields, lines } = unread(reader.reading, response, ofItself ? RESPONSE_OF_ITSELF_READ : RESPONSE_READ);
  const headers = headerFields(reader, response);
  const headersAt = entriesAt(reader, response, 'headers');
  const { schema, examples } = ofItself
    ? aspectsOfItself(reader, response, operation)
    : contentAspects(reader, response);
  return [
    ...fieldsIfAny(fields),
    ...aspects([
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
      ...partsSection({ kind: 'text', text: status }, responseSections(reader, response, operation), {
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

export const mediaTypeCard: OpenApiPartCard = (reader, base, part, read) => {
  const { typed } = openApiMediaTyped(reader.reading, read.value);
  const { schema, examples } = mediaTypeAspects(reader, read);
  return {
    ...base,
    ...(typed !== undefined ? { chip: typed } : {}),
    sections: [...aspects([...schema, ...examples]), usedBySection(reader, part)],
  };
};

export const exampleCard: OpenApiPartCard = (reader, base, part, read) => {
  const { reading } = reader;
  const said = exampleSaid(reader, read, EXAMPLE_HEADING);
  const { fields, lines } = unread(reading, read, new Set([...EXAMPLE_READ, ...said.keywords]));
  return {
    ...base,
    ...describedAt(reading, read),
    sections: [
      ...fieldsIfAny(fields),
      ...(said.section !== undefined ? [said.section] : []),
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
