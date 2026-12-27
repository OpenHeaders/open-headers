/**
 * What a plain value of a spec's text can be written as — asked by
 * where the value is written, when a page draws it as something to
 * press. This is the door: it hands the place to the text's syntax and
 * to its format. The kinds' shapes are `spec-value-shapes`.
 *
 * The text says what it writes there (`yaml-value`): true or false is
 * one of those two, a number takes a number. Where it writes a string,
 * the format says whether the place takes one of a set and no other —
 * a field of a part (`asyncapi-fields`), a schema's type
 * (`asyncapi-schemas`) — or names another part of the text and which it
 * can name (`asyncapi-relations`, `openapi-relations`); anywhere else a
 * value is a text, and where the place takes one of a set the format
 * leaves open the text comes with the set's known members
 * (`asyncapi-open-sets`, `openapi-open-sets`). A card says what the
 * document wrote and where, and no more: a view that changes no text
 * asks nothing here.
 */

import type { AsyncApiRule } from '@openheaders/core/asyncapi';
import { asyncApiFieldValues } from './asyncapi-fields';
import { asyncApiKnownAt } from './asyncapi-open-sets';
import { asyncApiNamedAt } from './asyncapi-relations';
import { asyncApiSchemaTypesAt } from './asyncapi-schemas';
import { openApiFieldValues } from './openapi-fields';
import { openApiKnownAt } from './openapi-open-sets';
import { openApiNamedAt } from './openapi-relations';
import { openApiSchemaTypesAt } from './openapi-schemas';
import { openApiTagParentsAt } from './openapi-tags';
import type { SpecCardSource } from './spec-card';
import type { SpecValueKind } from './spec-value-shapes';
import { yamlPlain } from './yaml-value';

export type { SpecValueKind, SpecValuePart } from './spec-value-shapes';

const TEXT: SpecValueKind = { kind: 'text' };
const NUMBER: SpecValueKind = { kind: 'number' };
const TRUE_OR_FALSE: SpecValueKind = { kind: 'oneOf', values: ['true', 'false'] };

/** A text, with the known members of the open set its place is of, where it is of one; `address` where it is one. */
function textOf(known: readonly string[] | null, address = false): SpecValueKind {
  if (known === null && !address) return TEXT;
  return { kind: 'text', ...(known !== null ? { known } : {}), ...(address ? { address: true } : {}) };
}

/** Whether a place of an OpenAPI text writes a server's URL: one of a list of servers, or a link's own. */
function openApiServerUrlAt(at: readonly string[]): boolean {
  const last = at.length - 1;
  return at[last] === 'url' && (at[last - 2] === 'servers' || at[last - 1] === 'server');
}

/**
 * Whether a place of an AsyncAPI text writes where a part is reached: a
 * server's host and the path on it, under the keys a text of its
 * version says them by, and a channel's address.
 */
function asyncApiAddressAt({ serverHost, serverPath }: AsyncApiRule, at: readonly string[]): boolean {
  const last = at.length - 1;
  const holder = at[last - 2];
  if (holder === 'servers') return at[last] === serverHost || at[last] === serverPath;
  return holder === 'channels' && at[last] === 'address';
}

/**
 * What the value written at `at` can be written as; a text for a place
 * no reader reads. What the text's syntax says of the place holds for
 * every format a reader reads. Of a string, an OpenAPI text says the
 * sets its parts' fields take one of (`openapi-fields`), a schema's
 * type (`openapi-schemas`), the parts a reference can name
 * (`openapi-relations`), the tags a tag's parent can name
 * (`openapi-tags`) and the known formats of a schema
 * (`openapi-open-sets`), and that a server's URL is an address. An
 * AsyncAPI text says the same of where a server is reached and of a
 * channel's address.
 */
export function specValueKind(source: SpecCardSource, at: readonly string[]): SpecValueKind {
  const { document } = source;
  if (document === null) return TEXT;
  const written = document.reading.plainKindAt(at);
  if (written === 'boolean') return TRUE_OR_FALSE;
  if (written === 'number') return NUMBER;
  if (written !== 'string') return TEXT;
  if (document.format === 'openapi') {
    const set = openApiFieldValues(document.reading, at) ?? openApiSchemaTypesAt(at);
    if (set !== null) return { kind: 'oneOf', values: set };
    const named = openApiNamedAt(document.reading, at) ?? openApiTagParentsAt(document.reading, at);
    if (named !== null) return { kind: 'part', parts: named };
    return textOf(openApiKnownAt(document.reading, at), openApiServerUrlAt(at));
  }
  const values = asyncApiFieldValues(document.reading, at) ?? asyncApiSchemaTypesAt(document.reading, at);
  if (values !== null) return { kind: 'oneOf', values };
  const parts = asyncApiNamedAt(document.reading, at);
  if (parts !== null) return { kind: 'part', parts };
  return textOf(asyncApiKnownAt(document.reading, at), asyncApiAddressAt(document.reading.rule, at));
}

/** Whether a text typed for a value of a kind is one the text would not take as that kind. */
export function specValueRefuses(kind: SpecValueKind, typed: string): boolean {
  return kind.kind === 'number' && yamlPlain(typed, 'number') === null;
}
