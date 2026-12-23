/**
 * Where a batch the engine is asked to apply comes from (the Permissions
 * plan, section 2) — said with every apply, by whoever calls it:
 *
 *   - `inbound`: a back end sent it, or it replays what this host
 *     already holds. Nobody here made it.
 *   - `host`: the host made it on its own, with no person's press behind
 *     it — a refreshed value, a row the host keeps for itself.
 *   - `person`: a person made it, through a page or through anything
 *     else that acts for them. Said bare it is the host's own person;
 *     where this host applies a write for somebody else — a peer a hub
 *     serves, the person an agent's token acts as — the caller names
 *     them ({@link madeFor}).
 *
 * It is an argument of the apply and never part of a batch: what crosses
 * a channel cannot say who made it.
 */

import type { IdentitySnapshot } from '@openheaders/core/identity';
import type { FieldOrigin } from '@openheaders/core/sync';

/** A person this host applies a write for who is not its own. */
export interface NamedPerson {
  readonly userId: string;
  /** What they may do, as resolved for this write; `null` for someone this host does not know. */
  readonly snapshot: IdentitySnapshot | null;
}

export type PersonWriteSource = 'person' | { readonly person: NamedPerson };

/** A write made on this host: by the host itself, or by a person. */
export type LocalWriteSource = 'host' | PersonWriteSource;

export type WriteSource = 'inbound' | LocalWriteSource;

export function madeFor(person: NamedPerson): PersonWriteSource {
  return { person };
}

/** The person behind a batch; `null` where the host made it on its own or a back end sent it. */
export function personBehind(source: WriteSource): PersonWriteSource | null {
  return source === 'inbound' || source === 'host' ? null : source;
}

/** The person a batch is applied for who is not this host's own; `null` for every other source. */
export function personNamedBy(source: WriteSource): NamedPerson | null {
  return typeof source === 'string' ? null : source.person;
}

/**
 * Who made a write, as a log keeps it beside the row: a named person is
 * a person. A row whose append did not say — a seed, or one written
 * before a log kept this — has none.
 */
export type WriteMaker = 'inbound' | 'host' | 'person';

export function makerOf(source: WriteSource): WriteMaker {
  return source === 'inbound' || source === 'host' ? source : 'person';
}

export function isWriteMaker(value: unknown): value is WriteMaker {
  return value === 'inbound' || value === 'host' || value === 'person';
}

/** The provenance the store stamps on every field a batch writes. */
export function fieldOriginOf(source: WriteSource): FieldOrigin {
  return source === 'inbound' ? 'inbound' : 'local';
}
