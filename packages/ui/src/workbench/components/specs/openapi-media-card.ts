/**
 * What a holder of an OpenAPI document says by content type, as its
 * cards say it: the schema of what it carries under each content type
 * it is offered in, and the examples a content type gives. A request
 * body and a response say so (`openapi-content-card`), and so does a
 * parameter that is the whole query string of a call
 * (`openapi-parameter-card`).
 *
 * The schema and the examples are the kinds of thing one entry says, so
 * they stand in for one another (`alternatives`). The content types
 * stand one under another, under the schema and under the examples,
 * each an entry under its name (`entry`) with the type of its schema in
 * a word. A body that is a sequence of items says the schema of each
 * (`@openheaders/core/openapi-bodies`), in a text whose bodies can be
 * one: it stands where the body's own would, and the content type's
 * line says that the type is each item's. Under a content type that
 * says both, each item's stands under the whole body's, under a heading
 * of its own.
 *
 * The content types together say where their map is written, where the
 * text takes one more, on the section that lists their schemas: the map
 * may not be written yet, and the section then stands as its place
 * alone, for a page that writes a first. A holder the format has offer
 * its value in one content type says that place while it says none.
 *
 * What a content type's examples say, and where the text takes one
 * more, is theirs to read (`openapi-example-card`): a content type that
 * gives none yet, or its one with no name, stands among the examples
 * all the same, as the place a page writes a first at. The examples a
 * holder gives itself, beside those of its content types, stand after
 * them; a content type that gives none is then no place among them: the
 * holder's own list is where a page writes one more.
 *
 * A content type written as a reference to a reusable one, in a text
 * that keeps them (`@openheaders/core/openapi-bodies`), is read through
 * it and says the part it stands for on its line, with where the
 * reference is written where its holder writes it itself; what is read
 * under it is that part's to change. The reusable content type's own
 * card says the same two kinds of thing, under no name of a type: it
 * goes by a name its author chose.
 *
 * A text that has a body and a response say their schema once, and
 * lists the content types they are offered in beside them
 * (`@openheaders/core/openapi-bodies`), has that schema stand once, as
 * one entry under those content types together (`listedTypes`,
 * `schemaSaidOnce`): what the text says once the card says once.
 */

import {
  OPENAPI_BODY_SCHEMA_KEYWORD,
  OPENAPI_ITEM_SCHEMA_KEYWORD,
  type OpenApiBodySchemas,
  openApiBodySchemaKeywords,
  openApiBodySchemas,
  openApiContentReference,
  openApiContentTypesListed,
} from '@openheaders/core/openapi-bodies';
import { entriesAt, type OpenApiCardReader, schemaSection } from './openapi-card-readings';
import { EXAMPLES_HEADING, examplesByName, type GivenExamples, givenExamples } from './openapi-example-card';
import type { OpenApiFollowed, OpenApiReading } from './openapi-reading';
import { alternativesSection, partsSection, type SpecCardHeading, type SpecCardSection } from './spec-card-shapes';
import { isRecord, own, resolved } from './spec-doc-values';
import { schemaTypeWord } from './spec-json';
import { heldBy, placeUnder } from './spec-reading';
import { standsFor, unread } from './spec-reading-card';

export const SCHEMA_HEADING: SpecCardHeading = { kind: 'label', label: 'schema' };
/** The heading each item's schema goes by, where its content type's line does not say whose the type is. */
const EACH_ITEM_HEADING: SpecCardHeading = { kind: 'label', label: 'eachItem' };

/** What the card reads of a content type beside the schemas it says its body by. */
const MEDIA_READ: readonly string[] = ['example', 'examples'];

/**
 * A content type a holder offers a body in: the entry written under it,
 * and what its section says as one entry of the holder's content — its
 * name as a label, which says where the entry is written, where the
 * holder writes it itself and the text takes another name for it, the
 * type of its schema in a word — each item's, said so, where it says
 * that schema alone — and the reusable content type it stands for,
 * where it is written as a reference to one.
 */
interface Media {
  entry: OpenApiFollowed;
  heading: SpecCardHeading;
  /** The schemas it says its body by, by the text's rule. */
  schemas: OpenApiBodySchemas;
  said: Pick<SpecCardSection, 'headingAt' | 'entry' | 'typed' | 'each' | 'ref'>;
}

/**
 * The type of the schema a content type says its body by, in a word:
 * the whole body's, or each item's — said so — where it says that
 * schema alone. None where its schema says no type in a word.
 */
export function openApiMediaTyped(
  reading: OpenApiReading,
  mediaType: unknown,
): Pick<SpecCardSection, 'typed' | 'each'> {
  const schemas = openApiBodySchemas(reading.bodyRule, mediaType);
  const each = schemas.whole === undefined && schemas.item !== undefined;
  const type = schemaTypeWord(resolved(reading.root, each ? schemas.item : schemas.whole).value);
  return type !== undefined ? { typed: type, ...(each ? { each: true as const } : {}) } : {};
}

/** A content type as it is read under a heading: what it says its body by, and what its section says beside `said`. */
function mediaUnder(
  { reading }: OpenApiCardReader,
  entry: OpenApiFollowed,
  heading: SpecCardHeading,
  said: Media['said'] = {},
): Media {
  return {
    entry,
    heading,
    schemas: openApiBodySchemas(reading.bodyRule, entry.value),
    said: { ...said, ...openApiMediaTyped(reading, entry.value) },
  };
}

function mediaOf(reader: OpenApiCardReader, holder: OpenApiFollowed): Media[] {
  const { reading, namesAt } = reader;
  const content = own(holder.value, 'content');
  if (!isRecord(content)) return [];
  return Object.keys(content).map((mediaType) => {
    const at = placeUnder(holder, 'content', mediaType);
    const written = own(content, mediaType);
    const entry = heldBy(holder, reading.follow(written, [...holder.path, 'content', mediaType]));
    // What stands under a content type is a reference to a reusable one only in a text that keeps them.
    const named = openApiContentReference(reading.bodyRule, written) !== undefined;
    return mediaUnder(
      reader,
      entry,
      { kind: 'text', text: mediaType },
      {
        entry: true,
        ...(at !== undefined && reading.takesNameAt(at) ? { headingAt: at } : {}),
        ...(named ? standsFor(reading, entry, namesAt) : {}),
      },
    );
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
 *
 * A content type that stands for a reusable one says that part on its
 * own line, so its schema stands under it as a section of its own: a
 * schema may name a part too, and each name is then said where it is.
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
    if (lines.length === 0 && said.ref === undefined) {
      return { ...schemaSection(reader, heading, alone.schema, alone.at), ...said };
    }
    return { ...partsSection(heading, [schemaSection(reader, null, alone.schema, alone.at), ...lines]), ...said };
  }
  const whole = schemas.whole !== undefined ? [schemaSection(reader, null, schemas.whole, wholeAt)] : [];
  const item = schemaSection(reader, EACH_ITEM_HEADING, schemas.item, itemAt);
  return { ...partsSection(heading, [...whole, item, ...lines]), ...said };
}

/**
 * The content types a text lists beside what a call of an operation
 * carries, as the heading of what it says once for them all: the
 * operation's own list under a keyword, which stands for the document's
 * wherever it writes one. With no operation — a reusable part — they
 * are the document's.
 *
 * The names say where the operation's own list is written, where the
 * operation writes itself and the text takes a word there: the list it
 * writes, or none yet where the document lists none either — a first
 * word under an operation would stand for all the document lists.
 */
export function listedTypes(
  { reading }: OpenApiCardReader,
  operation: OpenApiFollowed | undefined,
  keyword: string,
): SpecCardHeading {
  const written = own(operation?.value, keyword);
  const names = openApiContentTypesListed(written, own(reading.root, keyword));
  const at = operation !== undefined ? placeUnder(operation, keyword) : undefined;
  const takes = at !== undefined && (Array.isArray(written) || names.length === 0) && reading.takesWordsAt(at);
  return { kind: 'names', names, ...(takes ? { listAt: at } : {}) };
}

/**
 * A schema a holder says once for every content type it is offered in,
 * as one entry under those types together (`listedTypes`), the type of
 * the schema in a word beside them. `at` is where the schema is
 * written, given where the holder writes it itself.
 */
export function schemaSaidOnce(
  reader: OpenApiCardReader,
  types: SpecCardHeading,
  schema: unknown,
  at?: readonly string[],
): SpecCardSection {
  const type = schemaTypeWord(resolved(reader.reading.root, schema).value);
  return { ...schemaSection(reader, types, schema, at), entry: true, ...(type !== undefined ? { typed: type } : {}) };
}

/** What a holder says by content type, a kind of thing apart: its schema under every type, the examples of each type that gives one. */
export interface ContentAspects {
  schema: SpecCardSection[];
  examples: SpecCardSection[];
}

/** What a holder says of its content beside what it writes under `content`. */
interface ContentOf {
  /** The format has the holder offer its value in one content type: the text takes a first, and none beside it. */
  one?: boolean;
  /** The examples the holder gives itself, where it gives any beside those of its content types. */
  examples?: GivenExamples;
}

export function contentAspects(
  reader: OpenApiCardReader,
  holder: OpenApiFollowed,
  { one = false, examples: ownExamples }: ContentOf = {},
): ContentAspects {
  const offered = mediaOf(reader, holder);
  const at = one && offered.length > 0 ? undefined : entriesAt(reader, holder, 'content');
  const itsOwn = ownExamples !== undefined && ownExamples.examples.length > 0 ? ownExamples : undefined;
  // A content type stands among the examples where it gives one, and where the text takes a first under it —
  // which a holder that gives its examples itself has a place for already.
  const given = offered.flatMap((media) => {
    const said = givenExamples(reader, media.entry);
    return said.examples.length > 0 || (itsOwn === undefined && said.more !== undefined) ? [{ media, said }] : [];
  });
  // A content type's examples go by their names, one shown at a time.
  const byType = given.map(({ media, said }) => ({
    ...partsSection(media.heading, [examplesByName(said)]),
    ...media.said,
  }));
  const count = given.reduce((sum, { said }) => sum + said.examples.length, itsOwn?.examples.length ?? 0);
  const listed = [...byType, ...(itsOwn !== undefined ? [examplesByName(itsOwn)] : [])];
  // The content types stand one under another, each under its name.
  return {
    schema:
      offered.length > 0 || at !== undefined
        ? [
            partsSection(
              SCHEMA_HEADING,
              offered.map((media) => mediaSchema(reader, media)),
              at !== undefined ? { at } : {},
            ),
          ]
        : [],
    // With no example yet, the places of their maps alone: uncounted, for a page that writes a first.
    examples: listed.length > 0 ? [{ ...partsSection(EXAMPLES_HEADING, listed), ...(count > 0 ? { count } : {}) }] : [],
  };
}

/**
 * What a content type kept as a reusable part says, as its card says
 * it: its schema under the heading a schema has — read as a holder's
 * content type's is, what else it says under it as written — and the
 * examples it gives by name, where it gives one or the text takes a
 * first.
 */
export function mediaTypeAspects(reader: OpenApiCardReader, mediaType: OpenApiFollowed): ContentAspects {
  const said = givenExamples(reader, mediaType);
  const count = said.examples.length;
  return {
    schema: [mediaSchema(reader, mediaUnder(reader, mediaType, SCHEMA_HEADING))],
    examples:
      count > 0 || said.more !== undefined
        ? [{ ...partsSection(EXAMPLES_HEADING, [examplesByName(said)]), ...(count > 0 ? { count } : {}) }]
        : [],
  };
}

/** The kinds of thing an entry says, one shown at a time; none where it says none. */
export function aspects(sections: SpecCardSection[]): SpecCardSection[] {
  return sections.length > 0 ? [alternativesSection(sections)] : [];
}
