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
