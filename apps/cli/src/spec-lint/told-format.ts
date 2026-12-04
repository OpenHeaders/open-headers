/**
 * The format a spec file is checked as, told from its text — a file on
 * a disk has no record that names one. A top-level `asyncapi` key says
 * AsyncAPI: read from the document where the text is JSON, and from a
 * line that starts with the key, plain or quoted, where it is YAML (the
 * import's own shallow tell, the core's `import/detect`). Anything else
 * is handed to OpenAPI's reader, which is one for 3.0 and 3.1 and says
 * itself what a text is not: Swagger 2.0, no OpenAPI document, or a text
 * that does not read. The name `openapi-3.1` here picks that reader and
 * says nothing of the version a file declares.
 *
 * A YAML document whose root is written in flow style (`{asyncapi: …}`)
 * starts no line with the key and is read as OpenAPI.
 */

import type { SpecFormat } from '@openheaders/core/types';

export type ToldSpecFormat = Extract<SpecFormat, 'asyncapi' | 'openapi-3.1'>;

const ASYNCAPI_KEY_LINE = /^(['"]?)asyncapi\1\s*:/m;

function jsonDeclaresAsyncApi(text: string): boolean {
  try {
    const document: unknown = JSON.parse(text);
    return typeof document === 'object' && document !== null && 'asyncapi' in document;
  } catch {
    return false;
  }
}

export function toldSpecFormat(text: string): ToldSpecFormat {
  const declaresAsyncApi = text.trimStart().startsWith('{') ? jsonDeclaresAsyncApi(text) : ASYNCAPI_KEY_LINE.test(text);
  return declaresAsyncApi ? 'asyncapi' : 'openapi-3.1';
}
