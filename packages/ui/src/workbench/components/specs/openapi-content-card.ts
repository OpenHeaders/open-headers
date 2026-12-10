/**
 * What a request and a response carry, as OpenAPI's cards say it: a
 * body under each content type it is offered in — the schema's type or
 * name beside the type, its fields under it — with the examples that
 * content type gives; a response's headers and its links.
 *
 * A request body and a response are no parts of the document where an
 * operation writes them: its card says each under a heading of its own,
 * with sections of its own. One written as a reference is read through
 * it and says the reusable part it stands for, with where the reference
 * is written where its holder writes it itself; what is read under it
 * is that part's to change, and is said so at every step down
 * (`heldBy`).
 *
 * An example is its value as the file writes it. A link says the
 * operation it leads to — by its id, or by where it is written — as a
 * name that leads there, and what it passes on.
 *
 * Also the cards of the reusable parts that are these: a response, a
 * request body, an example, a link — each with what refers to it.
 */

import { type OpenApiCardReader, type OpenApiPartCard, schemaSection, usedBySection } from './openapi-card-readings';
import { openApiOperationOf } from './openapi-links';
import { headerFields } from './openapi-parameter-card';
import { openApiComponentGroupKey } from './openapi-part-keys';
import type { OpenApiFollowed } from './openapi-reading';
import {
  factsSection,
  fieldsSection,
  linesSection,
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

const EXAMPLE_HEADING: SpecCardHeading = { kind: 'label', label: 'example' };

const MEDIA_READ: ReadonlySet<string> = new Set(['schema', 'example', 'examples']);
const EXAMPLE_READ: ReadonlySet<string> = new Set(['description', 'value']);
/** An example a content type names says its summary under its heading. */
const NAMED_EXAMPLE_READ: ReadonlySet<string> = new Set([...EXAMPLE_READ, 'summary']);
const BODY_READ: ReadonlySet<string> = new Set(['description', 'content']);
const RESPONSE_READ: ReadonlySet<string> = new Set(['description', 'headers', 'content', 'links', 'schema']);
const LINK_READ: ReadonlySet<string> = new Set(['description', 'operationId', 'operationRef']);

/** A value an entry says under a keyword, as the file writes it; undefined where it says none. */
function writtenLines({ reading }: OpenApiCardReader, entry: OpenApiFollowed, keyword: string): string | undefined {
  const value = own(entry.value, keyword);
  if (value === undefined) return undefined;
  return reading.linesAt([...entry.path, keyword]) ?? JSON.stringify(value, null, 2);
}

/** The examples a content type gives: the one it writes itself, then each it names. */
function exampleSections(reader: OpenApiCardReader, media: OpenApiFollowed): SpecCardSection[] {
  const { reading } = reader;
  const sections: SpecCardSection[] = [];
  const single = writtenLines(reader, media, 'example');
  if (single !== undefined) sections.push(linesSection(EXAMPLE_HEADING, single));
  const examples = own(media.value, 'examples');
  if (!isRecord(examples)) return sections;
  for (const name of Object.keys(examples)) {
    const example = heldBy(media, reading.follow(own(examples, name), [...media.path, 'examples', name]));
    const lines = writtenLines(reader, example, 'value');
    const summary = text(own(example.value, 'summary'));
    sections.push({
      // One that says no value — one kept at an address — says what it does write.
      ...(lines !== undefined
        ? linesSection(EXAMPLE_HEADING, lines)
        : factsSection(EXAMPLE_HEADING, unread(reading, example, NAMED_EXAMPLE_READ).fields)),
      chips: [name],
      ...standsFor(reading, example, reader.namesAt),
      ...(summary !== undefined ? { summary } : {}),
    });
  }
  return sections;
}

/**
 * A body under each content type its holder offers it in, each with its
 * examples and what else it says, as written. A schema written in place
 * says where, for a page that writes its values anew; so does the
 * content type itself, the name of an entry its holder writes, where
 * the text takes another name for it.
 */
export function contentSections(reader: OpenApiCardReader, holder: OpenApiFollowed): SpecCardSection[] {
  const { reading } = reader;
  const content = own(holder.value, 'content');
  if (!isRecord(content)) return [];
  return Object.keys(content).flatMap((mediaType) => {
    const media = heldBy(holder, reading.follow(own(content, mediaType), [...holder.path, 'content', mediaType]));
    const at = placeUnder(holder, 'content', mediaType);
    const headingAt = at !== undefined && reading.takesNameAt(at) ? at : undefined;
    return [
      {
        ...schemaSection(
          reader,
          { kind: 'text', text: mediaType },
          own(media.value, 'schema'),
          placeUnder(media, 'schema'),
        ),
        ...(headingAt !== undefined ? { headingAt } : {}),
      },
      ...exampleSections(reader, media),
      ...unread(reading, media, MEDIA_READ).lines,
    ];
  });
}

/** What a request body says: its own plain facts, then its content. */
function bodySections(reader: OpenApiCardReader, body: OpenApiFollowed): SpecCardSection[] {
  const { fields, lines } = unread(reader.reading, body, BODY_READ);
  return [...fieldsIfAny(fields), ...contentSections(reader, body), ...lines];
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
      ...described(body.value),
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
  return [fieldsSection(groupHeading(openApiComponentGroupKey('links'), 'links'), fields)];
}

/** What a response says: its own plain facts, its headers, its body by content type, its links. */
function responseSections(reader: OpenApiCardReader, response: OpenApiFollowed): SpecCardSection[] {
  const { fields, lines } = unread(reader.reading, response, RESPONSE_READ);
  const headers = headerFields(reader, response);
  // A response of the 2.0 shape carries its schema itself.
  const schema = own(response.value, 'schema');
  return [
    ...fieldsIfAny(fields),
    ...(headers.length > 0 ? [fieldsSection({ kind: 'label', label: 'headerParameters' }, headers)] : []),
    ...(schema !== undefined ? [schemaSection(reader, { kind: 'label', label: 'body' }, schema)] : []),
    ...contentSections(reader, response),
    ...linkSections(reader, response),
    ...lines,
  ];
}

/** An operation's responses under one heading, each under its status with sections of its own. */
export function responsesSection(reader: OpenApiCardReader, operation: OpenApiFollowed): SpecCardSection[] {
  const { reading } = reader;
  const responses = own(operation.value, 'responses');
  if (!isRecord(responses) || Object.keys(responses).length === 0) return [];
  return [
    partsSection(
      { kind: 'label', label: 'responses' },
      Object.keys(responses).map((status) => {
        const response = heldBy(
          operation,
          reading.follow(own(responses, status), [...operation.path, 'responses', status]),
        );
        return partsSection({ kind: 'text', text: status }, responseSections(reader, response), {
          ...standsFor(reading, response, reader.namesAt),
          ...described(response.value),
        });
      }),
    ),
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
  const value = writtenLines(reader, read, 'value');
  return {
    ...base,
    ...describedAt(reading, read),
    sections: [
      ...fieldsIfAny(fields),
      ...(value !== undefined ? [linesSection(EXAMPLE_HEADING, value)] : []),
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
