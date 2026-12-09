/**
 * A dial the egress rule refused — one error for every kind of dial,
 * known by its code wherever it sits on a failure's cause chain, and
 * carrying the sentence a person reads.
 */

import type { EgressRefusalKind } from './rule';

export const EGRESS_REFUSED_CODE = 'OH_ERR_EGRESS_REFUSED';

const SENTENCES: Record<EgressRefusalKind, (address: string) => string> = {
  'own-machine': (address) => `This server does not send to its own machine (${address}).`,
  metadata: (address) => `This server does not send to a link-local or cloud metadata address (${address}).`,
  private: (address) =>
    `This server does not send to the private address ${address} — its administrator has not allowed it.`,
};

export class EgressRefusedError extends Error {
  readonly code = EGRESS_REFUSED_CODE;
  readonly kind: EgressRefusalKind;
  /** The address refused, or the path of a local socket. */
  readonly address: string;

  constructor(kind: EgressRefusalKind, address: string) {
    super(SENTENCES[kind](address));
    this.name = 'EgressRefusedError';
    this.kind = kind;
    this.address = address;
  }
}

/** The refusal anywhere on an error's `cause` chain. */
export function egressRefusalOf(err: unknown): EgressRefusedError | undefined {
  let current: unknown = err;
  for (let depth = 0; depth < 8 && current !== null && typeof current === 'object'; depth++) {
    if (current instanceof EgressRefusedError) return current;
    current = (current as { cause?: unknown }).cause;
  }
  return undefined;
}
