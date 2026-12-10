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
 * by it. A requirement that names no scheme says a call with no sign-in
 * is accepted too.
 *
 * Anything else a list holds — an entry that is no mapping — is no
 * requirement and says nothing.
 */

import { openApiComponentKey } from './openapi-part-keys';
import type { OpenApiReading } from './openapi-reading';
import { isRecord, type Json, list } from './spec-doc-values';

/** A scheme a requirement needs, by its name. */
export interface OpenApiSchemeAsked {
  name: string;
  /** The scopes asked of it, as the document wrote them. */
  scopes: string[];
  /** The scheme's own part, where the document lists one by the name. */
  outlineKey?: string;
}

/** One accepted way to sign in: the schemes it needs, all together. */
export interface OpenApiSecurityWay {
  schemes: OpenApiSchemeAsked[];
}

/** The requirements a list writes, in its order. */
function requirements(security: unknown): Json[] {
  return list(security).filter(isRecord);
}

/** The ways a list of requirements accepts, in its order, each scheme in the order its requirement names it. */
export function openApiSecurityWays(reading: OpenApiReading, security: unknown): OpenApiSecurityWay[] {
  return requirements(security).map((requirement) => ({
    schemes: Object.entries(requirement).map(([name, scopes]): OpenApiSchemeAsked => {
      const scheme = reading.partOf(openApiComponentKey('securitySchemes', name));
      return {
        name,
        scopes: list(scopes).filter((scope): scope is string => typeof scope === 'string'),
        ...(scheme !== undefined ? { outlineKey: scheme.outlineKey } : {}),
      };
    }),
  }));
}

/** Whether a list of requirements asks for a scheme, in any of its ways. */
export function openApiSecurityAsksFor(security: unknown, scheme: string): boolean {
  return requirements(security).some((requirement) => Object.hasOwn(requirement, scheme));
}
