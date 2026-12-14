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
import { numberedSpecVersion, type SpecVersion } from './spec-version';

const openapi = rootMemberReader('openapi');
const swagger = rootMemberReader('swagger');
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
