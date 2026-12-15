/**
 * The examples a holder gives, as OpenAPI's cards say them: a content
 * type's, a parameter's and a header's (`openapi-examples`). They go by
 * names their author chose, so they stand in for one another, one shown
 * at a time (`alternatives`, by name).
 *
 * An example is its value, read as JSON whatever the text is written
 * in. One its holder writes itself says where that value is written,
 * where the text takes it anew whole, and where its own entry is, where
 * the text takes it out; one named by a reference says that it is
 * defined there. One the holder names says where the text takes another
 * name for it too, and one it writes in place where its summary is
 * written and where it takes what it does not say yet.
 *
 * What an example says its value is, is the format's to say by the
 * version the text declares (`@openheaders/core/openapi-bodies`): its
 * data, and in a text whose examples say more the text a call carries
 * it as. One that says both reads as the two, its data over what is
 * sent, each under its own label; one that says what is sent alone
 * reads as that text, line for line. It is one reading for an example
 * a holder gives by name and for one kept as a reusable part.
 *
 * The examples together say where their map is written, where the text
 * takes one more under a name — also for a holder that gives none yet,
 * or its one with no name: what stands for a first is each card's own
 * to say. A content type stands among the examples with none; a
 * parameter and a header say their first from what they lack.
 *
 * A response of a text whose responses give their examples by content
 * type (`@openheaders/core/openapi-bodies`) gives one under each type
 * it gives any for, with no name of its own: each stands under its
 * content type, under the heading the one example with no name has.
 */

import { OPENAPI_EXAMPLE_SENT_KEYWORD, openApiExampleSaid } from '@openheaders/core/openapi-bodies';
import { entriesAt, entryAt, type OpenApiCardReader } from './openapi-card-readings';
import { OPENAPI_EXAMPLE, OPENAPI_EXAMPLES } from './openapi-examples';
import { openApiComponentGroupKey } from './openapi-part-keys';
import type { OpenApiFollowed } from './openapi-reading';
import {
  alternativesSection,
  codeSection,
  factsSection,
  partsSection,
  type SpecCardCodeSyntax,
  type SpecCardHeading,
  type SpecCardSection,
} from './spec-card-shapes';
import { isRecord, own, text } from './spec-doc-values';
import { specJson } from './spec-json';
import { heldBy, placeUnder, writesItself } from './spec-reading';
import { groupHeading, standsFor, unread, writtenAt } from './spec-reading-card';

/** The heading the one example a holder gives with no name goes by. */
export const EXAMPLE_HEADING: SpecCardHeading = { kind: 'label', label: 'example' };
/** The heading the examples of a part go by together, worded as their group is. */
export const EXAMPLES_HEADING = groupHeading(openApiComponentGroupKey('examples'), 'examples');

/** The labels the two ways an example says its value go by, where it says both. */
const DATA_HEADING: SpecCardHeading = { kind: 'label', label: 'data' };
const SENT_HEADING: SpecCardHeading = { kind: 'label', label: 'asSent' };

/** What the card reads of an example given by name beside its value: its summary under its heading. */
const NAMED_EXAMPLE_READ: ReadonlySet<string> = new Set(['description', 'summary']);

/** A value in a box under a heading, read in a syntax. `at` is where it is written, given where a page writes it anew. */
function valueBox(
  heading: SpecCardHeading,
  lines: string,
  syntax: SpecCardCodeSyntax,
  at: readonly string[] | undefined,
): SpecCardSection {
  return { ...codeSection(heading, lines, syntax), ...(at !== undefined ? { at } : {}) };
}

/**
 * An example's value under a heading, read as the JSON it is. `at` is
 * where the value is written, given where a page writes it anew.
 */
function exampleValue(heading: SpecCardHeading, json: string, at?: readonly string[]): SpecCardSection {
  return valueBox(heading, json, 'json', at);
}

/** What a card reads of the value an example says: its section, and the keywords of the example it read it from. */
export interface ExampleSaid {
  /** None for an example that says no value: one kept at an address. */
  section?: SpecCardSection;
  keywords: readonly string[];
}

/**
 * What an example says its value is, under a heading: its data as the
 * JSON it is, what a call carries as the text it is, and — where it
 * says both — the two under the heading, its data first, each an entry
 * under its own label. Each says where the example writes it itself,
 * for a page that writes it anew: its data whole, what is sent as a
 * text. `out` is where the example's own entry is written, given where
 * a page takes it out and its value stands in two boxes: the first
 * says it.
 */
export function exampleSaid(
  reader: OpenApiCardReader,
  example: OpenApiFollowed,
  heading: SpecCardHeading,
  out?: readonly string[],
): ExampleSaid {
  const { reading } = reader;
  const { data, sent } = openApiExampleSaid(reading.bodyRule, example.value);
  const json = data !== undefined ? specJson(data.value) : undefined;
  const dataAt = data !== undefined ? entryAt(reader, example, data.keyword) : undefined;
  const sentPlace = [...example.path, OPENAPI_EXAMPLE_SENT_KEYWORD];
  const sentAt = writesItself(example) && reading.takesTextAt(sentPlace) ? sentPlace : undefined;
  const keywords = [
    ...(data !== undefined ? [data.keyword] : []),
    ...(sent !== undefined ? [OPENAPI_EXAMPLE_SENT_KEYWORD] : []),
  ];
  if (json !== undefined && sent !== undefined) {
    const two: SpecCardSection[] = [
      { ...exampleValue(DATA_HEADING, json, dataAt), entry: true, ...(out !== undefined ? { writtenAt: out } : {}) },
      { ...valueBox(SENT_HEADING, sent, 'text', sentAt), entry: true },
    ];
    return { section: partsSection(heading, two), keywords };
  }
  if (json !== undefined) return { section: exampleValue(heading, json, dataAt), keywords };
  if (sent !== undefined) return { section: valueBox(heading, sent, 'text', sentAt), keywords };
  return { keywords };
}

/**
 * The examples a holder gives: the one it writes with no name, under
 * the heading an example has, then each it names, under its name. One
 * the holder writes itself says where its entry is written, and where
 * its value is where it says one in place; one it names by a reference
 * says that it is defined there, and its value is that part's to
 * change. One it names says where its name is written, and one it
 * writes in place its summary's place and its own.
 */
function exampleSections(reader: OpenApiCardReader, holder: OpenApiFollowed): SpecCardSection[] {
  const { reading } = reader;
  const sections: SpecCardSection[] = [];
  const single = specJson(own(holder.value, OPENAPI_EXAMPLE));
  if (single !== undefined) {
    const at = entryAt(reader, holder, OPENAPI_EXAMPLE);
    sections.push({ ...exampleValue(EXAMPLE_HEADING, single, at), ...(at !== undefined ? { writtenAt: at } : {}) });
  }
  const examples = own(holder.value, OPENAPI_EXAMPLES);
  if (!isRecord(examples)) return sections;
  for (const name of Object.keys(examples)) {
    const example = heldBy(holder, reading.follow(own(examples, name), [...holder.path, OPENAPI_EXAMPLES, name]));
    const summary = text(own(example.value, 'summary'));
    const heading: SpecCardHeading = { kind: 'text', text: name };
    const taken = entryAt(reader, holder, OPENAPI_EXAMPLES, name);
    const said = exampleSaid(reader, example, heading, taken).section;
    const named = placeUnder(holder, OPENAPI_EXAMPLES, name);
    const summaryAt = summary !== undefined ? writtenAt(reading, example, 'summary') : undefined;
    const moreAt = placeUnder(example);
    sections.push({
      // One that says no value — one kept at an address — says what it does write.
      ...(said ?? factsSection(heading, unread(reading, example, NAMED_EXAMPLE_READ).fields)),
      ...standsFor(reading, example, reader.namesAt),
      ...(said !== undefined && example.ref !== undefined ? { note: 'definedByReference' as const } : {}),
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
 * Where a holder writes the map of the examples it names, where it
 * writes itself and the text takes one more under it, the map written
 * yet or not. One that gives its one example with no name takes a named
 * one only where the text takes that one written anew, under a name of
 * its own; one that gives them both ways takes none.
 */
function examplesAt(reader: OpenApiCardReader, holder: OpenApiFollowed): readonly string[] | undefined {
  const at = entriesAt(reader, holder, OPENAPI_EXAMPLES);
  if (at === undefined || own(holder.value, OPENAPI_EXAMPLE) === undefined) return at;
  if (own(holder.value, OPENAPI_EXAMPLES) !== undefined) return undefined;
  return entryAt(reader, holder, OPENAPI_EXAMPLE) !== undefined ? at : undefined;
}

/** The examples a holder gives, and where the text takes one more under a name. */
export interface GivenExamples {
  examples: SpecCardSection[];
  more: readonly string[] | undefined;
}

export function givenExamples(reader: OpenApiCardReader, holder: OpenApiFollowed): GivenExamples {
  return { examples: exampleSections(reader, holder), more: examplesAt(reader, holder) };
}

/**
 * The examples a response gives by content type: under each type it
 * gives one for, that one, read as the JSON it is. One the response
 * writes itself says where its value is written, where the text takes
 * it anew whole.
 */
export function examplesByType(reader: OpenApiCardReader, response: OpenApiFollowed): SpecCardSection[] {
  const examples = own(response.value, OPENAPI_EXAMPLES);
  if (!isRecord(examples)) return [];
  return Object.keys(examples).flatMap((type): SpecCardSection[] => {
    const json = specJson(own(examples, type));
    if (json === undefined) return [];
    const shown = exampleValue(EXAMPLE_HEADING, json, entryAt(reader, response, OPENAPI_EXAMPLES, type));
    return [{ ...partsSection({ kind: 'text', text: type }, [alternativesSection([shown], 'named')]), entry: true }];
  });
}

/** Examples as they stand in for one another by their names, one shown at a time, with where one more is written. */
export function examplesByName({ examples, more }: GivenExamples): SpecCardSection {
  return alternativesSection(examples, 'named', more);
}
