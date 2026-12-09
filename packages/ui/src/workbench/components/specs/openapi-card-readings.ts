/**
 * What OpenAPI's cards say alike, whatever part a card is of: the
 * reader a card reads through, with the format's dialect of a schema;
 * a schema under a heading; the schemes a call must carry; the tags a
 * part names; what refers to a reusable part.
 *
 * A scheme and a tag are named by their names, never by a reference: a
 * name leads to its part where the document lists one by that name.
 */

import { openApiPartLink } from './openapi-links';
import { openApiComponentKey } from './openapi-part-keys';
import type { OpenApiFollowed, OpenApiPart, OpenApiReading } from './openapi-reading';
import { type SchemaDialect, schemaFields, schemaOwnFields, schemaType } from './schema-fields';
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
import { isRecord, list, own, text } from './spec-doc-values';
import { linksIfAny, namePart } from './spec-reading-card';

export interface OpenApiCardReader {
  reading: OpenApiReading;
  dialect: SchemaDialect;
}

/** The card of one kind of part; `base` is what the outline gave it, with the part it stands for. */
export type OpenApiPartCard = (
  reader: OpenApiCardReader,
  base: SpecCardBody,
  part: OpenApiPart,
  read: OpenApiFollowed,
) => SpecCardBody;

export function openApiCardReader(reading: OpenApiReading): OpenApiCardReader {
  return {
    reading,
    dialect: {
      root: reading.root,
      refPart: (ref) => namePart(reading, ref),
      facts: [
        ['format', 'bare'],
        ['default', 'value'],
        ['enum', 'list'],
      ],
    },
  };
}

/**
 * A schema under a heading: its type, or the schema it names, beside
 * the heading and its fields under it. One with no field says itself
 * under the heading instead — its type and what it says beside it, each
 * under its keyword — and the type stands beside the heading only where
 * the schema writes none of its own.
 */
export function schemaSection(
  { dialect }: OpenApiCardReader,
  heading: SpecCardHeading,
  schema: unknown,
): SpecCardSection {
  const type = schemaType(dialect, schema);
  const fields = schemaFields(dialect, schema);
  if (fields.length > 0) return fieldsSection(heading, fields, { of: type });
  const said = schemaOwnFields(dialect, schema);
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
    const tag = reading.tags.find((held) => held.name === name);
    const detail = tag !== undefined ? text(own(reading.read(tag).value, 'description')) : undefined;
    return [
      {
        text: name,
        ...(tag !== undefined ? { outlineKey: tag.outlineKey } : {}),
        ...(detail !== undefined ? { detail } : {}),
      },
    ];
  });
}

/** The tags a part names, as one field of their names. */
export function tagsField({ reading }: OpenApiCardReader, read: OpenApiFollowed): SpecCardField[] {
  const type = tagNames(reading, read);
  return type.length > 0 ? [plainField('tags', { type, marks: true })] : [];
}

/** What refers to a reusable part; the section stands, empty, where nothing does. */
export function usedBySection({ reading }: OpenApiCardReader, part: OpenApiPart): SpecCardSection {
  const links = reading
    .usesOf(part)
    .map((use): SpecCardLink => (use.part !== undefined ? openApiPartLink(reading, use.part) : { label: use.name }));
  return linksSection({ kind: 'label', label: 'usedBy' }, links);
}
