/**
 * Test fixture — what a press's proof is made of: the things the press
 * stands on are made first, then the press is handed back to be made by
 * the person the suite seats.
 */

import { keyBetween } from '@openheaders/core/sync';
import type { Press } from '@openheaders/ui/shared/permissions/press-acts';
import type { PageOverEngine } from '../page-over-engine';

export type PressIt = () => Promise<unknown>;

/** Arrange what the press stands on; resolve the press itself. */
export type Proof = (page: PageOverEngine) => Promise<PressIt>;

/** The presses no batch is sent for, by the page or by a host after it. */
export const PRESSES_THAT_SEND_NOTHING = ['workflow.stop'] as const satisfies readonly Press[];

export type PressThatSendsNothing = (typeof PRESSES_THAT_SEND_NOTHING)[number];

/** A press whose batches hold its row. */
export type PressThatSends = Exclude<Press, PressThatSendsNothing>;

/** One family's proofs: some of the table's rows. The suite holds the families together to every row that sends. */
export type ProofSlice = Partial<Record<PressThatSends, Proof>>;

/** The call a press that sends nothing makes, as its control makes it. */
export type CallsThatSendNothing = Record<PressThatSendsNothing, PressIt>;

/** A press reached by another road than its row's own proof: held to the same row. */
export interface OtherRoad {
  readonly road: string;
  readonly press: Press;
  readonly proof: Proof;
}

export type WriteOptions = ReturnType<PageOverEngine['writeOptions']>;

function isOk<T extends { ok: boolean }>(result: T): result is Extract<T, { ok: true }> {
  return result.ok;
}

/** A write the press stands on must land. */
export function landed<T extends { ok: boolean }>(result: T): Extract<T, { ok: true }> {
  if (!isOk(result)) throw new Error(`a write the press stands on did not land: ${JSON.stringify(result)}`);
  return result;
}

export const firstKey = (): string => keyBetween(null, null);
