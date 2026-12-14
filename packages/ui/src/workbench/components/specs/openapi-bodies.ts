/**
 * OpenAPI's bodies — what a body says beside its schema. Whether an
 * example of a text says its value as data and as it is sent is the
 * format's to say by the version the text declares
 * (`@openheaders/core/openapi-bodies`); this asks it of a text.
 */

import { type OpenApiBodyRule, openApiBodyRule } from '@openheaders/core/openapi-bodies';
import { readDeclaredSpecVersion } from '@openheaders/core/spec-version';

/** What the bodies of a text say beside their schema: its declared version's way. */
export function openApiBodyRuleOf(content: string): OpenApiBodyRule {
  return openApiBodyRule(readDeclaredSpecVersion(content, 'openapi'));
}
