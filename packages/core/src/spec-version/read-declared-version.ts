/**
 * The version a spec's text declares, by its family's own declaration:
 * an OpenAPI document's `openapi` (a 2.0 one's `swagger`), an AsyncAPI
 * document's `asyncapi`, a Protobuf file's `syntax` or `edition`. A
 * GraphQL schema declares none.
 *
 * Null where the text declares nothing a version can be read from — an
 * empty text, a declaration half written. What a spec says then is its
 * caller's to hold.
 */

import { protoDeclaredVersion } from './proto-declaration';
import { rootMemberReader } from './root-member';
import type { SpecFamily } from './spec-family';
import { numberedSpecVersion, type SpecVersion, specVersionBefore } from './spec-version';

/** The keyword an OpenAPI document declares its version under. */
export const OPENAPI_VERSION_KEYWORD = 'openapi';
/** The keyword a 2.0 one declares its under. */
export const OPENAPI_OLDER_VERSION_KEYWORD = 'swagger';

/** The keyword an OpenAPI document of a version declares it under; the newer one's for a text that declares none. */
export function openApiVersionKeyword(declared: SpecVersion | null): string {
  return declared !== null && specVersionBefore(declared, 3) ? OPENAPI_OLDER_VERSION_KEYWORD : OPENAPI_VERSION_KEYWORD;
}

const openapi = rootMemberReader(OPENAPI_VERSION_KEYWORD);
const swagger = rootMemberReader(OPENAPI_OLDER_VERSION_KEYWORD);
const asyncapi = rootMemberReader('asyncapi');

function numbered(declaration: string | null): SpecVersion | null {
  return declaration === null ? null : numberedSpecVersion(declaration);
}

export function readDeclaredSpecVersion(content: string, family: SpecFamily): SpecVersion | null {
  if (family === 'openapi') return numbered(openapi(content) ?? swagger(content));
  if (family === 'asyncapi') return numbered(asyncapi(content));
  if (family === 'protobuf') return protoDeclaredVersion(content);
  return null;
}
