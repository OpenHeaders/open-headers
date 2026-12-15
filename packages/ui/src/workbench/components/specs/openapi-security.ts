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
 * accepted too. The schemes a document defines are read where its text
 * keeps them (`openapi-parts`).
 *
 * Anything else a list holds — an entry that is no mapping — is no
 * requirement and says nothing.
 *
 * An operation's sign-in is the document's unless it writes a list
 * itself: its own ways where the list holds any entry, and none at all
 * where the list is empty — the format's way of saying no sign-in is
 * asked. So an operation says whose its ways are, wherever it is
 * written (`openapi-places`): under a path, a webhook, a reusable path
 * item, and under an address a callback calls. The same keyword at the
 * document's root is the document's own list, and no operation's.
 *
 * A way says where its requirement is written, where the part that
 * reads it writes it itself and a page changes its schemes by itself:
 * the list it is of takes an item (`yaml-list`), and the requirement is
 * a mapping in block style — or names one scheme at most, and goes
 * whole with it. Such a requirement can be given each scheme the
 * document defines that it does not name, needed together with those it
 * names; a list that holds a way, each scheme that is not one of its
 * ways already by itself with no scope asked, as one more way.
 *
 * The scopes a way asks of a scheme are a list of words under the
 * scheme's name, which the name has to say even where it holds none.
 * Any word is a scope, so the scopes are an open set, and the ones
 * known are those the scheme declares: the scopes of every flow of a
 * scheme of the type `oauth2`, the scheme read in the form every newer
 * text writes one in (`@openheaders/core/openapi-sign-in`). A scheme of the type `openIdConnect`
 * takes scopes and declares none in the document; a scheme of any other
 * type, and a name the document defines no scheme by, takes none.
 *
 * What a scheme says of itself beside its type is the format's to say
 * by the version the text declares
 * (`@openheaders/core/openapi-sign-in`); this asks it of a text. A way
 * says of each scheme it names that the scheme is no longer to be used,
 * where the scheme says so.
 */

import {
  type OpenApiSignInRule,
  openApiSchemeDeprecated,
  openApiSchemeForm,
  openApiSignInRule,
} from '@openheaders/core/openapi-sign-in';
import { readDeclaredSpecVersion } from '@openheaders/core/spec-version';
import { openApiComponentKey } from './openapi-part-keys';
import { openApiPartsSection } from './openapi-parts';
import { openApiHeldAt } from './openapi-places';
import type { OpenApiReading } from './openapi-reading';
import type { SpecCardScheme, SpecCardWay, SpecCardWaysOf } from './spec-card-shapes';
import { isRecord, type Json, list, own, text, valueAt } from './spec-doc-values';

const SECURITY = 'security';
const SCHEMES = 'securitySchemes';
/** The types of scheme a way asks scopes of. */
const TAKES_SCOPES: ReadonlySet<string> = new Set(['oauth2', 'openIdConnect']);

/** What the security schemes of a text say of themselves: its declared version's way. */
export function openApiSignInRuleOf(content: string): OpenApiSignInRule {
  return openApiSignInRule(readDeclaredSpecVersion(content, 'openapi'));
}

/** The requirements a list writes, in its order. */
function requirements(security: unknown): Json[] {
  return list(security).filter(isRecord);
}

/** The schemes a document defines, each under its name, where its text keeps them. */
function schemesOf(reading: OpenApiReading): Json | undefined {
  const at = openApiPartsSection(reading, SCHEMES);
  const schemes = at === null ? undefined : valueAt(reading.root, at);
  return isRecord(schemes) ? schemes : undefined;
}

/** Whether the document defines a scheme by a name. */
function defines(reading: OpenApiReading, name: string): boolean {
  const schemes = schemesOf(reading);
  return schemes !== undefined && Object.hasOwn(schemes, name);
}

/** A scheme a requirement names, with the scopes it asks of it. */
export interface OpenApiSecurityNamed {
  name: string;
  scopes: string[];
}

/** What a requirement names: its schemes in the order it names them. */
function named(requirement: Json): OpenApiSecurityNamed[] {
  return Object.entries(requirement).map(([name, scopes]) => ({
    name,
    scopes: list(scopes).filter((scope): scope is string => typeof scope === 'string'),
  }));
}

/** What each requirement of a list names, in its order: its schemes in the order it names them. */
export function openApiSecurityNamed(security: unknown): OpenApiSecurityNamed[][] {
  return requirements(security).map(named);
}

/**
 * The way a requirement is: each scheme in the order it names them.
 * `at` is where the requirement is written, given where the part that
 * reads it writes it itself: the way says it where a page changes its
 * schemes by itself.
 */
export function openApiSecurityWay(reading: OpenApiReading, requirement: Json, at?: readonly string[]): SpecCardWay {
  const schemes = named(requirement).map(({ name, scopes }): SpecCardScheme => {
    const scheme = reading.partOf(openApiComponentKey(SCHEMES, name));
    const deprecated = scheme !== undefined && openApiSchemeDeprecated(reading.signInRule, reading.read(scheme).value);
    return {
      name,
      ...(scheme !== undefined ? { outlineKey: scheme.outlineKey } : {}),
      ...(defines(reading, name) ? {} : { unknown: true }),
      ...(deprecated ? { deprecated: true } : {}),
      scopes,
    };
  });
  const changes =
    at !== undefined &&
    reading.takesItemsAt(at.slice(0, -1)) &&
    // A scheme that is all its way names goes with the way, an item of its list; any other is a line of its own.
    (schemes.length <= 1 || reading.takesFieldsAt(at));
  return { schemes, ...(changes ? { at } : {}) };
}

/**
 * The ways a list of requirements accepts, in its order. `at` is where
 * the list is written, given where the part that reads it writes it
 * itself: each way is then written at its index in the list.
 */
export function openApiSecurityWays(reading: OpenApiReading, security: unknown, at?: readonly string[]): SpecCardWay[] {
  return list(security).flatMap((requirement, index) =>
    isRecord(requirement)
      ? [openApiSecurityWay(reading, requirement, at !== undefined ? [...at, String(index)] : undefined)]
      : [],
  );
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

/**
 * The sign-in of an operation, by what the operation writes: the
 * document's ways where it writes no list. `at` is where its own list
 * is written, given where the operation writes itself: its own ways
 * then say their places, and the document's never do.
 */
export function openApiSignIn(reading: OpenApiReading, operation: unknown, at?: readonly string[]): OpenApiSignIn {
  const written = own(operation, SECURITY);
  if (!Array.isArray(written)) return { whose: 'document', ways: openApiSecurityWays(reading, reading.root.security) };
  return written.length === 0
    ? { whose: 'none', ways: [] }
    : { whose: 'own', ways: openApiSecurityWays(reading, written, at) };
}

/** Whether a place is the list by which an operation says its own sign-in. */
export function openApiSignInAt(at: readonly string[]): boolean {
  return at[at.length - 1] === SECURITY && openApiHeldAt(at.slice(0, -1)) === 'operation';
}

/** Whether a place is a list of requirements: the document's own, or an operation's. */
function listsWays(at: readonly string[]): boolean {
  return (at.length === 1 && at[0] === SECURITY) || openApiSignInAt(at);
}

/**
 * What a place is of what a document says of signing in: a list of
 * requirements, or a requirement — a way — at its index in one. Null
 * for any other place.
 */
export function openApiSecurityAt(at: readonly string[]): 'list' | 'way' | null {
  if (listsWays(at)) return 'list';
  const index = at[at.length - 1];
  return index !== undefined && /^\d+$/.test(index) && listsWays(at.slice(0, -1)) ? 'way' : null;
}

/** Whether a place is the scopes a way asks of a scheme: the scheme's name, under the way. */
export function openApiScopesAt(at: readonly string[]): boolean {
  return at.length > 0 && openApiSecurityAt(at.slice(0, -1)) === 'way';
}

/**
 * The scopes declared by the scheme a place asks scopes of, a word
 * before every longer one that starts with it: none for a scheme that
 * takes scopes and declares none. Null for a place that is no scheme's
 * scopes, and for a scheme that takes none.
 */
export function openApiScopesDeclared(reading: OpenApiReading, at: readonly string[]): string[] | null {
  const name = at[at.length - 1];
  if (name === undefined || !openApiScopesAt(at)) return null;
  const scheme = openApiSchemeForm(reading.signInRule, own(schemesOf(reading), name));
  const type = text(own(scheme, 'type'));
  if (type === undefined || !TAKES_SCOPES.has(type)) return null;
  const declared = new Set<string>();
  const flows = own(scheme, 'flows');
  for (const flow of isRecord(flows) ? Object.values(flows) : []) {
    const scopes = own(flow, 'scopes');
    for (const scope of isRecord(scopes) ? Object.keys(scopes) : []) declared.add(scope);
  }
  return [...declared].sort();
}

/** A scheme the document defines, for a page that gives it to a way: its name, and its type as the document says it. */
export interface OpenApiSchemeOffered {
  name: string;
  type?: string;
}

/**
 * The schemes a place can be given, in the order the document defines
 * them: a way those it does not name, a list those that are no way of
 * it by themselves. Null for a place that is neither, for one a page
 * writes no scheme at by itself, for a list that holds no way — whose
 * the ways are is said first (`openApiSignIn`) — and where no scheme is
 * left to give.
 */
export function openApiSchemesFor(reading: OpenApiReading, at: readonly string[]): OpenApiSchemeOffered[] | null {
  const place = openApiSecurityAt(at);
  if (place === null || !reading.takesItemsAt(place === 'list' ? at : at.slice(0, -1))) return null;
  const written = valueAt(reading.root, at);
  const taken = new Set<string>();
  if (place === 'way') {
    if (!isRecord(written) || !reading.takesFieldsAt(at)) return null;
    for (const name of Object.keys(written)) taken.add(name);
  } else {
    const ways = openApiSecurityNamed(written);
    if (ways.length === 0) return null;
    for (const [only, ...others] of ways) {
      if (only !== undefined && others.length === 0 && only.scopes.length === 0) taken.add(only.name);
    }
  }
  const schemes = schemesOf(reading);
  const offered = (schemes !== undefined ? Object.keys(schemes) : [])
    .filter((name) => !taken.has(name))
    .map((name): OpenApiSchemeOffered => {
      const type = text(own(own(schemes, name), 'type'));
      return { name, ...(type !== undefined ? { type } : {}) };
    });
  return offered.length > 0 ? offered : null;
}
