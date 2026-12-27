/**
 * AsyncAPI's security — how a part of a text that names its security
 * schemes by their names (`asyncapi-rule`) says a connection may sign
 * in. A server, an operation a channel writes and an operation's trait
 * each write a list of their own (`@openheaders/core/asyncapi`); the
 * document has none for them to take.
 *
 * Each entry of a list is one accepted way to sign in: a connection
 * that meets any one of them is let through. A way names the schemes it
 * needs by their names, never by a reference, and under each name the
 * scopes asked of that scheme. A name leads to its scheme where the
 * document lists one by it; a name the document defines no scheme by is
 * said to be one. Anything else a list holds — an entry that is no
 * mapping — is no way and says nothing.
 *
 * A way says where it is written, where the part that reads it writes
 * it itself and a page changes its schemes by itself: the list it is of
 * takes an item (`yaml-list`), and the way is a mapping in block style —
 * or names one scheme at most, and goes whole with it. Such a way can be
 * given each scheme the document defines that it does not name; a list,
 * each scheme that is not one of its ways already by itself with no
 * scope asked, as one more way. A list says where it is written while
 * its part takes one: a part of a text of a version before its list
 * came takes none it does not write already.
 *
 * The scopes a way asks of a scheme are a list of words under the
 * scheme's name, which the name has to say even where it holds none.
 * Any word is a scope, and the ones known are those the scheme
 * declares: the scopes of every flow of a scheme of the type `oauth2`.
 * A scheme of the type `openIdConnect` takes scopes and declares none
 * in the document; a scheme of any other type, and a name the document
 * defines no scheme by, takes none.
 */

import {
  ASYNCAPI_SECURITY,
  asyncApiAsksSchemes,
  asyncApiSchemeTakesScopes,
  asyncApiScopesAt,
  asyncApiSecurityAt,
  asyncApiTakesSecurity,
} from '@openheaders/core/asyncapi';
import type { AsyncApiFollowed, AsyncApiReading } from './asyncapi-reading';
import type { SpecCardScheme, SpecCardWay } from './spec-card-shapes';
import { isRecord, type Json, list, own, text, valueAt } from './spec-doc-values';
import { writesItself } from './spec-reading';

const SCHEMES = ['components', 'securitySchemes'];

/** The schemes a document defines, each under its name. */
function schemesOf(reading: AsyncApiReading): Json | undefined {
  const schemes = valueAt(reading.root, SCHEMES);
  return isRecord(schemes) ? schemes : undefined;
}

/** The way a requirement is: each scheme in the order it names them; `at` where a page changes its schemes. */
function wayOf(reading: AsyncApiReading, requirement: Json, at: readonly string[] | undefined): SpecCardWay {
  const defined = schemesOf(reading);
  const schemes = Object.entries(requirement).map(([name, scopes]): SpecCardScheme => {
    const scheme = reading.partAt([...SCHEMES, name]);
    return {
      name,
      ...(scheme !== undefined ? { outlineKey: scheme.outlineKey } : {}),
      ...(defined !== undefined && Object.hasOwn(defined, name) ? {} : { unknown: true }),
      scopes: list(scopes).filter((scope): scope is string => typeof scope === 'string'),
    };
  });
  // A scheme that is all its way names goes with the way, an item of its list; any other is a line of its own.
  const changes = at !== undefined && (schemes.length <= 1 || reading.takesFieldsAt(at));
  return { schemes, ...(changes ? { at } : {}) };
}

/** How a part says a connection may sign in: its ways, and where its list is written while a page changes it. */
export interface AsyncApiSignIn {
  ways: SpecCardWay[];
  /** Where the part's own list is written: the names from the text's root down to its key, which may not be written yet. */
  at?: readonly string[];
}

/**
 * The sign-in of the part a reader followed to, where it is one that
 * asks for schemes by their names; null for any other part. Its list
 * says its place where the part writes itself, the text takes an item
 * there, and the part takes a list — or writes one already.
 */
export function asyncApiSignIn(reading: AsyncApiReading, read: AsyncApiFollowed): AsyncApiSignIn | null {
  if (!asyncApiAsksSchemes(reading.rule, read.path)) return null;
  const written = own(read.value, ASYNCAPI_SECURITY);
  const place = [...read.path, ASYNCAPI_SECURITY];
  const takes = written !== undefined || asyncApiTakesSecurity(reading.rule, reading.declared, read.path);
  const at = takes && writesItself(read) && reading.takesItemsAt(place) ? place : undefined;
  const ways = list(written).flatMap((requirement, index) =>
    isRecord(requirement) ? [wayOf(reading, requirement, at !== undefined ? [...at, String(index)] : undefined)] : [],
  );
  return { ways, ...(at !== undefined ? { at } : {}) };
}

/** A scheme the document defines, for a page that gives it to a way: its name, and its type as the document says it. */
export interface AsyncApiSchemeOffered {
  name: string;
  type?: string;
}

/**
 * The schemes a place can be given, in the order the document defines
 * them: a way those it does not name, a list those that are no way of
 * it by themselves. Null for a place that is neither, for one a page
 * writes no scheme at by itself, and where no scheme is left to give.
 */
export function asyncApiSchemesFor(reading: AsyncApiReading, at: readonly string[]): AsyncApiSchemeOffered[] | null {
  const place = asyncApiSecurityAt(reading.rule, at);
  if (place === null || !reading.takesItemsAt(place === 'list' ? at : at.slice(0, -1))) return null;
  const written = valueAt(reading.root, at);
  const taken = new Set<string>();
  if (place === 'way') {
    if (!isRecord(written) || !reading.takesFieldsAt(at)) return null;
    for (const name of Object.keys(written)) taken.add(name);
  } else {
    for (const requirement of list(written)) {
      const [only, ...others] = isRecord(requirement) ? Object.entries(requirement) : [];
      if (only !== undefined && others.length === 0 && list(only[1]).length === 0) taken.add(only[0]);
    }
  }
  const schemes = schemesOf(reading);
  const offered = (schemes !== undefined ? Object.keys(schemes) : [])
    .filter((name) => !taken.has(name))
    .map((name): AsyncApiSchemeOffered => {
      const type = text(own(own(schemes, name), 'type'));
      return { name, ...(type !== undefined ? { type } : {}) };
    });
  return offered.length > 0 ? offered : null;
}

/** Whether a place is the scopes a way of a text asks of a scheme. */
export function asyncApiScopesWrittenAt(reading: AsyncApiReading, at: readonly string[]): boolean {
  return asyncApiScopesAt(reading.rule, at);
}

/**
 * The scopes declared by the scheme a place asks scopes of, a word
 * before every longer one that starts with it: none for a scheme that
 * takes scopes and declares none. Null for a place that is no scheme's
 * scopes, and for a scheme that takes none.
 */
export function asyncApiScopesDeclared(reading: AsyncApiReading, at: readonly string[]): string[] | null {
  const name = at[at.length - 1];
  if (name === undefined || !asyncApiScopesAt(reading.rule, at)) return null;
  const scheme = own(schemesOf(reading), name);
  const type = text(own(scheme, 'type'));
  if (type === undefined || !asyncApiSchemeTakesScopes(type)) return null;
  const declared = new Set<string>();
  const flows = own(scheme, 'flows');
  for (const flow of isRecord(flows) ? Object.values(flows) : []) {
    const scopes = own(flow, 'scopes');
    for (const scope of isRecord(scopes) ? Object.keys(scopes) : []) declared.add(scope);
  }
  return [...declared].sort();
}
