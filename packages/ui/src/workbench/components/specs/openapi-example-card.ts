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
 * The examples together say where their map is written, where the text
 * takes one more under a name — also for a holder that gives none yet,
 * or its one with no name: what stands for a first is each card's own
 * to say. A content type stands among the examples with none; a
 * parameter and a header say their first from what they lack.
 */

import { entriesAt, entryAt, type OpenApiCardReader } from './openapi-card-readings';
import { OPENAPI_EXAMPLE, OPENAPI_EXAMPLES } from './openapi-examples';
import { openApiComponentGroupKey } from './openapi-part-keys';
import type { OpenApiFollowed } from './openapi-reading';
import {
  alternativesSection,
  codeSection,
  factsSection,
  type SpecCardHeading,
  type SpecCardSection,
} from './spec-card-shapes';
import { isRecord, own, text } from './spec-doc-values';
import { specJson } from './spec-json';
import { heldBy, placeUnder } from './spec-reading';
import { groupHeading, standsFor, unread, writtenAt } from './spec-reading-card';

/** The heading the one example a holder gives with no name goes by. */
export const EXAMPLE_HEADING: SpecCardHeading = { kind: 'label', label: 'example' };
/** The heading the examples of a part go by together, worded as their group is. */
export const EXAMPLES_HEADING = groupHeading(openApiComponentGroupKey('examples'), 'examples');

/** What the card reads of an example given by name: its summary under its heading, its value as JSON. */
const NAMED_EXAMPLE_READ: ReadonlySet<string> = new Set(['description', 'value', 'summary']);

/**
 * An example's value under a heading, read as the JSON it is. `at` is
 * where the value is written, given where a page writes it anew.
 */
export function exampleValue(heading: SpecCardHeading, json: string, at?: readonly string[]): SpecCardSection {
  return { ...codeSection(heading, json, 'json'), ...(at !== undefined ? { at } : {}) };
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
    const json = specJson(own(example.value, 'value'));
    const summary = text(own(example.value, 'summary'));
    const heading: SpecCardHeading = { kind: 'text', text: name };
    const taken = entryAt(reader, holder, OPENAPI_EXAMPLES, name);
    const named = placeUnder(holder, OPENAPI_EXAMPLES, name);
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

/** Examples as they stand in for one another by their names, one shown at a time, with where one more is written. */
export function examplesByName({ examples, more }: GivenExamples): SpecCardSection {
  return alternativesSection(examples, 'named', more);
}
