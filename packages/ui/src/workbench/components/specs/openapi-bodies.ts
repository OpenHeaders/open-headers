/**
 * OpenAPI's bodies — what a body says beside its schema. Whether an
 * example of a text says its value as data and as it is sent is the
 * format's to say by the version the text declares
 * (`@openheaders/core/openapi-bodies`); this asks it of a text. So is
 * whether a text keeps its content types as reusable parts: the kind of
 * part they are is one only of a text that does.
 */

import {
  OPENAPI_REUSABLE_CONTENT_SECTION,
  type OpenApiBodyRule,
  openApiBodyRule,
} from '@openheaders/core/openapi-bodies';
import { readDeclaredSpecVersion } from '@openheaders/core/spec-version';
import type { OpenApiComponentKind } from './openapi-part-keys';

/** What the bodies of a text say beside their schema: its declared version's way. */
export function openApiBodyRuleOf(content: string): OpenApiBodyRule {
  return openApiBodyRule(readDeclaredSpecVersion(content, 'openapi'));
}

/**
 * Whether a text keeps reusable parts of a kind, by what its bodies
 * say: its reusable content types only where its content types can be
 * reusable, any other kind whatever they say.
 */
export function openApiKeepsKind(rule: OpenApiBodyRule, kind: OpenApiComponentKind): boolean {
  return kind !== OPENAPI_REUSABLE_CONTENT_SECTION || rule.reusableContent;
}
