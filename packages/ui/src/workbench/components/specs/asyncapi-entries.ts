/**
 * AsyncAPI's named entries — the places of an AsyncAPI document where a
 * part writes, under a name, an entry that is no part with a row of its
 * own and says values of its own: a server's variable and a channel's
 * parameter. Each is written in its holder, the document's own or a
 * reusable one, and says what a reusable part of its kind says
 * (`asyncapi-fields`).
 *
 * A variable names the values it allows in a list of its own, and so
 * does a parameter of a text whose parameters say what they take
 * themselves. A parameter that says a schema under a key of its own has
 * the schema name them (`asyncapi-schemas`).
 */

import type { AsyncApiRule } from '@openheaders/core/asyncapi';
import type { AsyncApiReading } from './asyncapi-reading';
import { asyncApiSchemaAllowsAt } from './asyncapi-schemas';

export type AsyncApiEntryKind = 'serverVariables' | 'parameters';

const REUSABLE = 'components';

/** The key each kind of holder writes its entries under, and the kind of reusable part an entry there says the same as. */
const HELD: Readonly<Record<string, readonly [keyword: string, kind: AsyncApiEntryKind]>> = {
  servers: ['variables', 'serverVariables'],
  channels: ['parameters', 'parameters'],
};

/** The kind of the entry a holder writes at a place; null for any other place. */
export function asyncApiEntryKindAt(path: readonly string[]): AsyncApiEntryKind | null {
  const [section, , keyword, name, ...deeper] = path[0] === REUSABLE ? path.slice(1) : path;
  if (section === undefined || name === undefined || deeper.length > 0 || !Object.hasOwn(HELD, section)) return null;
  const [held, kind] = HELD[section];
  return keyword === held ? kind : null;
}

/** Whether a place is the list by which such an entry names the values it allows itself. */
function entryAllowsAt(rule: AsyncApiRule, at: readonly string[]): boolean {
  if (at[at.length - 1] !== 'enum') return false;
  const kind = asyncApiEntryKindAt(at.slice(0, -1));
  return kind === 'serverVariables' || (kind === 'parameters' && rule.parameterSchema === null);
}

/**
 * Whether a place is a list of the values allowed there: a schema's in
 * the format's own dialect, or a named entry's own.
 */
export function asyncApiAllowsAt(reading: AsyncApiReading, at: readonly string[]): boolean {
  return asyncApiSchemaAllowsAt(reading, at) || entryAllowsAt(reading.rule, at);
}
