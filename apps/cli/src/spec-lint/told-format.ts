/**
 * The format a spec file is checked as — a file on a disk has no record
 * that names one.
 *
 * A Protobuf file and a GraphQL schema written in SDL are told by the
 * file's name, as the app tells a spec's root file: `.proto`, and
 * `.graphql`, `.gql` or `.graphqls`, in any case. Neither has a text
 * tell that holds: a file of enums alone reads as both.
 *
 * Any other name is told by its text. Where the text is JSON, a
 * top-level `asyncapi` key says AsyncAPI and a `__schema` object, at the
 * top or under `data`, says a GraphQL introspection result (the import's
 * own shallow tell, the core's `import/detect`). Where it is YAML, a
 * line that starts with the `asyncapi` key, plain or quoted, says
 * AsyncAPI. Anything else is handed to OpenAPI's reader, which is one
 * for 3.0 and 3.1 and says itself what a text is not: Swagger 2.0, no
 * OpenAPI document, or a text that does not read. The name `openapi-3.1`
 * here picks that reader and says nothing of the version a file
 * declares.
 *
 * Read as OpenAPI, so: a Protobuf or SDL text under another name, a
 * JSON text that does not parse, and a YAML document whose root is
 * written in flow style (`{asyncapi: …}`), which starts no line with the
 * key.
 */

import { isGraphqlSdlFileName } from '@openheaders/core/graphql';
import type { SpecFormat } from '@openheaders/core/types';

export type ToldSpecFormat = Extract<SpecFormat, 'asyncapi' | 'openapi-3.1' | 'protobuf' | 'graphql'>;

const PROTOBUF_FILE_ENDING = '.proto';

const ASYNCAPI_KEY_LINE = /^(['"]?)asyncapi\1\s*:/m;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toldByName(file: string): ToldSpecFormat | null {
  if (file.toLowerCase().endsWith(PROTOBUF_FILE_ENDING)) return 'protobuf';
  if (isGraphqlSdlFileName(file)) return 'graphql';
  return null;
}

/** The object a JSON text holds; `null` for a text that does not parse to one. */
function jsonObject(text: string): Record<string, unknown> | null {
  try {
    const document: unknown = JSON.parse(text);
    return isRecord(document) ? document : null;
  } catch {
    return null;
  }
}

function toldByJson(text: string): ToldSpecFormat {
  const document = jsonObject(text);
  if (document === null) return 'openapi-3.1';
  if ('asyncapi' in document) return 'asyncapi';
  if (isRecord(document.__schema) || (isRecord(document.data) && isRecord(document.data.__schema))) return 'graphql';
  return 'openapi-3.1';
}

function toldByText(text: string): ToldSpecFormat {
  if (text.trimStart().startsWith('{')) return toldByJson(text);
  return ASYNCAPI_KEY_LINE.test(text) ? 'asyncapi' : 'openapi-3.1';
}

/**
 * @param file the file as the person named it
 * @param text the file's text
 */
export function toldSpecFormat(file: string, text: string): ToldSpecFormat {
  return toldByName(file) ?? toldByText(text);
}
