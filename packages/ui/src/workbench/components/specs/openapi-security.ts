/**
 * OpenAPI's security — what a list of security requirements says. The
 * document writes one at its root, for every call, and an operation may
 * write one of its own.
 *
 * Each requirement of a list is one accepted way to sign in: a call
 * that meets any one of them is let through. A requirement names the
 * schemes it needs by their names, never by a reference — every scheme
 * it names is needed together — and under each name the scopes asked of
 * that scheme. A name leads to its scheme where the document lists one
 * by it; a name the document defines no scheme by is said to be one. A
 * requirement that names no scheme says a call with no sign-in is
 * accepted too.
 *
 * Anything else a list holds — an entry that is no mapping — is no
 * requirement and says nothing.
 *
 * An operation's sign-in is the document's unless it writes a list
 * itself: its own ways where the list holds any entry, and none at all
 * where the list is empty — the format's way of saying no sign-in is
 * asked. So an operation says whose its ways are, wherever it is
 * written.
 */

import { openApiComponentKey } from './openapi-part-keys';
import type { OpenApiReading } from './openapi-reading';
import type { SpecCardScheme, SpecCardWay, SpecCardWaysOf } from './spec-card-shapes';
import { isRecord, type Json, list, own } from './spec-doc-values';

const SCHEMES = 'securitySchemes';

/** The requirements a list writes, in its order. */
function requirements(security: unknown): Json[] {
  return list(security).filter(isRecord);
}

/** Whether the document defines a scheme by a name. */
function defines(root: Json, name: string): boolean {
  const schemes = own(root.components, SCHEMES);
  return isRecord(schemes) && Object.hasOwn(schemes, name);
}

/** The ways a list of requirements accepts, in its order, each scheme in the order its requirement names it. */
export function openApiSecurityWays(reading: OpenApiReading, security: unknown): SpecCardWay[] {
  return requirements(security).map((requirement) => ({
    schemes: Object.entries(requirement).map(([name, scopes]): SpecCardScheme => {
      const scheme = reading.partOf(openApiComponentKey(SCHEMES, name));
      return {
        name,
        ...(scheme !== undefined ? { outlineKey: scheme.outlineKey } : {}),
        ...(defines(reading.root, name) ? {} : { unknown: true }),
        scopes: list(scopes).filter((scope): scope is string => typeof scope === 'string'),
      };
    }),
  }));
}

/** Whether a list of requirements asks for a scheme, in any of its ways. */
export function openApiSecurityAsksFor(security: unknown, scheme: string): boolean {
  return requirements(security).some((requirement) => Object.hasOwn(requirement, scheme));
}

/** An operation's sign-in: whose its ways are, and the ways. */
export interface OpenApiSignIn {
  whose: SpecCardWaysOf;
  ways: SpecCardWay[];
}

/** The sign-in of an operation, by what the operation writes: the document's ways where it writes no list. */
export function openApiSignIn(reading: OpenApiReading, operation: unknown): OpenApiSignIn {
  const written = own(operation, 'security');
  if (!Array.isArray(written)) return { whose: 'document', ways: openApiSecurityWays(reading, reading.root.security) };
  return written.length === 0
    ? { whose: 'none', ways: [] }
    : { whose: 'own', ways: openApiSecurityWays(reading, written) };
}
