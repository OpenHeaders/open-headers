/**
 * What OpenAPI's cards say alike, whatever part a card is of: the
 * reader a card reads through, with the format's dialect of a schema;
 * a schema under a heading; the schemes a call must carry; the tags a
 * part names; what refers to a reusable part.
 *
 * A scheme and a tag are named by their names, never by a reference: a
 * name leads to its part where the document lists one by that name. An
 * operation's tags say where their list is written (`openapi-tags`),
 * and so does an operation that names none yet.
 *
 * A schema the card's part writes itself says where its plain values
 * are written (`schema-fields`): a field's type and what it says beside
 * it, its description, the list that names the fields it requires and
 * the list of the values it allows, each where the text takes one anew;
 * a field says where it is written itself, where the text takes a
 * keyword more under it. What a field says beside its type is what a
 * JSON Schema says there (`schema-keywords`), in every version's text.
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
 * is of, and the reusable part an entry stands for (`namesAt`).
 */

import { openApiPartLink } from './openapi-links';
import { openApiComponentKey } from './openapi-part-keys';
import type { OpenApiFollowed, OpenApiPart, OpenApiReading } from './openapi-reading';
import { openApiNamesAt } from './openapi-relations';
import { openApiSchemaAllowsAt, openApiSchemaAt, openApiSchemaRequiresAt } from './openapi-schemas';
import { openApiTagListed, openApiTagsAt } from './openapi-tags';
import { type SchemaDialect, schemaFields, schemaOwnFields, schemaType } from './schema-fields';
import { SCHEMA_FACTS } from './schema-keywords';
import {
  factsSection,
  fieldsSection,
  linksSection,
  plainField,
  type SpecCardBody,
  type SpecCardField,
  type SpecCardHeading,
  type SpecCardLink,
  type SpecCardSection,
  type SpecCardTypePart,
} from './spec-card-shapes';
import { isRecord, list, own, refOf, text } from './spec-doc-values';
import { placeUnder } from './spec-reading';
import { linksIfAny, namePart } from './spec-reading-card';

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
  const namesAt = (at: readonly string[]) => openApiNamesAt(at) !== null && reading.plainKindAt(at) === 'string';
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
    },
  };
}

/**
 * A schema under a heading: its type, or the schema it names, beside
 * the heading and its fields under it. One with no field says itself
 * under the heading instead — its type and what it says beside it, each
 * under its keyword — and the type stands beside the heading only where
 * the schema writes none of its own. `at` is where the schema is
 * written, given where the card's part writes it itself: its plain
 * values then say their places, for a page that writes one anew, and a
 * schema written as a reference says beside the heading where that is
 * written. A name a field of it says again is the field's to write.
 */
export function schemaSection(
  { dialect }: OpenApiCardReader,
  heading: SpecCardHeading,
  schema: unknown,
  at?: readonly string[],
): SpecCardSection {
  const type = schemaType(dialect, schema, refOf(schema) !== undefined ? at : undefined);
  const fields = schemaFields(dialect, schema, at);
  if (fields.length > 0) return fieldsSection(heading, fields, { of: type });
  const said = schemaOwnFields(dialect, schema, at);
  return factsSection(heading, said, { of: said.some((field) => field.name === 'type') ? [] : type });
}

/** The schemes a list of requirements names, each once, leading to its own part, with the scopes asked of it. */
export function schemeLinks({ reading }: OpenApiCardReader, security: unknown): SpecCardLink[] {
  const links = new Map<string, SpecCardLink>();
  for (const requirement of list(security)) {
    if (!isRecord(requirement)) continue;
    for (const [name, scopes] of Object.entries(requirement)) {
      const scheme = reading.partOf(openApiComponentKey('securitySchemes', name));
      const detail = list(scopes)
        .filter((scope) => typeof scope === 'string')
        .join(', ');
      links.set(name, {
        label: name,
        ...(scheme !== undefined ? { outlineKey: scheme.outlineKey } : {}),
        ...(detail !== '' ? { detail } : {}),
      });
    }
  }
  return [...links.values()];
}

export function authorizationSection(reader: OpenApiCardReader, security: unknown): SpecCardSection[] {
  return linksIfAny({ kind: 'label', label: 'authorization' }, schemeLinks(reader, security));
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
