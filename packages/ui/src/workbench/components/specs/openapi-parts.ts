/**
 * OpenAPI's reusable parts — where a text keeps each kind of them.
 * Where that is, is the format's to say by the version the text
 * declares (`@openheaders/core/openapi-parts`): under `components`, or
 * in sections of the text's root, each under a name of its own, where
 * it keeps fewer kinds. This asks it of a text, with what the text's
 * bodies say (`openapi-bodies`): its reusable content types are a kind
 * only of a text that keeps them.
 *
 * A kind goes by one name whatever text keeps it — the name every text
 * that keeps its parts under `components` writes its section by — so a
 * part's row, its group and its card are the same in every version's
 * text, wherever the text writes the part.
 */

import type { OpenApiBodyRule } from '@openheaders/core/openapi-bodies';
import {
  OPENAPI_PART_RULES,
  type OpenApiPartRule,
  openApiPartRule,
  openApiPartSection,
  openApiPartsPlace,
} from '@openheaders/core/openapi-parts';
import { readDeclaredSpecVersion } from '@openheaders/core/spec-version';
import { openApiBodyRuleOf, openApiKeepsKind } from './openapi-bodies';
import { OPENAPI_COMPONENT_KINDS, type OpenApiComponentKind } from './openapi-part-keys';

/** Where a text keeps its reusable parts: its declared version's way. */
export function openApiPartRuleOf(content: string): OpenApiPartRule {
  return openApiPartRule(readDeclaredSpecVersion(content, 'openapi'));
}

/** What says which kinds of reusable part a text keeps, and where: the rules it is read by. */
export interface OpenApiPartsKept {
  partRule: OpenApiPartRule;
  bodyRule: OpenApiBodyRule;
}

/** What says so of a text, read off the text itself. */
export function openApiPartsKeptOf(content: string): OpenApiPartsKept {
  return { partRule: openApiPartRuleOf(content), bodyRule: openApiBodyRuleOf(content) };
}

/**
 * Where a text keeps its reusable parts of a kind: the names from its
 * root down to the kind's section; null for a kind it keeps none of.
 */
export function openApiPartsSection(kept: OpenApiPartsKept, kind: OpenApiComponentKind): readonly string[] | null {
  return openApiKeepsKind(kept.bodyRule, kind) ? openApiPartSection(kept.partRule, kind) : null;
}

/** A place among the reusable parts of a kind: the kind, and how many names lead to its section. */
export interface OpenApiPartsHeld {
  kind: OpenApiComponentKind;
  names: number;
}

/**
 * The kind of reusable part a place is written among, by the way of
 * every version's text at once (`openapi-places`); null for a place
 * under no section of reusable parts.
 */
export function openApiPartsAt(at: readonly string[]): OpenApiPartsHeld | null {
  for (const rule of OPENAPI_PART_RULES) {
    const place = openApiPartsPlace(rule, at);
    const kind = place === null ? undefined : OPENAPI_COMPONENT_KINDS.find((known) => known === place.kind);
    if (place !== null && kind !== undefined) return { kind, names: place.names };
  }
  return null;
}

/** Whether a kind of part is a reusable one's. */
export function isOpenApiComponentKind(kind: string): kind is OpenApiComponentKind {
  return OPENAPI_COMPONENT_KINDS.some((known) => known === kind);
}
