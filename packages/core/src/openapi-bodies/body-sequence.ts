/**
 * A body that is a sequence of items, as an OpenAPI document says one:
 * the schemas its content type says, and the text it is where each of
 * its items is a JSON text.
 *
 * A content type says the schema of its whole body under `schema`.
 * Where its text's bodies can be a sequence (`body-rule`) it says under
 * `itemSchema` the schema of each item, read apart as it comes. It may
 * say both: the whole body's, and each item's.
 *
 * The format names the content types whose items are each a JSON text:
 * one a line (`application/jsonl`, `application/x-ndjson`), and one a
 * record (`application/json-seq`, and any type that ends in
 * `+json-seq`), which leads each with a record separator. The data of
 * such a body is a list of its items, and its text is each item written
 * as its content type writes one; data that is a text already is the
 * body's text as it is.
 *
 * An example gives such a body as what it says as sent, and as the text
 * of its data where it says none (`example-value`).
 */

import type { OpenApiBodyRule } from './body-rule';
import type { OpenApiExampleSaid } from './example-value';

/** The keyword a content type says the schema of its whole body under. */
export const OPENAPI_BODY_SCHEMA_KEYWORD = 'schema';

/** The keyword a content type says the schema of each item of a sequence under. */
export const OPENAPI_ITEM_SCHEMA_KEYWORD = 'itemSchema';

/** The keywords a content type says a schema under, by its document's rule. */
export function openApiBodySchemaKeywords(rule: OpenApiBodyRule): readonly string[] {
  return rule.sequences ? [OPENAPI_BODY_SCHEMA_KEYWORD, OPENAPI_ITEM_SCHEMA_KEYWORD] : [OPENAPI_BODY_SCHEMA_KEYWORD];
}

export interface OpenApiBodySchemas {
  /** The schema of the whole body, as written. */
  whole?: unknown;
  /** The schema of each item of a body that is a sequence, as written. */
  item?: unknown;
}

/** The schemas a content type says its body by, by its document's rule; none for a value that is no content type. */
export function openApiBodySchemas(rule: OpenApiBodyRule, mediaType: unknown): OpenApiBodySchemas {
  if (typeof mediaType !== 'object' || mediaType === null) return {};
  const says: { schema?: unknown; itemSchema?: unknown } = mediaType;
  return {
    ...(says.schema !== undefined ? { whole: says.schema } : {}),
    ...(rule.sequences && says.itemSchema !== undefined ? { item: says.itemSchema } : {}),
  };
}

/** What stands before each item of a sequence of JSON records. */
const RECORD_SEPARATOR = '\u001e';

/** What a content type whose items are each a JSON text writes before one; undefined for any other content type. */
function itemLead(mediaType: string): string | undefined {
  const type = mediaType.toLowerCase();
  if (type === 'application/jsonl' || type === 'application/x-ndjson') return '';
  return type === 'application/json-seq' || type.endsWith('+json-seq') ? RECORD_SEPARATOR : undefined;
}

/** Whether a body of a content type is a sequence of JSON texts, by its document's rule. */
export function openApiJsonSequence(rule: OpenApiBodyRule, mediaType: string): boolean {
  return rule.sequences && itemLead(mediaType) !== undefined;
}

/**
 * The text a sequence of JSON texts is, from its data: a text as it is,
 * a list each item written as the content type writes one. Undefined
 * for data that is neither, and for a content type that is no such
 * sequence.
 */
export function openApiJsonSequenceText(mediaType: string, data: unknown): string | undefined {
  const lead = itemLead(mediaType);
  if (lead === undefined) return undefined;
  if (typeof data === 'string') return data;
  if (!Array.isArray(data)) return undefined;
  return data.map((item: unknown) => `${lead}${JSON.stringify(item) ?? 'null'}\n`).join('');
}

/**
 * The text an example gives a sequence of JSON texts: what it says as
 * sent, and the text of its data where it says none. Undefined for an
 * example that gives neither.
 */
export function openApiJsonSequenceExample(mediaType: string, said: OpenApiExampleSaid): string | undefined {
  if (said.sent !== undefined) return said.sent;
  return said.data !== undefined ? openApiJsonSequenceText(mediaType, said.data.value) : undefined;
}
