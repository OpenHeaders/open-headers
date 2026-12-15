/**
 * Where an OpenAPI document keeps its reusable parts, by the version
 * the document's text declares.
 *
 * Every 3.x text keeps them under `components`, each kind in a section
 * that goes by the kind's own name. A 2.0 text keeps four kinds, each
 * in a section of its root: its schemas under `definitions`, its
 * parameters and its responses under their own names, its security
 * schemes under `securityDefinitions`. It keeps no other kind.
 *
 * A kind is named as every 3.x text names its section.
 *
 * A text that declares no version is read by the newest rule: nothing
 * says it is an older one's.
 */

import { type SpecVersion, specVersionBefore } from '../spec-version';

export interface OpenApiPartRule {
  /** Whether the document keeps its reusable parts in sections of its root, each under a name of its own. */
  readonly atRoot: boolean;
}

const BEFORE_3_0: OpenApiPartRule = { atRoot: true };

/** Where a text of the newest version keeps its reusable parts. */
export const OPENAPI_NEWEST_PART_RULE: OpenApiPartRule = { atRoot: false };

/** Every rule a version's text keeps its reusable parts by, the newest first. */
export const OPENAPI_PART_RULES: readonly OpenApiPartRule[] = [OPENAPI_NEWEST_PART_RULE, BEFORE_3_0];

export function openApiPartRule(declared: SpecVersion | null): OpenApiPartRule {
  return declared !== null && specVersionBefore(declared, 3) ? BEFORE_3_0 : OPENAPI_NEWEST_PART_RULE;
}

/** The section every 3.x text keeps its reusable parts under. */
export const OPENAPI_PARTS_SECTION = 'components';

/** The section of its root a 2.0 text keeps each kind it keeps under. */
const ROOT_SECTIONS: Readonly<Record<string, string>> = {
  schemas: 'definitions',
  parameters: 'parameters',
  responses: 'responses',
  securitySchemes: 'securityDefinitions',
};

/**
 * The names that lead from a document's root to where it keeps its
 * reusable parts of a kind, by its rule; null for a kind it keeps none
 * of.
 */
export function openApiPartSection(rule: OpenApiPartRule, kind: string): readonly string[] | null {
  if (!rule.atRoot) return [OPENAPI_PARTS_SECTION, kind];
  return Object.hasOwn(ROOT_SECTIONS, kind) ? [ROOT_SECTIONS[kind]] : null;
}

/** The kind a 2.0 text keeps under each section of its root that holds reusable parts. */
const ROOT_KINDS: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(ROOT_SECTIONS).map(([kind, section]) => [section, kind]),
);

/** A place among a document's reusable parts: the kind kept there, and how many names lead to the kind's section. */
export interface OpenApiPartsPlace {
  kind: string;
  names: number;
}

/**
 * The reusable parts a place is written among, by a document's rule:
 * the kind its section keeps, with the names that lead to the section
 * counted; null for a place under no section of reusable parts. The
 * place may go on past the section: the next name is a part's.
 */
export function openApiPartsPlace(rule: OpenApiPartRule, at: readonly string[]): OpenApiPartsPlace | null {
  const [first, second] = at;
  if (first === undefined) return null;
  if (!rule.atRoot) return first === OPENAPI_PARTS_SECTION && second !== undefined ? { kind: second, names: 2 } : null;
  return Object.hasOwn(ROOT_KINDS, first) ? { kind: ROOT_KINDS[first], names: 1 } : null;
}
