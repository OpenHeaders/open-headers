/**
 * What a request and a response carry, as OpenAPI's cards say it: a
 * body's schema under each content type it is offered in, the examples a
 * content type gives, a response's headers and its links. They are the
 * kinds of thing one entry says, so they stand in for one another, and
 * so do the examples of one content type by their names, and an
 * operation's responses by their status (`alternatives`). The content
 * types stand one under another, under the schema and under the
 * examples, each an entry under its name (`entry`) with the type of
 * its schema in a word. A body that is a sequence of items says the
 * schema of each (`@openheaders/core/openapi-bodies`), in a text whose
 * bodies can be one: it stands where the body's own would, and the
 * content type's line says that the type is each item's. Under a
 * content type that says both, each item's stands under the whole
 * body's, under a heading of its own.
 *
 * A response says its status again on a line of its own (`keyed`); one
 * its operation writes itself says where it is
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
 * What a content type's examples say, and where the text takes one
 * more, is theirs to read (`openapi-example-card`): a content type that
 * gives none yet, or its one with no name, stands among the examples
 * all the same, as the place a page writes a first at. A link says the
 * operation it leads to — by its id, or by where it is written — as a
 * name that leads there, and what it passes on.
 *
 * Also the cards of the reusable parts that are these: a response, a
 * request body, an example, a link — each with what refers to it.
 */

import {
  OPENAPI_BODY_SCHEMA_KEYWORD,
  OPENAPI_ITEM_SCHEMA_KEYWORD,
  type OpenApiBodySchemas,
  openApiBodySchemaKeywords,
  openApiBodySchemas,
} from '@openheaders/core/openapi-bodies';
import {
  entriesAt,
  type OpenApiCardReader,
  type OpenApiPartCard,
  schemaSection,
  usedBySection,
} from './openapi-card-readings';
import { EXAMPLE_HEADING, EXAMPLES_HEADING, exampleSaid, examplesByName, givenExamples } from './openapi-example-card';
import { openApiOperationOf } from './openapi-links';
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
import { isLocalRef, isRecord, own, pointerSegments, resolved, text } from './spec-doc-values';
import { schemaTypeWord } from './spec-json';
import { heldBy, placeUnder } from './spec-reading';
import { described, describedAt, fieldsIfAny, groupHeading, standsFor, unread } from './spec-reading-card';

const SCHEMA_HEADING: SpecCardHeading = { kind: 'label', label: 'schema' };
const HEADERS_HEADING: SpecCardHeading = { kind: 'label', label: 'headerParameters' };
/** The heading each item's schema goes by, where its content type's line does not say whose the type is. */
const EACH_ITEM_HEADING: SpecCardHeading = { kind: 'label', label: 'eachItem' };

/** What the card reads of a content type beside the schemas it says its body by. */
const MEDIA_READ: readonly string[] = ['example', 'examples'];
/** What the card reads of a reusable example beside its value (`openapi-example-card`). */
const EXAMPLE_READ: readonly string[] = ['description'];
const BODY_READ: ReadonlySet<string> = new Set(['description', 'content']);
const RESPONSE_READ: ReadonlySet<string> = new Set(['description', 'headers', 'content', 'links', 'schema']);
const LINK_READ: ReadonlySet<string> = new Set(['description', 'operationId', 'operationRef']);

/**
 * A content type a holder offers a body in: the entry written under it,
 * and what its section says as one entry of the holder's content — its
 * name as a label, which says where the entry is written, where the
 * holder writes it itself and the text takes another name for it, and
 * the type of its schema in a word — each item's, said so, where it
 * says that schema alone.
 */
interface Media {
  entry: OpenApiFollowed;
  heading: SpecCardHeading;
  /** The schemas it says its body by, by the text's rule. */
  schemas: OpenApiBodySchemas;
  said: Pick<SpecCardSection, 'headingAt' | 'entry' | 'typed' | 'each'>;
}

function mediaOf({ reading }: OpenApiCardReader, holder: OpenApiFollowed): Media[] {
  const content = own(holder.value, 'content');
  if (!isRecord(content)) return [];
  return Object.keys(content).map((mediaType) => {
    const at = placeUnder(holder, 'content', mediaType);
    const entry = heldBy(holder, reading.follow(own(content, mediaType), [...holder.path, 'content', mediaType]));
    const schemas = openApiBodySchemas(reading.bodyRule, entry.value);
    const each = schemas.whole === undefined && schemas.item !== undefined;
    const type = schemaTypeWord(resolved(reading.root, each ? schemas.item : schemas.whole).value);
    return {
      entry,
      heading: { kind: 'text', text: mediaType },
      schemas,
      said: {
        entry: true,
        ...(at !== undefined && reading.takesNameAt(at) ? { headingAt: at } : {}),
        ...(type !== undefined ? { typed: type, ...(each ? { each: true as const } : {}) } : {}),
      },
    };
  });
}

/**
 * A body's schema under its content type. A schema written in place
 * says where, for a page that writes its values anew. What else the
 * content type says stands under the schema, as written.
 *
 * One schema stands under the content type itself: the whole body's,
 * or each item's where the content type's line says the type is each
 * item's. Each item's stands under a heading of its own anywhere else:
 * under the whole body's, and where its type has no word for the line.
 */
function mediaSchema(reader: OpenApiCardReader, { entry, heading, schemas, said }: Media): SpecCardSection {
  const { reading } = reader;
  const { lines } = unread(reading, entry, new Set([...openApiBodySchemaKeywords(reading.bodyRule), ...MEDIA_READ]));
  const wholeAt = placeUnder(entry, OPENAPI_BODY_SCHEMA_KEYWORD);
  const itemAt = placeUnder(entry, OPENAPI_ITEM_SCHEMA_KEYWORD);
  const alone =
    schemas.item === undefined
      ? { schema: schemas.whole, at: wholeAt }
      : said.each === true
        ? { schema: schemas.item, at: itemAt }
        : null;
  if (alone !== null) {
    if (lines.length === 0) return { ...schemaSection(reader, heading, alone.schema, alone.at), ...said };
    return { ...partsSection(heading, [schemaSection(reader, null, alone.schema, alone.at), ...lines]), ...said };
  }
  const whole = schemas.whole !== undefined ? [schemaSection(reader, null, schemas.whole, wholeAt)] : [];
  const item = schemaSection(reader, EACH_ITEM_HEADING, schemas.item, itemAt);
  return { ...partsSection(heading, [...whole, item, ...lines]), ...said };
}

/** What a body says by content type, a kind of thing apart: its schema under every type, the examples of each type that gives one. */
interface ContentAspects {
  schema: SpecCardSection[];
  examples: SpecCardSection[];
}

function contentAspects(reader: OpenApiCardReader, holder: OpenApiFollowed): ContentAspects {
  const offered = mediaOf(reader, holder);
  const at = entriesAt(reader, holder, 'content');
  if (offered.length === 0 && at === undefined) return { schema: [], examples: [] };
  // A content type stands among the examples where it gives one, and where the text takes a first under it.
  const given = offered.flatMap((media) => {
    const said = givenExamples(reader, media.entry);
    return said.examples.length > 0 || said.more !== undefined ? [{ media, said }] : [];
  });
  // A content type's examples go by their names, one shown at a time.
  const byType = given.map(({ media, said }) => ({
    ...partsSection(media.heading, [examplesByName(said)]),
    ...media.said,
  }));
  const count = given.reduce((sum, { said }) => sum + said.examples.length, 0);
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
